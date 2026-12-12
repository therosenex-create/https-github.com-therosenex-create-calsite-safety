"use client";

import { useCallback, useEffect, useState } from "react";
import { postQueue, readQueue, removeQueue, visibleToCompany } from "@/lib/offline-queue";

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

  const flush = useCallback(async () => {
    const mine = visibleToCompany(await readQueue(), organizationId, userId);
    setCount(mine.length);
    if (mine.length === 0) return;
    setPhase("pending");
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    try {
      const body = await postQueue(mine.map((item) => ({ id: item.id, kind: item.kind, payload: item.payload })));
      let failed = false;
      for (const result of body.results) {
        if (result.ok || result.error === "photo_offline") await removeQueue(result.id);
        else failed = true;
      }
      const left = visibleToCompany(await readQueue(), organizationId, userId);
      setCount(left.length);
      setPhase(failed || left.length > 0 ? "failed" : "synced");
    } catch {
      setPhase("failed");
    }
  }, [organizationId, userId]);

  useEffect(() => {
    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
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
