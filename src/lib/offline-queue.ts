export const FIELD_QUEUE_KINDS = ["checklist", "incident", "attendance"] as const;
export type FieldQueueKind = (typeof FIELD_QUEUE_KINDS)[number];

export type FieldQueueItem = {
  id: string;
  organizationId: string;
  userId: string;
  kind: FieldQueueKind;
  payload: Record<string, unknown>;
};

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
