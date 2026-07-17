import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// ============================================
// NETWORK STATUS MONITOR
// ============================================

type NetworkListener = (isOnline: boolean) => void;

const networkListeners: Set<NetworkListener> = new Set();
let _isOnline = true;
let _lastHealthCheck = 0;
let _lastHealthResult = false;
let _healthCheckInProgress = false;

export function isOnline(): boolean {
  return _isOnline;
}

export function onNetworkChange(listener: NetworkListener): () => void {
  networkListeners.add(listener);
  return () => networkListeners.delete(listener);
}

function emitNetworkChange(online: boolean) {
  if (_isOnline !== online) {
    _isOnline = online;
    networkListeners.forEach((l) => {
      try { l(online); } catch {}
    });
  }
}

// ============================================
// API URL RESOLUTION
// ============================================

const DEV_PORT = 4000;

function resolveApiUrl(): string {
  // 1. Explicit env var (highest priority)
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl) return envUrl;

  // 2. Expo Constants (auto-detects host from dev server)
  try {
    const expoConstants = require("expo-constants");
    const c = expoConstants.default || expoConstants;
    const hostUri: string | undefined =
      c.expoConfig?.hostUri ||
      c.debuggerHost ||
      c.manifest?.hostUri ||
      c.linkingUri;
    if (hostUri) {
      const host = hostUri.split(":")[0];
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        return `http://${host}:${DEV_PORT}/api`;
      }
    }
  } catch {}

  // 3. Platform-specific fallbacks
  if (Platform.OS === "android") {
    return `http://10.0.2.2:${DEV_PORT}/api`;
  }
  if (Platform.OS === "ios") {
    return `http://localhost:${DEV_PORT}/api`;
  }

  // 4. Web / default
  return `http://localhost:${DEV_PORT}/api`;
}

const API_URL = resolveApiUrl();

export function getApiBaseUrl(): string {
  return API_URL;
}

// ============================================
// PERFORMANCE CONFIGURATION
// ============================================

const REQUEST_TIMEOUT = 8000;
const AUTH_TIMEOUT = 8000;
const HEALTH_TIMEOUT = 4000;
const RETRY_DELAY_MS = 500;
const HEALTH_CACHE_TTL = 15000;
const STALE_HEALTH_CACHE_TTL = 30000;

// ============================================
// RESPONSE CACHE (for GET operations)
// ============================================

const responseCache = new Map<string, { data: any; expiry: number }>();

function getCacheKey(url: string, query?: Record<string, any>) {
  return query ? `${url}?${JSON.stringify(query)}` : url;
}

function getFromCache(key: string) {
  const cached = responseCache.get(key);
  if (cached && cached.expiry > Date.now()) {
    return cached.data;
  }
  responseCache.delete(key);
  return null;
}

function setCache(key: string, data: any, ttlMs = 5 * 60 * 1000) {
  responseCache.set(key, { data, expiry: Date.now() + ttlMs });
}

function clearCache() {
  responseCache.clear();
}

// ============================================
// PERSISTENT CACHE (survives app restarts)
// ============================================

const PERSISTENT_CACHE_PREFIX = "localaid_data_cache_";
const PERSISTENT_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

async function getPersistentCache<T = any>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(`${PERSISTENT_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.expiry && parsed.expiry < Date.now()) {
      AsyncStorage.removeItem(`${PERSISTENT_CACHE_PREFIX}${key}`).catch(() => {});
      return null;
    }
    return parsed.data as T;
  } catch {
    return null;
  }
}

async function setPersistentCache(key: string, data: any): Promise<void> {
  try {
    const entry = { data, expiry: Date.now() + PERSISTENT_CACHE_TTL, cachedAt: Date.now() };
    await AsyncStorage.setItem(`${PERSISTENT_CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {}
}

async function clearPersistentCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter((k) => k.startsWith(PERSISTENT_CACHE_PREFIX));
    if (cacheKeys.length) await AsyncStorage.multiRemove(cacheKeys);
  } catch {}
}

