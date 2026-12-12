"use client";

import { useEffect, useState } from "react";
import { postQueue, readQueue, removeQueue, visibleToCompany } from "@/lib/offline-queue";

export function FieldOutbox({
  organizationId,
  userId,
  pendingLabel,
}: {
  organizationId: string;
  userId: string;
  pendingLabel: string;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let stopped = false;
    async function flush() {
      const mine = visibleToCompany(await readQueue(), organizationId, userId);
      if (!stopped) setCount(mine.length);
      if (mine.length === 0 || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
      try {
        const body = await postQueue(mine.map((item) => ({ id: item.id, kind: item.kind, payload: item.payload })));
        for (const result of body.results) {
          if (result.ok || result.error === "photo_offline") await removeQueue(result.id);
        }
      } catch {
        return;
      }
      const left = visibleToCompany(await readQueue(), organizationId, userId);
      if (!stopped) setCount(left.length);
    }
    void flush();
    window.addEventListener("online", flush);
    return () => {
      stopped = true;
      window.removeEventListener("online", flush);
    };
  }, [organizationId, userId]);

  if (count === 0) return null;
  return (
    <p className="note mb-4" role="status">
      {pendingLabel} · {count}
    </p>
  );
}
