# Offline Architecture and Fallback Storage

This document describes the offline-first fallback storage used by the Local Aid backend and how synchronization works.

## Overview

- The system uses MongoDB via Mongoose as the primary data store.
- When the primary database is unavailable, a local in-process fallback storage (JSON file) is used to continue serving reads and writes.
- The fallback storage maintains an in-memory representation of collections and persists them to disk under `artifacts/api-server/data/fallback-storage.json`.

## FallbackStorage (lib/mongodb/src/index.ts)

Key features:

- Persistent state: users, requests, campaigns, notifications, volunteers and a `queue` of pending actions are persisted to a JSON file.
- Queue of operations: actions (create/update/delete) are queued as `PendingAction` objects when writes cannot be applied to the primary DB.
- Retry & backoff: failed operations are retried using exponential backoff with a configurable cap (implemented via `getBackoffDelay`).
- Synchronization: when connectivity is restored, `synchronize()` pulls remote data, processes the queued actions, and then pulls remote data again to reconcile state.
- Status metadata: `meta` contains `pendingOperations`, `failedOperations`, `syncState`, `lastSync`, `lastSuccessfulSync`, and `databaseStatus` for diagnostics.

## Queue semantics

- Each queued action contains:
  - `id` (unique queue id)
  - `entity` (collection name)
  - `recordId` (target id)
  - `operation` (create/update/delete)
  - `payload` (document data)
  - `timestamp`, `retries`, `status`, `nextAttemptAt`, `lastError`
- Actions start in `pending` state.
- When `processQueue()` runs, actions that are due (`nextAttemptAt <= now`) are moved to `processing` and attempted against the primary DB.
- On success, an action is marked `succeeded` and removed from the queue; on failure it is marked `failed`, `retries` is incremented, and `nextAttemptAt` is set using exponential backoff.

## Persistence and crash-safety

- All state updates call `persist()` which writes to a temporary file then renames it into place (atomic on most filesystems).
- `loadFromDisk()` runs at startup and ensures any queued actions survive process restarts.

## APIs and proxies

- The library exposes model proxies (`User`, `Request`, `Campaign`, `Notification`) that behave like Mongoose models but route reads/writes to the fallback storage when the primary DB is offline.
- Methods supported: `findOne`, `find`, `countDocuments`, `exists`, `create`, `findOneAndUpdate`, `findOneAndDelete`, `updateOne`, `deleteMany`.

## Monitoring & diagnostics

- `getFallbackStorage().getStats()` returns counts and queue metrics.
- Health endpoints expose fallback diagnostics when the DB is offline.

## Migration

- `migrateToPrimary()` attempts to write fallback data back to the primary DB once connectivity is restored.

## Operational notes

- Keep monitoring logs for repeated failures and growing queue sizes.
- For large queues, consider throttling client write rates or increasing worker resources while the queue drains.
- Queue items are processed sequentially in the current implementation; a future improvement can use a parallel worker pool with concurrency control per-entity.

---

Path: `lib/mongodb/src/index.ts` and persisted file `artifacts/api-server/data/fallback-storage.json`.