// ============================================
// OFFLINE WRITE QUEUE
// ============================================

interface OfflineAction {
  id: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  endpoint: string;
  body?: any;
  timestamp: number;
  retries: number;
  status: "pending" | "processing" | "failed" | "succeeded";
}

const OFFLINE_QUEUE_KEY = "localaid_offline_queue";

async function getOfflineQueue(): Promise<OfflineAction[]> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveOfflineQueue(queue: OfflineAction[]): Promise<void> {
  try {
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {}
}

async function enqueueOfflineAction(action: Omit<OfflineAction, "id" | "timestamp" | "retries" | "status">): Promise<void> {
  const queue = await getOfflineQueue();
  const entry: OfflineAction = {
    ...action,
    id: `offline_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    retries: 0,
    status: "pending",
  };
  queue.push(entry);
  await saveOfflineQueue(queue);
}

async function processOfflineQueue(): Promise<void> {
  if (!_isOnline) return;
  const queue = await getOfflineQueue();
  const pending = queue.filter((a) => a.status === "pending" || a.status === "failed");
  if (!pending.length) return;

  const remaining: OfflineAction[] = [];
  for (const action of queue) {
    if (action.status === "succeeded") continue;
    try {
      const headers = await getHeaders();
      const res = await fetchWithTimeout(`${API_URL}${action.endpoint}`, {
        method: action.method,
        headers,
        body: action.body ? JSON.stringify(action.body) : undefined,
      }, REQUEST_TIMEOUT, 0, 0);
      if (res.ok) {
        action.status = "succeeded";
      } else {
        action.retries++;
        action.status = action.retries >= 3 ? "failed" : "pending";
        remaining.push(action);
      }
    } catch {
      action.retries++;
      action.status = action.retries >= 3 ? "failed" : "pending";
      remaining.push(action);
    }
  }
  await saveOfflineQueue(remaining);
}

// ============================================
// STRUCTURED LOGGING (dev only, never exposed to users)
// ============================================

function log(level: "debug" | "warn" | "error", tag: string, msg: string, data?: any) {
  if (__DEV__) {
    const ts = new Date().toISOString().slice(11, 23);
    const prefix = `[${ts}][${tag}]`;
    if (level === "debug") console.debug(prefix, msg, data ?? "");
    else if (level === "warn") console.warn(prefix, msg, data ?? "");
    else console.error(prefix, msg, data ?? "");
  }
}

// ============================================
// FETCH WITH TIMEOUT + RETRY
// ============================================

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeout = REQUEST_TIMEOUT,
  retryAttempt = 0,
  maxRetries = 1,
): Promise<Response> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(url, { ...options, signal: controller.signal });

    clearTimeout(timeoutId);
    return response;
  } catch (error: any) {
    const isTimeout = error.message?.includes("timed out") || error.name === "AbortError";
    const isNetworkError =
      error.message?.includes("Failed to fetch") ||
      error.message?.includes("Network request failed") ||
      error.message?.includes("NetworkError");

    if (isNetworkError) {
      emitNetworkChange(false);
    }

    if (isTimeout && retryAttempt < maxRetries) {
      await new Promise((r) =>
        setTimeout(r, RETRY_DELAY_MS * Math.pow(2, retryAttempt)),
      );
      return fetchWithTimeout(url, options, timeout, retryAttempt + 1, maxRetries);
    }

    throw error;
  }
}

// ============================================
// AUTH TOKEN MANAGEMENT
// ============================================

let cachedAuthToken: string | null = null;

export function setAuthTokenSync(token: string | null) {
  cachedAuthToken = token;
  if (!token) clearCache();
}

export async function setAuthToken(token: string | null) {
  cachedAuthToken = token;
  if (token) {
    AsyncStorage.setItem("auth_token", token).catch(() => {});
    clearCache();
  } else {
    AsyncStorage.removeItem("auth_token").catch(() => {});
    clearCache();
  }
}

async function getHeaders() {
  const token = cachedAuthToken || (await AsyncStorage.getItem("auth_token"));
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ============================================
// HEALTH CHECK (intelligent with stale-while-revalidate)
// ============================================

export async function checkApiHealth(): Promise<boolean> {
  const now = Date.now();

  // Serve from fresh cache
  if (_lastHealthCheck && now - _lastHealthCheck < HEALTH_CACHE_TTL) {
    return _lastHealthResult;
  }

  // If a check is already in progress, wait for it
  if (_healthCheckInProgress) {
    await new Promise((r) => setTimeout(r, 500));
    return _lastHealthResult;
  }

  _healthCheckInProgress = true;
  try {
    const res = await fetchWithTimeout(`${API_URL}/healthz`, {}, HEALTH_TIMEOUT, 0, 0);
    const healthy = res.ok;
    _lastHealthCheck = Date.now();
    _lastHealthResult = healthy;
    if (healthy) emitNetworkChange(true);
    log("debug", "Health", `API ${healthy ? "healthy" : "unhealthy"}`);
    return healthy;
  } catch {
    _lastHealthCheck = Date.now();
    _lastHealthResult = false;
    emitNetworkChange(false);
    log("warn", "Health", "API unreachable");
    return false;
  } finally {
    _healthCheckInProgress = false;
  }
}

/**
 * Background health check - never throws, never blocks UI.
 * Updates network status and cache silently.
 */
export function backgroundHealthCheck() {
  checkApiHealth().catch(() => {});
}

// ============================================
// AUTH API (offline-first)
// ============================================

interface OfflineCredentials {
  email: string;
  passwordHash: string;
  user: any;
  token: string;
  cachedAt: number;
}

const OFFLINE_CREDENTIALS_KEY = "localaid_offline_credentials";

/**
 * Cache credentials for offline login.
 * We store a hashed version (not the raw password) plus the server-issued token + user.
 */
export async function cacheOfflineCredentials(
  email: string,
  password: string,
  user: any,
  token: string,
): Promise<void> {
  try {
    // Simple hash for offline validation (NOT for security - just prevents plain-text storage)
    const hash = await simpleHash(password);
    const creds: OfflineCredentials = {
      email: email.toLowerCase(),
      passwordHash: hash,
      user,
      token,
      cachedAt: Date.now(),
    };
    await AsyncStorage.setItem(OFFLINE_CREDENTIALS_KEY, JSON.stringify(creds));
    log("debug", "Auth", `Cached offline credentials for ${email}`);
  } catch (err) {
    log("warn", "Auth", "Failed to cache offline credentials", err);
  }
}

/**
 * Attempt offline login using cached credentials.
 * Returns null if no cached credentials exist or validation fails.
 */
export async function attemptOfflineLogin(
  email: string,
  password: string,
): Promise<{ user: any; token: string } | null> {
  try {
    const stored = await AsyncStorage.getItem(OFFLINE_CREDENTIALS_KEY);
    if (!stored) return null;

    const creds: OfflineCredentials = JSON.parse(stored);

    // Check if credentials are too old (> 30 days)
    if (Date.now() - creds.cachedAt > 30 * 24 * 60 * 60 * 1000) {
      await AsyncStorage.removeItem(OFFLINE_CREDENTIALS_KEY);
      return null;
    }

    if (creds.email !== email.toLowerCase()) return null;

    const hash = await simpleHash(password);
    if (creds.passwordHash !== hash) return null;

    log("debug", "Auth", `Offline login successful for ${email}`);
    return { user: creds.user, token: creds.token };
  } catch {
    return null;
  }
}

/**
 * Simple hash for offline credential comparison.
 * Uses a basic implementation since we're just preventing plain-text comparison.
 */
async function simpleHash(input: string): Promise<string> {
  // Use a simple deterministic hash for offline comparison
  // This is NOT cryptographic - it's just to avoid storing plain passwords
  let hash = 0;
  const str = `localaid_${input}_v1`;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return `h_${Math.abs(hash).toString(36)}_${str.length}`;
}

export async function login(payload: {
  email: string;
  password: string;
}): Promise<any> {
  log("debug", "Login", `Attempting login for: ${payload.email}`);
  clearCache();

  try {
    const res = await fetchWithTimeout(
      `${API_URL}/auth/login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      AUTH_TIMEOUT,
      0,
      0,
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || "Login failed");
    }

    const result = await res.json();
    emitNetworkChange(true);
    processOfflineQueue().catch(() => {});
    log("debug", "Login", `API login successful (${result.user?.role})`);

    if (result.token) {
      cachedAuthToken = result.token;
      clearCache();
      // Cache credentials for offline use
      cacheOfflineCredentials(payload.email, payload.password, result.user, result.token).catch(() => {});
    }

    return result;
  } catch (error: any) {
    const isNetworkError =
      error.message?.includes("Failed to fetch") ||
      error.message?.includes("Network request failed") ||
      error.message?.includes("timed out") ||
      error.name === "AbortError";

    if (isNetworkError) {
      log("warn", "Login", "API unreachable, attempting offline login");
      emitNetworkChange(false);

      // Attempt offline login
      const offlineResult = await attemptOfflineLogin(payload.email, payload.password);
      if (offlineResult) {
        log("debug", "Login", "Offline login successful");
        cachedAuthToken = offlineResult.token;
        clearCache();
        return offlineResult;
      }

      // No offline credentials - throw user-friendly error
      throw new OfflineError();
    }

    throw error;
  }
}

