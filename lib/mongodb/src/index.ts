import mongoose from "mongoose";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  User as MongoUser,
  Request as MongoRequest,
  Campaign as MongoCampaign,
  Notification as MongoNotification,
} from "./schema/index.js";

// Disable command buffering so queries fail immediately when offline/slow
mongoose.set("bufferCommands", false);

type EntityName = "users" | "requests" | "campaigns" | "notifications";
type QueueOperation = "create" | "update" | "delete";
type QueueStatus = "pending" | "processing" | "succeeded" | "failed";

interface PendingAction {
  id: string;
  entity: EntityName;
  recordId: string;
  operation: QueueOperation;
  payload: Record<string, any>;
  timestamp: string;
  retries: number;
  status: QueueStatus;
  nextAttemptAt?: number;
  lastError?: string;
}

interface FallbackState {
  users: Record<string, any>;
  requests: Record<string, any>;
  campaigns: Record<string, any>;
  notifications: Record<string, any>;
  queue: PendingAction[];
  meta: {
    lastSync: number;
    lastSuccessfulSync: number;
    syncState: "idle" | "syncing" | "error";
    lastError?: string;
    pendingOperations: number;
    failedOperations: number;
    databaseStatus: "connected" | "offline";
    offlineStatus: boolean;
    lastCheckedAt: number;
  };
}

class FallbackQuery {
  private limitValue?: number;
  private skipValue?: number;
  private sortValue?: Record<string, 1 | -1>;
  private leanValue = false;
  private findOneMode = false;

  constructor(
    private readonly storage: FallbackStorage,
    private readonly entity: EntityName,
    private readonly query: Record<string, any> = {},
  ) {}

  select() {
    return this;
  }

  limit(limit: number) {
    this.limitValue = limit;
    return this;
  }

  skip(skip: number) {
    this.skipValue = skip;
    return this;
  }

  sort(sort: Record<string, 1 | -1>) {
    this.sortValue = sort;
    return this;
  }

  lean() {
    this.leanValue = true;
    return this;
  }

  findOne() {
    this.findOneMode = true;
    return this;
  }

