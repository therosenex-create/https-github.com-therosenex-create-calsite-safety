"use client";

import { useRef, useState } from "react";
import { postQueue, remember, shouldKeepDraft } from "@/lib/offline-queue";

export function QueueAttendance({
  meetingId,
  organizationId,
  userId,
  label,
  sentLabel,
  queuedLabel,
  failedLabel,
}: {
  meetingId: string;
  organizationId: string;
  userId: string;
  label: string;
  sentLabel: string;
  queuedLabel: string;
  failedLabel: string;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
    const item = {
      id: crypto.randomUUID(),
      organizationId,
      userId,
      kind: "attendance" as const,
      savedAt: Date.now(),
      payload: { meetingId },
    };
    const online = typeof navigator === "undefined" || navigator.onLine;
    if (online) {
      try {
        const body = await postQueue([item]);
        const result = body.results[0];
        if (result?.ok) {
          setMessage(sentLabel);
          return;
        }
        if (!shouldKeepDraft(result?.error)) {
          setMessage(failedLabel);
          return;
        }
      } catch {
        // Fall through and keep it on the phone.
      }
    }
    await remember(item);
    setMessage(queuedLabel);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button className="btn-secondary min-h-12" type="button" disabled={busy} onClick={() => void save()}>
        {label}
      </button>
      {message ? <p className="note mt-2" role="status">{message}</p> : null}
    </div>
  );
}
