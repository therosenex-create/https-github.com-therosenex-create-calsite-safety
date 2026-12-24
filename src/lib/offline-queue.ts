export const FIELD_QUEUE_KINDS = ["checklist", "incident", "attendance"] as const;
export type FieldQueueKind = (typeof FIELD_QUEUE_KINDS)[number];

export type FieldQueueItem = {
  id: string;
  organizationId: string;
  userId: string;
  kind: FieldQueueKind;
  payload: Record<string, unknown>;
  savedAt?: number;
};

export const QUEUE_EVENT = "calsite-queue";
export const QUEUE_BATCH = 20;
export const PAYLOAD_LIMIT = 20_000;

/** These can succeed on a later try. Any other server code is a lasting rejection of this payload. */
const RETRYABLE_SYNC_ERRORS = new Set(["generic", "subscription_inactive"]);

export function shouldKeepDraft(error: string | undefined) {
  if (error === undefined) return true;
  return RETRYABLE_SYNC_ERRORS.has(error);
}

export function isLastingSyncError(error: string | undefined) {
  return error !== undefined && !shouldKeepDraft(error);
}

export type SyncStatus = "idle" | "waiting" | "syncing" | "synced" | "failed";

/** Phone status for the existing field queue. Authenticated pages are not available offline. */
export function syncStatus(input: {
  count: number;
  online: boolean;
  syncing: boolean;
  failed: boolean;
  synced: boolean;
}): SyncStatus {
  if (input.failed) return "failed";
  if (input.syncing && input.count > 0) return "syncing";
  if (input.count > 0 || !input.online) return input.count > 0 ? "waiting" : "idle";
  if (input.synced) return "synced";
  return "idle";
}

/** Check-in is not queued. A later apply would need a conflict model for one open punch, order, and punch time. */
export function checkInRequiresConnection() {
  return true;
}

export function notifyQueue() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT));
}

export function queueOrder(items: FieldQueueItem[]) {
  return [...items].sort((a, b) => (a.savedAt ?? 0) - (b.savedAt ?? 0));
}

/** An older checklist for the same inspection must not overwrite a later one. */
export function keepLatestChecklists(items: FieldQueueItem[]) {
  const ordered = queueOrder(items);
  const newest = new Map<string, string>();
  for (const item of ordered) {
    if (item.kind === "checklist") newest.set(String(item.payload.inspectionId ?? ""), item.id);
  }
  const drop: string[] = [];
  const keep: FieldQueueItem[] = [];
  for (const item of ordered) {
    if (item.kind === "checklist" && newest.get(String(item.payload.inspectionId ?? "")) !== item.id) drop.push(item.id);
    else keep.push(item);
  }
  return { keep, drop };
}

/** Rows for another company or another person stay on the phone and are not shown. */
export function visibleToCompany(items: FieldQueueItem[], organizationId: string, userId: string) {
  return items.filter((item) => item.organizationId === organizationId && item.userId === userId);
}

const DB_NAME = "calsite-field-queue";
const STORE = "items";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readQueue(): Promise<FieldQueueItem[]> {
  if (typeof indexedDB === "undefined") return [];
  const database = await openDb();
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result ?? []) as FieldQueueItem[]);
    request.onerror = () => reject(request.error);
  });
}

export async function remember(item: FieldQueueItem) {
  await putQueue({ ...item, savedAt: item.savedAt ?? Date.now() });
  notifyQueue();
}

export async function putQueue(item: FieldQueueItem) {
  const database = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeQueue(id: string) {
  const database = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function postQueue(items: { id: string; kind: FieldQueueKind; payload: Record<string, unknown> }[]) {
  const response = await fetch("/api/field/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!response.ok) throw new Error("sync_failed");
  return response.json() as Promise<{ results: { id: string; ok: boolean; error?: string }[] }>;
}