  then<TResult1 = any, TResult2 = never>(
    resolve?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    reject?: ((reason?: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) {
    return this.storage
      .findMany(this.entity, this.query)
      .then((docs) => {
        let result = docs;
        if (this.sortValue) {
          result = [...result].sort((a, b) => {
            for (const [key, direction] of Object.entries(
              this.sortValue || {},
            )) {
              const left = a[key];
              const right = b[key];
              if (left === right) continue;
              return direction === -1
                ? left > right
                  ? -1
                  : 1
                : left > right
                  ? 1
                  : -1;
            }
            return 0;
          });
        }
        if (typeof this.skipValue === "number") {
          result = result.slice(this.skipValue);
        }
        if (typeof this.limitValue === "number") {
          result = result.slice(0, this.limitValue);
        }
        if (this.findOneMode) {
          const doc = result.length > 0 ? result[0] : null;
          return this.leanValue && doc && typeof doc.toObject === "function"
            ? doc.toObject()
            : doc;
        }
        return this.leanValue
          ? result.map((doc) => (doc && typeof doc.toObject === "function" ? doc.toObject() : doc))
          : result;
      })
      .then(resolve, reject);
  }
}

class FallbackDocument {
  constructor(
    private readonly storage: FallbackStorage,
    private readonly entity: EntityName,
    private readonly data: Record<string, any>,
  ) {}

  async save() {
    return this.storage.createRecord(this.entity, this.data);
  }

  toObject() {
    return { ...this.data };
  }

  get<T = any>(key: string): T {
    return this.data[key] as T;
  }
}

class FallbackStorage {
  private readonly primaryModels: Record<EntityName, any>;
  private readonly defaultState: FallbackState;
  private readonly storagePath: string;
  private initialized = false;
  private initializationPromise: Promise<void> | null = null;
  private syncInProgress = false;
  private online = false;
  private monitorTimer: NodeJS.Timeout | null = null;
  private consecutiveFailures = 0;
  private static readonly MAX_FAILURES_BEFORE_OFFLINE = 3;
  public data: FallbackState;

  constructor(primaryModels: Record<EntityName, any>, storagePath: string) {
    this.primaryModels = primaryModels;
    this.storagePath = storagePath;
    this.defaultState = {
      users: {},
      requests: {},
      campaigns: {},
      notifications: {},
      queue: [],
      meta: {
        lastSync: 0,
        lastSuccessfulSync: 0,
        syncState: "idle",
        pendingOperations: 0,
        failedOperations: 0,
        databaseStatus: "offline",
        offlineStatus: true,
        lastCheckedAt: Date.now(),
      },
    };
    this.data = JSON.parse(JSON.stringify(this.defaultState));
    this.startMonitoring();
    this.ensureInitialized();
  }

  private async ensureInitialized() {
    if (this.initialized) {
      return;
    }
    if (!this.initializationPromise) {
      this.initializationPromise = this.loadFromDisk();
    }
    await this.initializationPromise;
  }

  private startMonitoring() {
    if (this.monitorTimer) {
      return;
    }
    this.monitorTimer = setInterval(() => {
      void this.verifyConnection();
    }, 10000);
  }

  private async loadFromDisk() {
    try {
      await fs.mkdir(path.dirname(this.storagePath), { recursive: true });
      const raw = await fs.readFile(this.storagePath, "utf8");
      if (!raw.trim()) {
        throw new Error("empty file");
      }
      const parsed = JSON.parse(raw) as Partial<FallbackState>;
      this.data = {
        users: parsed.users || {},
        requests: parsed.requests || {},
        campaigns: parsed.campaigns || {},
        notifications: parsed.notifications || {},
        queue: parsed.queue || [],
        meta: {
          ...this.defaultState.meta,
          ...(parsed.meta || {}),
        },
      };
      this.initialized = true;
      this.data.meta.pendingOperations = this.data.queue.filter(
        (item) => item.status === "pending" || item.status === "processing",
      ).length;
      this.data.meta.failedOperations = this.data.queue.filter(
        (item) => item.status === "failed",
      ).length;
      this.data.meta.offlineStatus =
        this.data.meta.databaseStatus === "offline";
      await this.persist();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.warn(
          "[FallbackStorage] Failed to read local fallback storage:",
          error,
        );
      }
      this.initialized = true;
      await this.persist();
    }
  }

  private async persist() {
    await fs.mkdir(path.dirname(this.storagePath), { recursive: true });
    const tempPath = `${this.storagePath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(this.data, null, 2), "utf8");
    try {
      await fs.rename(tempPath, this.storagePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        await fs.writeFile(
          this.storagePath,
          JSON.stringify(this.data, null, 2),
          "utf8",
        );
        return;
      }
      throw error;
    }
  }

  private async refreshMeta() {
    this.data.meta.pendingOperations = this.data.queue.filter(
      (item) => item.status === "pending" || item.status === "processing",
    ).length;
    this.data.meta.failedOperations = this.data.queue.filter(
      (item) => item.status === "failed",
    ).length;
    this.data.meta.offlineStatus = this.data.meta.databaseStatus === "offline";
    this.data.meta.lastCheckedAt = Date.now();
    await this.persist();
  }

  private getCollection(entity: EntityName) {
    switch (entity) {
      case "users":
        return this.data.users;
      case "requests":
        return this.data.requests;
      case "campaigns":
        return this.data.campaigns;
      case "notifications":
        return this.data.notifications;
    }
  }

  private getRecordId(entity: EntityName, doc: Record<string, any> = {}) {
    if (doc.id) return String(doc.id);
    if (entity === "users" && doc.email) return String(doc.email);
    if (doc._id) return String(doc._id);
    return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private normalizeRecord(entity: EntityName, doc: Record<string, any> = {}) {
    const record = { ...doc };
    record.id = record.id || this.getRecordId(entity, record);
    record.createdAt = record.createdAt || new Date().toISOString();
    record.updatedAt = record.updatedAt || record.createdAt;
    return record;
  }

  buildDocument(entity: EntityName, doc: Record<string, any> = {}) {
    const record = this.normalizeRecord(entity, doc);
    const proxy = new Proxy(record, {
      get: (target, prop) => {
        if (prop === "save") {
          return async () => this.createRecord(entity, target);
        }
        if (prop === "toObject") {
          return () => ({ ...target });
        }
        return (target as any)[prop];
      },
      set: (target, prop, value) => {
        (target as any)[prop] = value;
        return true;
      },
    });
    return proxy;
  }

  private async queueOperation(
    entity: EntityName,
    recordId: string,
    operation: QueueOperation,
    payload: Record<string, any>,
  ) {
    await this.ensureInitialized();
    const action: PendingAction = {
      id: `queue-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      entity,
      recordId,
      operation,
      payload,
      timestamp: new Date().toISOString(),
      retries: 0,
      status: "pending",
      nextAttemptAt: Date.now(),
    };
    this.data.queue.push(action);
    this.data.meta.pendingOperations = this.data.queue.filter(
      (item) => item.status === "pending" || item.status === "processing",
    ).length;
    this.data.meta.failedOperations = this.data.queue.filter(
      (item) => item.status === "failed",
    ).length;
    this.data.meta.syncState = "idle";
    console.log(
      `[FallbackStorage] Queued ${operation} for ${entity}/${recordId}`,
    );
    await this.persist();
  }

