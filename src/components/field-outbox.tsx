"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  PAYLOAD_LIMIT,
  QUEUE_BATCH,
  QUEUE_EVENT,
  keepLatestChecklists,
  postQueue,
  readQueue,
  removeQueue,
  visibleToCompany,
  type FieldQueueItem,
} from "@/lib/offline-queue";

const PERMANENT = new Set([
  "not_found",
  "forbidden",
  "invalid",
  "subscription_inactive",
  "evidence_required",
  "open_actions",
  "open_findings",
  "file_type",
  "photo_type",
  "file_too_large",
]);

export function FieldOutbox({
  organizationId,
  userId,
  pendingLabel,
  syncedLabel,
  failedLabel,
  retryLabel,
}: {
  organizationId: string;
  userId: string;
  pendingLabel: string;
  syncedLabel: string;
  failedLabel: string;
  retryLabel: string;
}) {
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState<"idle" | "pending" | "synced" | "failed">("idle");
  const busy = useRef(false);

  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const mine = visibleToCompany(await readQueue(), organizationId, userId);
      const { keep, drop } = keepLatestChecklists(mine);
      for (const id of drop) await removeQueue(id);
      const oversized = keep.filter((item) => JSON.stringify(item.payload).length > PAYLOAD_LIMIT);
      for (const item of oversized) await removeQueue(item.id);
      const ready = keep.filter((item) => JSON.stringify(item.payload).length <= PAYLOAD_LIMIT);
      setCount(ready.length);
      if (ready.length === 0) {
        if (oversized.length > 0) setPhase("failed");
        return;
      }
      setPhase("pending");
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      let failed = oversized.length > 0;
      for (let index = 0; index < ready.length; index += QUEUE_BATCH) {
        const chunk = ready.slice(index, index + QUEUE_BATCH);
        const body = await postQueue(chunk.map(toRequest));
        for (const result of body.results) {
          if (result.ok || (result.error && PERMANENT.has(result.error))) await removeQueue(result.id);
          if (!result.ok) failed = true;
        }
      }
      const left = visibleToCompany(await readQueue(), organizationId, userId);
      setCount(left.length);
      setPhase(failed ? "failed" : "synced");
    } catch {
      setPhase("failed");
    } finally {
      busy.current = false;
    }
  }, [organizationId, userId]);

  useEffect(() => {
    const run = () => {
      void flush();
    };
    const timer = window.setTimeout(run, 0);
    window.addEventListener("online", run);
    window.addEventListener(QUEUE_EVENT, run);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", run);
      window.removeEventListener(QUEUE_EVENT, run);
    };
  }, [flush]);

  if (phase === "idle" && count === 0) return null;
  const text = phase === "synced" ? syncedLabel : phase === "failed" ? failedLabel : `${pendingLabel} · ${count}`;
  return (
    <div className="mb-4" role="status">
      <p className={phase === "failed" ? "alert" : "note"}>{text}</p>
      {phase === "failed" ? (
        <button className="btn mt-2 min-h-14 w-full text-base" type="button" onClick={() => void flush()}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

function toRequest(item: FieldQueueItem) {
  return { id: item.id, kind: item.kind, payload: item.payload };
}