/**
 * Custom error class for offline/unreachable scenarios.
 * Shows user-friendly messages instead of technical errors.
 */
export class OfflineError extends Error {
  constructor(message?: string) {
    super(message || "offline");
    this.name = "OfflineError";
  }
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export async function register(payload: {
  email: string;
  password: string;
  name: string;
  role: string;
  phone: string;
  district: string;
}): Promise<any> {
  clearCache();

  try {
    const res = await fetchWithTimeout(
      `${API_URL}/auth/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
      AUTH_TIMEOUT,
      0,
      0,
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || "Registration failed");
    }

    const result = await res.json();
    emitNetworkChange(true);
    if (result.token) {
      cachedAuthToken = result.token;
      clearCache();
      cacheOfflineCredentials(payload.email, payload.password, result.user, result.token).catch(() => {});
    }
    return result;
  } catch (error: any) {
    const isNetworkError =
      error.message?.includes("Failed to fetch") ||
      error.message?.includes("Network request failed") ||
      error.message?.includes("timed out");

    if (isNetworkError) {
      emitNetworkChange(false);
      throw new OfflineError();
    }
    throw error;
  }
}

// ============================================
// DATA FETCHING (resilient to offline)
// ============================================

export async function getRequests(): Promise<any[]> {
  try {
    const cacheKey = getCacheKey(`${API_URL}/requests`);
    const cached = getFromCache(cacheKey);
    if (cached !== null) return cached;

    const res = await fetchWithTimeout(`${API_URL}/requests?limit=500`, {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch requests");
    const json = await res.json();
    const data = json.data || [];
    setCache(cacheKey, data);
    setPersistentCache("requests", data).catch(() => {});
    return data;
  } catch {
    const stale = await getPersistentCache<any[]>("requests");
    return stale || [];
  }
}

export async function getCampaigns(): Promise<any[]> {
  try {
    const cacheKey = getCacheKey(`${API_URL}/campaigns`);
    const cached = getFromCache(cacheKey);
    if (cached !== null) return cached;

    const res = await fetchWithTimeout(`${API_URL}/campaigns`, {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch campaigns");
    const json = await res.json();
    const data = json.data || [];
    setCache(cacheKey, data);
    setPersistentCache("campaigns", data).catch(() => {});
    return data;
  } catch {
    const stale = await getPersistentCache<any[]>("campaigns");
    return stale || [];
  }
}

export async function getJoinedCampaigns(): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/campaigns/joined`, {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch joined campaigns");
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function getCampaignParticipants(id: string): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/campaigns/${id}/participants`,
      { headers: await getHeaders() },
    );
    if (!res.ok) throw new Error("Failed to fetch participants");
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function getVolunteers(): Promise<any[]> {
  try {
    const cacheKey = getCacheKey(`${API_URL}/volunteers`);
    const cached = getFromCache(cacheKey);
    if (cached !== null) return cached;

    const res = await fetchWithTimeout(`${API_URL}/volunteers`, {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch volunteers");
    const json = await res.json();
    const data = json.data || [];
    setCache(cacheKey, data);
    setPersistentCache("volunteers", data).catch(() => {});
    return data;
  } catch {
    const stale = await getPersistentCache<any[]>("volunteers");
    return stale || [];
  }
}

export async function getNotifications(): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/notifications`, {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch notifications");
    const json = await res.json();
    const data = json.data || json;
    setPersistentCache("notifications", data).catch(() => {});
    return data;
  } catch {
    const stale = await getPersistentCache<any[]>("notifications");
    return stale || [];
  }
}

export async function createRequest(payload: unknown): Promise<any> {
  clearCache();
  if (!_isOnline) {
    await enqueueOfflineAction({ method: "POST", endpoint: "/requests", body: payload });
    return { id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...payload as any, status: "submitted" };
  }
  const res = await fetchWithTimeout(`${API_URL}/requests`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => "Unknown error");
    throw new Error(`Failed to create request: ${res.status} - ${errorText}`);
  }
  return await res.json();
}

export async function updateRequest(
  id: string,
  payload: unknown,
): Promise<any> {
  clearCache();
  if (!_isOnline) {
    await enqueueOfflineAction({ method: "PUT", endpoint: `/requests/${id}`, body: payload });
    return { id, ...payload as any };
  }
  const res = await fetchWithTimeout(`${API_URL}/requests/${id}`, {
    method: "PUT",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to update request");
  }
  return await res.json();
}

export async function createCampaign(payload: unknown): Promise<any> {
  clearCache();
  if (!_isOnline) {
    await enqueueOfflineAction({ method: "POST", endpoint: "/campaigns", body: payload });
    return { id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...payload as any };
  }
  const res = await fetchWithTimeout(`${API_URL}/campaigns`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to create campaign");
  }
  return await res.json();
}

export async function joinCampaign(id: string): Promise<any> {
  clearCache();
  if (!_isOnline) {
    await enqueueOfflineAction({ method: "POST", endpoint: `/campaigns/${id}/join` });
    return { id };
  }
  const res = await fetchWithTimeout(`${API_URL}/campaigns/${id}/join`, {
    method: "POST",
    headers: await getHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Failed to join campaign");
  }
  return data.campaign || data;
}

export async function updateNotification(
  id: string,
  payload: unknown,
): Promise<any> {
  clearCache();
  if (!_isOnline) {
    await enqueueOfflineAction({ method: "PUT", endpoint: `/notifications/${id}`, body: payload });
    return { id, ...payload as any };
  }
  const res = await fetchWithTimeout(`${API_URL}/notifications/${id}`, {
    method: "PUT",
    headers: await getHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || "Failed to update notification");
  }
  return await res.json();
}

export async function put(endpoint: string, data: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}${endpoint}`, {
    method: "PUT",
    headers: await getHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Request failed");
  return await res.json();
}

export async function post(endpoint: string, data: unknown): Promise<any> {
  const res = await fetchWithTimeout(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Request failed");
  return await res.json();
}

export async function uploadAvatar(uri: string): Promise<string | null> {
  try {
    const token = cachedAuthToken || (await AsyncStorage.getItem("auth_token"));
    const formData = new FormData();
    const filename = uri.split("/").pop() ?? "avatar.jpg";
    const ext = filename.split(".").pop() ?? "jpg";

    if (Platform.OS === "web") {
      const response = await fetch(uri);
      const blob = await response.blob();
      formData.append("avatar", blob, filename);
    } else {
      formData.append("avatar", {
        uri,
        name: filename,
        type: `image/${ext === "jpg" ? "jpeg" : ext}`,
      } as any);
    }

    const res = await fetchWithTimeout(`${API_URL}/users/avatar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (!data.avatarUrl) return null;
    const baseUrl = API_URL.replace("/api", "");
    return `${baseUrl}${data.avatarUrl}`;
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  try {
    await fetchWithTimeout(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: await getHeaders(),
    }).catch(() => {});
  } finally {
    cachedAuthToken = null;
    AsyncStorage.removeItem("auth_token").catch(() => {});
    clearCache();
    clearPersistentCache().catch(() => {});
  }
}

// ============================================
// VOLUNTEER IMPACT DATA (from MongoDB)
// ============================================

export async function getVolunteerImpactCategories(
  volunteerId: string,
): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/volunteers/${volunteerId}/impact/categories`,
      { headers: await getHeaders() },
    );
    if (!res.ok) throw new Error("Failed to fetch category stats");
    return await res.json();
  } catch {
    return [];
  }
}

export async function getVolunteerImpactMonthly(
  volunteerId: string,
): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/volunteers/${volunteerId}/impact/monthly`,
      { headers: await getHeaders() },
    );
    if (!res.ok) throw new Error("Failed to fetch monthly stats");
    return await res.json();
  } catch {
    return [];
  }
}