  private async markActionComplete(
    actionId: string,
    status: QueueStatus,
    lastError?: string,
  ) {
    const action = this.data.queue.find((item) => item.id === actionId);
    if (!action) return;
    action.status = status;
    if (lastError) action.lastError = lastError;
    if (status === "failed") {
      action.retries += 1;
      action.nextAttemptAt = Date.now() + this.getBackoffDelay(action.retries);
    }
    if (status === "processing") {
      action.nextAttemptAt = Date.now() + this.getBackoffDelay(action.retries);
    }
    await this.refreshMeta();
  }

  private getBackoffDelay(retries: number) {
    const baseDelay = 1000;
    const maxDelay = 60 * 1000;
    const delay = Math.min(baseDelay * 2 ** retries, maxDelay);
    return delay;
  }

  private async applyLocalOperation(
    entity: EntityName,
    recordId: string,
    operation: QueueOperation,
    payload: Record<string, any>,
  ) {
    const collection = this.getCollection(entity);
    const current = collection[recordId];
    if (operation === "delete") {
      delete collection[recordId];
      await this.persist();
      return null;
    }
    const normalized = this.normalizeRecord(entity, {
      ...(current || {}),
      ...(payload || {}),
    });
    normalized.id = recordId;
    normalized.updatedAt = new Date().toISOString();
    collection[recordId] = normalized;
    await this.persist();
    return normalized;
  }

