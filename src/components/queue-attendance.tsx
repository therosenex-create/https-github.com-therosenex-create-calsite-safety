"use client";

import { useState } from "react";
import { postQueue, putQueue } from "@/lib/offline-queue";

export function QueueAttendance({
  meetingId,
  organizationId,
  userId,
  label,
  sentLabel,
  queuedLabel,
}: {
  meetingId: string;
  organizationId: string;
  userId: string;
  label: string;
  sentLabel: string;
  queuedLabel: string;
}) {
  const [message, setMessage] = useState("");

  async function save() {
    const item = {
      id: crypto.randomUUID(),
      organizationId,
      userId,
      kind: "attendance" as const,
      payload: { meetingId },
    };
    const online = typeof navigator === "undefined" || navigator.onLine;
    if (online) {
      try {
        const body = await postQueue([item]);
        if (body.results[0]?.ok) {
          setMessage(sentLabel);
          return;
        }
      } catch {
        // Fall through and keep it on the phone.
      }
    }
    await putQueue(item);
    setMessage(queuedLabel);
  }

  return (
    <div className="mt-3">
      <button className="btn-secondary min-h-12" type="button" onClick={() => void save()}>
        {label}
      </button>
      {message ? <p className="note mt-2" role="status">{message}</p> : null}
    </div>
  );
}