// ============================================
// CHAT
// ============================================

export interface ChatMessage {
  id: string;
  taskId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  timestamp: string;
  read: boolean;
}

export interface ChatThread {
  taskId: string;
  lastMessage: ChatMessage;
  unreadCount: number;
  participants: Array<{ id: string; name: string; role: string }>;
}

export async function getChatMessages(taskId: string): Promise<ChatMessage[]> {
  try {
    const cacheKey = getCacheKey(`${API_URL}/chat/${taskId}/messages`);
    const cached = getFromCache(cacheKey);
    if (cached !== null) return cached;

    const res = await fetchWithTimeout(`${API_URL}/chat/${taskId}/messages`, {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch chat messages");
    const json = await res.json();
    const data = json.data || [];
    setCache(cacheKey, data, 30 * 1000);
    return data;
  } catch {
    return [];
  }
}

export async function sendChatMessage(
  taskId: string,
  msg: { senderId: string; senderName: string; senderRole: string; content: string },
): Promise<ChatMessage | null> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/chat/${taskId}/messages`, {
      method: "POST",
      headers: await getHeaders(),
      body: JSON.stringify(msg),
    });
    if (!res.ok) throw new Error("Failed to send chat message");
    // Invalidate the messages cache for this task
    responseCache.delete(getCacheKey(`${API_URL}/chat/${taskId}/messages`));
    return await res.json();
  } catch {
    return null;
  }
}

export async function getChatThreads(userId: string): Promise<ChatThread[]> {
  try {
    const cacheKey = getCacheKey(`${API_URL}/chat/threads`, { userId });
    const cached = getFromCache(cacheKey);
    if (cached !== null) return cached;

    const res = await fetchWithTimeout(
      `${API_URL}/chat/threads?userId=${encodeURIComponent(userId)}`,
      { headers: await getHeaders() },
    );
    if (!res.ok) throw new Error("Failed to fetch chat threads");
    const json = await res.json();
    const data = json.data || [];
    setCache(cacheKey, data, 30 * 1000);
    return data;
  } catch {
    return [];
  }
}

// ============================================
// PUSH NOTIFICATION TOKEN REGISTRATION
// ============================================

export async function registerPushToken(
  userId: string,
  pushToken: string,
): Promise<void> {
  await fetchWithTimeout(
    `${API_URL}/notifications/register-push`,
    {
      method: "POST",
      headers: await getHeaders(),
      body: JSON.stringify({ userId, pushToken }),
    },
    REQUEST_TIMEOUT,
    0,
    0,
  );
}