  private matchesQuery(
    record: Record<string, any>,
    query: Record<string, any>,
  ) {
    if (!query || Object.keys(query).length === 0) {
      return true;
    }
    return Object.entries(query).every(([key, value]) => {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        if ("$in" in value) {
          const values = value as any;
          return values.$in.includes(record[key]);
        }
        if ("$ne" in value) {
          return record[key] !== value.$ne;
        }
      }
      return record[key] === value;
    });
  }

  private async maybeFallbackWrite(
    entity: EntityName,
    recordId: string,
    operation: QueueOperation,
    payload: Record<string, any>,
  ) {
    if (!this.online) {
      await this.queueOperation(entity, recordId, operation, payload);
      return this.applyLocalOperation(entity, recordId, operation, payload);
    }
    try {
      if (operation === "delete") {
        await this.primaryModels[entity].findOneAndDelete({ id: recordId });
        return null;
      }
      if (operation === "create") {
        return await this.primaryModels[entity].create({
          ...payload,
          id: recordId,
        });
      }
      return await this.primaryModels[entity].findOneAndUpdate(
        { id: recordId },
        { $set: payload },
        { new: true },
      );
    } catch (error) {
      console.warn(
        `[FallbackStorage] Primary write failed for ${entity}/${recordId}:`,
        error,
      );
      this.setConnectionState(false, "primary-write-failed");
      await this.queueOperation(entity, recordId, operation, payload);
      return this.applyLocalOperation(entity, recordId, operation, payload);
    }
  }

  private async writeToPrimary(
    entity: EntityName,
    record: Record<string, any>,
  ) {
    if (!this.online) {
      await this.queueOperation(entity, record.id, "update", record);
      return this.applyLocalOperation(entity, record.id, "update", record);
    }
    try {
      await this.primaryModels[entity].findOneAndUpdate(
        { id: record.id },
        { $set: record },
        { upsert: true, new: true },
      );
      return record;
    } catch (error) {
      console.warn(
        `[FallbackStorage] Primary sync write failed for ${entity}/${record.id}:`,
        error,
      );
      this.setConnectionState(false, "primary-sync-failed");
      await this.queueOperation(entity, record.id, "update", record);
      return this.applyLocalOperation(entity, record.id, "update", record);
    }
  }

  async createRecord(entity: EntityName, doc: Record<string, any> = {}) {
    await this.ensureInitialized();
    const record = this.normalizeRecord(entity, { ...doc });
    const recordId = this.getRecordId(entity, record);
    record.id = recordId;
    if (this.online) {
      try {
        const created = await this.primaryModels[entity].create(record);
        this.getCollection(entity)[recordId] = this.normalizeRecord(
          entity,
          created.toObject ? created.toObject() : created,
        );
        await this.persist();
        return created.toObject ? created.toObject() : created;
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary create failed for ${entity}/${recordId}:`,
          error,
        );
        this.setConnectionState(false, "primary-create-failed");
      }
    }
    await this.queueOperation(entity, recordId, "create", record);
    const stored = await this.applyLocalOperation(
      entity,
      recordId,
      "create",
      record,
    );
    return stored;
  }

  async findOne(entity: EntityName, query: Record<string, any> = {}) {
    await this.ensureInitialized();
    if (this.online) {
      try {
        return await this.primaryModels[entity].findOne(query);
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary read failed for ${entity}:`,
          error,
        );
        this.setConnectionState(false, "primary-read-failed");
      }
    }
    const collection = this.getCollection(entity);
    return (
      Object.values(collection).find((record: any) =>
        this.matchesQuery(record, query),
      ) || null
    );
  }

  find(entity: EntityName, query: Record<string, any> = {}) {
    return new FallbackQuery(this, entity, query);
  }

  async findMany(entity: EntityName, query: Record<string, any> = {}) {
    await this.ensureInitialized();
    if (this.online) {
      try {
        const docs = await this.primaryModels[entity].find(query);
        return Array.isArray(docs)
          ? docs
          : docs.toObject
            ? [docs.toObject()]
            : [docs];
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary list failed for ${entity}:`,
          error,
        );
        this.setConnectionState(false, "primary-list-failed");
      }
    }
    const collection = this.getCollection(entity);
    return Object.values(collection).filter((record: any) =>
      this.matchesQuery(record, query),
    );
  }

  async countDocuments(entity: EntityName, query: Record<string, any> = {}) {
    await this.ensureInitialized();
    if (this.online) {
      try {
        return await this.primaryModels[entity].countDocuments(query);
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary count failed for ${entity}:`,
          error,
        );
        this.setConnectionState(false, "primary-count-failed");
      }
    }
    const collection = this.getCollection(entity);
    return Object.values(collection).filter((record: any) =>
      this.matchesQuery(record, query),
    ).length;
  }

  async updateRecord(
    entity: EntityName,
    query: Record<string, any> = {},
    update: Record<string, any> = {},
    options: Record<string, any> = {},
  ) {
    await this.ensureInitialized();
    const existing = await this.findOne(entity, query);
    if (!existing) {
      if (options.upsert) {
        const record = this.normalizeRecord(entity, {
          ...query,
          ...update.$set,
          ...(update || {}),
        });
        const created = await this.createRecord(entity, record);
        return created;
      }
      return null;
    }
    if (this.online) {
      try {
        const updated = await this.primaryModels[entity].findOneAndUpdate(
          query,
          update,
          { ...options, new: true },
        );
        if (updated) {
          const updatedObj = updated.toObject ? updated.toObject() : updated;
          const rid = updatedObj.id || this.getRecordId(entity, updatedObj);
          this.getCollection(entity)[rid] = this.normalizeRecord(entity, updatedObj);
          await this.persist();
        }
        return updated;
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary update failed for ${entity}:`,
          error,
        );
        this.setConnectionState(false, "primary-update-failed");
      }
    }
    const current = existing.toObject ? existing.toObject() : existing;
    const next = this.applyUpdate(current, update);
    next.updatedAt = new Date().toISOString();
    const recordId = next.id || this.getRecordId(entity, next);
    next.id = recordId;
    this.getCollection(entity)[recordId] = next;
    await this.queueOperation(entity, recordId, "update", next);
    await this.persist();
    return next;
  }

  private applyUpdate(
    current: Record<string, any>,
    update: Record<string, any>,
  ) {
    const next = { ...current };
    const setter = update?.$set || update;
    if (setter && typeof setter === "object" && !Array.isArray(setter)) {
      Object.assign(next, setter);
    }
    return next;
  }

  async findOneAndDelete(entity: EntityName, query: Record<string, any> = {}) {
    await this.ensureInitialized();
    const existing = await this.findOne(entity, query);
    if (!existing) {
      return null;
    }
    if (this.online) {
      try {
        const deleted =
          await this.primaryModels[entity].findOneAndDelete(query);
        return deleted;
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary delete failed for ${entity}:`,
          error,
        );
        this.setConnectionState(false, "primary-delete-failed");
      }
    }
    const current = existing.toObject ? existing.toObject() : existing;
    const recordId = current.id || this.getRecordId(entity, current);
    this.getCollection(entity)[recordId] = undefined as any;
    delete this.getCollection(entity)[recordId];
    await this.queueOperation(entity, recordId, "delete", current);
    await this.persist();
    return current;
  }

  async deleteMany(entity: EntityName, query: Record<string, any> = {}) {
    await this.ensureInitialized();
    if (this.online) {
      try {
        const result = await this.primaryModels[entity].deleteMany(query);
        const collection = this.getCollection(entity);
        const matches = Object.values(collection).filter(
          (record: any) => this.matchesQuery(record, query),
        );
        for (const match of matches) {
          const recordId = match.id || this.getRecordId(entity, match);
          delete collection[recordId];
        }
        await this.persist();
        return result.deletedCount ?? matches.length;
      } catch (error) {
        console.warn(
          `[FallbackStorage] Primary deleteMany failed for ${entity}:`,
          error,
        );
        this.setConnectionState(false, "primary-deleteMany-failed");
      }
    }
    const matches = Object.values(this.getCollection(entity)).filter(
      (record: any) => this.matchesQuery(record, query),
    );
    for (const match of matches) {
      const recordId = match.id || this.getRecordId(entity, match);
      delete this.getCollection(entity)[recordId];
      await this.queueOperation(entity, recordId, "delete", match);
    }
    await this.persist();
    return matches.length;
  }

  async updateOne(
    entity: EntityName,
    query: Record<string, any> = {},
    update: Record<string, any> = {},
  ) {
    return this.updateRecord(entity, query, update, { new: true });
  }

  setConnectionState(connected: boolean, reason: string) {
    if (connected) {
      this.consecutiveFailures = 0;
      this.online = true;
      this.data.meta.databaseStatus = "connected";
      this.data.meta.offlineStatus = false;
      this.data.meta.lastCheckedAt = Date.now();
      this.data.meta.syncState =
        this.data.meta.syncState === "syncing" ? "syncing" : "idle";
      console.log(`[FallbackStorage] Database connected (${reason})`);
    } else {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= FallbackStorage.MAX_FAILURES_BEFORE_OFFLINE && this.online) {
        this.online = false;
        this.data.meta.databaseStatus = "offline";
        this.data.meta.offlineStatus = true;
        console.warn(`[FallbackStorage] Database disconnected (${reason}) after ${this.consecutiveFailures} consecutive failures`);
      } else {
        console.warn(`[FallbackStorage] Database operation failed (${reason}), failure ${this.consecutiveFailures}/${FallbackStorage.MAX_FAILURES_BEFORE_OFFLINE}`);
      }
      this.data.meta.lastCheckedAt = Date.now();
      this.data.meta.syncState =
        this.data.meta.syncState === "syncing" ? "syncing" : "idle";
    }
    void this.persist();
  }

  isOnline() {
    return this.online;
  }

  getStats() {
    return {
      requests: Object.keys(this.data.requests || {}).length,
      campaigns: Object.keys(this.data.campaigns || {}).length,
      users: Object.keys(this.data.users || {}).length,
      notifications: Object.keys(this.data.notifications || {}).length,
      volunteers: Object.keys(this.data.users || {}).filter(
        (key) => (this.data.users[key].role || "") === "volunteer",
      ).length,
      lastSync: this.data.meta.lastSync || 0,
      lastSuccessfulSync: this.data.meta.lastSuccessfulSync || 0,
      pendingOperations: this.data.meta.pendingOperations || 0,
      failedOperations: this.data.meta.failedOperations || 0,
      queueSize: this.data.queue.length,
      databaseStatus: this.data.meta.databaseStatus,
      offlineStatus: this.data.meta.offlineStatus,
      syncState: this.data.meta.syncState,
    };
  }

  exportAll() {
    return { ...this.data };
  }

  async verifyConnection() {
    await this.ensureInitialized();
    const uri = process.env.MONGODB_ATLAS_URI || process.env.MONGODB_URI;
    if (!uri) {
      this.setConnectionState(false, "missing-uri");
      return false;
    }

    if (mongoose.connection.readyState !== 1) {
      try {
        await mongoose.connect(uri, {
          serverSelectionTimeoutMS: 1000,
          socketTimeoutMS: 1000,
        });
      } catch (error) {
        this.setConnectionState(false, "mongoose-offline");
        return false;
      }
    }

    try {
      await mongoose.connection.db?.admin().ping();
      this.setConnectionState(true, "ping-success");
      if (
        this.data.queue.some(
          (item) => item.status === "pending" || item.status === "failed",
        )
      ) {
        void this.synchronize();
      }
      return true;
    } catch (error) {
      this.setConnectionState(false, "ping-failed");
      return false;
    }
  }

  async synchronize() {
    await this.ensureInitialized();
    if (this.syncInProgress) {
      return;
    }
    if (!this.online) {
      const connected = await this.verifyConnection();
      if (!connected) {
        return;
      }
    }
    this.syncInProgress = true;
    this.data.meta.syncState = "syncing";
    this.data.meta.lastError = undefined;
    await this.persist();
    console.log("[FallbackStorage] Synchronization started");

    try {
      await this.pullRemoteData();
      await this.processQueue();
      await this.pullRemoteData();
      this.data.meta.lastSync = Date.now();
      this.data.meta.lastSuccessfulSync = Date.now();
      this.data.meta.syncState = "idle";
      await this.persist();
      console.log("[FallbackStorage] Synchronization completed");
    } catch (error) {
      this.data.meta.syncState = "error";
      this.data.meta.lastError = (error as Error).message;
      await this.persist();
      console.error("[FallbackStorage] Synchronization failed:", error);
    } finally {
      this.syncInProgress = false;
      await this.refreshMeta();
    }
  }

  private async pullRemoteData() {
    const snapshot = {
      users: await this.primaryModels.users
        .find({})
        .lean()
        .catch(() => []),
      requests: await this.primaryModels.requests
        .find({})
        .lean()
        .catch(() => []),
      campaigns: await this.primaryModels.campaigns
        .find({})
        .lean()
        .catch(() => []),
      notifications: await this.primaryModels.notifications
        .find({})
        .lean()
        .catch(() => []),
    };
    for (const [entityName, docs] of Object.entries(snapshot)) {
      const entity = entityName as keyof typeof snapshot;
      const collection = this.getCollection(entityName as EntityName);
      const normalizedDocs = Array.isArray(docs) ? docs : [docs];

      for (const doc of normalizedDocs) {
        const normalized = this.normalizeRecord(entityName as EntityName, doc);
        const existing = collection[normalized.id];

        if (!existing) {
          collection[normalized.id] = normalized;
          continue;
        }

        const remoteUpdated = new Date(normalized.updatedAt || normalized.createdAt || 0).getTime();
        const localUpdated = new Date(existing.updatedAt || existing.createdAt || 0).getTime();

        if (remoteUpdated >= localUpdated) {
          collection[normalized.id] = normalized;
        }
      }

      for (const key of Object.keys(collection)) {
        if (!normalizedDocs.some((d: any) => {
          const normalized = this.normalizeRecord(entityName as EntityName, d);
          return normalized.id === key;
        })) {
          delete collection[key];
        }
      }
    }
    await this.persist();
  }

  private async processQueue() {
    const now = Date.now();

    const deduplicatedQueue = new Map<string, PendingAction>();
    for (const action of this.data.queue) {
      const key = `${action.entity}:${action.recordId}:${action.operation}`;
      const existing = deduplicatedQueue.get(key);
      if (!existing || new Date(action.timestamp).getTime() > new Date(existing.timestamp).getTime()) {
        deduplicatedQueue.set(key, action);
      }
    }
    this.data.queue = [...deduplicatedQueue.values()];

    const pendingActions = this.data.queue.filter(
      (action) =>
        (action.status === "pending" || action.status === "failed") &&
        (action.nextAttemptAt ?? 0) <= now,
    );
    for (const action of pendingActions) {
      if (!this.online) {
        break;
      }
      await this.markActionComplete(action.id, "processing");
      await this.persist();
      try {
        switch (action.operation) {
          case "delete": {
            await this.primaryModels[action.entity].findOneAndDelete({
              id: action.recordId,
            });
            break;
          }
          case "create": {
            await this.primaryModels[action.entity].create(action.payload);
            break;
          }
          default: {
            await this.primaryModels[action.entity].findOneAndUpdate(
              { id: action.recordId },
              { $set: action.payload },
              { upsert: true, new: true },
            );
            break;
          }
        }
        await this.markActionComplete(action.id, "succeeded");
      } catch (error) {
        await this.markActionComplete(
          action.id,
          "failed",
          (error as Error).message,
        );
      }
    }
    this.data.queue = this.data.queue.filter(
      (action) => action.status !== "succeeded",
    );
    await this.persist();
  }

  async migrateToPrimary() {
    await this.ensureInitialized();
    const migrated: string[] = [];
    for (const entity of [
      "users",
      "requests",
      "campaigns",
      "notifications",
    ] as EntityName[]) {
      const collection = this.getCollection(entity);
      for (const record of Object.values(collection)) {
        const doc = record as Record<string, any>;
        const id = doc.id;
        if (!id) continue;
        try {
          await this.primaryModels[entity].findOneAndUpdate(
            { id },
            { $set: doc },
            { upsert: true, new: true },
          );
          migrated.push(id);
        } catch (error) {
          console.warn(
            `[FallbackStorage] Migration failed for ${entity}/${id}:`,
            error,
          );
        }
      }
    }
    this.data.meta.lastSync = Date.now();
    this.data.meta.lastSuccessfulSync = Date.now();
    await this.persist();
    return {
      success: true,
      migrated: migrated.length,
      message: "Fallback data migrated",
    };
  }
}

const fallbackStorage = new FallbackStorage(
  {
    users: MongoUser,
    requests: MongoRequest,
    campaigns: MongoCampaign,
    notifications: MongoNotification,
  },
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
    "..",
    "artifacts",
    "api-server",
    "data",
    "fallback-storage.json",
  ),
);

function createModelProxy<T extends Function>(
  entity: EntityName,
  primaryModel: T,
): T {
  const storage = fallbackStorage;
  const collectionApi = {
    findOne(query: Record<string, any> = {}) {
      return storage.find(entity, query).findOne();
    },
    find(query: Record<string, any> = {}) {
      return storage.find(entity, query);
    },
    async countDocuments(query: Record<string, any> = {}) {
      return storage.countDocuments(entity, query);
    },
    async exists(query: Record<string, any> = {}) {
      const record = await storage.findOne(entity, query);
      return !!record;
    },
    async create(doc: Record<string, any> = {}) {
      return storage.createRecord(entity, doc);
    },
    async findOneAndUpdate(
      query: Record<string, any> = {},
      update: Record<string, any> = {},
      options: Record<string, any> = {},
    ) {
      return storage.updateRecord(entity, query, update, options);
    },
    async findOneAndDelete(query: Record<string, any> = {}) {
      return storage.findOneAndDelete(entity, query);
    },
    async updateOne(
      query: Record<string, any> = {},
      update: Record<string, any> = {},
    ) {
      return storage.updateOne(entity, query, update);
    },
    async deleteMany(query: Record<string, any> = {}) {
      return storage.deleteMany(entity, query);
    },
  };

  return new Proxy(function () {}, {
    construct(_target, args) {
      return storage["buildDocument"](entity, args[0] || {});
    },
    get(_target, prop, receiver) {
      if (prop in collectionApi) {
        return (collectionApi as any)[prop];
      }
      if (prop === "modelName") {
        return (primaryModel as any).modelName;
      }
      return (primaryModel as any)[prop];
    },
  }) as unknown as T;
}

export async function connectDB(): Promise<boolean> {
  const uri = process.env.MONGODB_ATLAS_URI || process.env.MONGODB_URI;
  if (!uri) {
    fallbackStorage.setConnectionState(false, "missing-uri");
    return false;
  }
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
      socketTimeoutMS: 3000,
      maxPoolSize: 5,
      minPoolSize: 1,
    });
    fallbackStorage.setConnectionState(true, "connect-success");
    await fallbackStorage.synchronize();
    return true;
  } catch (err) {
    console.error("[MongoDB] Connection failed:", err);
    fallbackStorage.setConnectionState(false, "connect-failed");
    return false;
  }
}

export function isMongoConnected(): boolean {
  return fallbackStorage.isOnline() && mongoose.connection.readyState === 1;
}

export function getConnectionStatus(): {
  atlas: boolean;
  offline: boolean;
  pendingOperations: number;
  queueSize: number;
  syncState: string;
} {
  const stats = fallbackStorage.getStats();
  return {
    atlas: isMongoConnected(),
    offline: stats.offlineStatus,
    pendingOperations: stats.pendingOperations,
    queueSize: stats.queueSize,
    syncState: stats.syncState,
  };
}

export function getFallbackStorage(): FallbackStorage {
  return fallbackStorage;
}

export async function migrateData() {
  return fallbackStorage.migrateToPrimary();
}

export const User: any = createModelProxy("users", MongoUser);
export const Request: any = createModelProxy("requests", MongoRequest);
export const Campaign: any = createModelProxy("campaigns", MongoCampaign);
export const Notification: any = createModelProxy(
  "notifications",
  MongoNotification,
);
