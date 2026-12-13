"use client";

import { useRef, useState, type FormEvent } from "react";
import { PAYLOAD_LIMIT, postQueue, remember, shouldKeepDraft } from "@/lib/offline-queue";

export function OfflineIncident({
  organizationId,
  userId,
  saveLabel,
  sentLabel,
  queuedLabel,
  failedLabel,
  descriptionLabel,
  whenLabel,
}: {
  organizationId: string;
  userId: string;
  saveLabel: string;
  sentLabel: string;
  queuedLabel: string;
  failedLabel: string;
  descriptionLabel: string;
  whenLabel: string;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const form = event.currentTarget;
    try {
      const formData = new FormData(form);
      const item = {
        id: crypto.randomUUID(),
        organizationId,
        userId,
        kind: "incident" as const,
        savedAt: Date.now(),
        payload: {
          projectId: "",
          type: "NEAR_MISS",
          severity: "LOW",
          occurredAt: String(formData.get("occurredAt") ?? ""),
          location: "",
          description: String(formData.get("description") ?? ""),
          immediateActions: "",
          peopleInvolved: "",
          status: "OPEN",
        },
      };
      const online = typeof navigator === "undefined" || navigator.onLine;
      if (online) {
        try {
          const body = await postQueue([item]);
          const result = body.results[0];
          if (result?.ok) {
            setMessage(sentLabel);
            form.reset();
            return;
          }
          if (!shouldKeepDraft(result?.error)) {
            setMessage(failedLabel);
            return;
          }
        } catch {
          // Keep the draft on the phone.
        }
      }
      if (JSON.stringify(item.payload).length > PAYLOAD_LIMIT) {
        setMessage(failedLabel);
        return;
      }
      await remember(item);
      setMessage(queuedLabel);
      form.reset();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-4">
      <label className="block">
        <span className="label">{whenLabel}</span>
        <input className="input w-full min-h-12" name="occurredAt" type="datetime-local" required />
      </label>
      <label className="block">
        <span className="label">{descriptionLabel}</span>
        <textarea className="input min-h-24 w-full" name="description" required minLength={2} />
      </label>
      {message ? <p className="note" role="status">{message}</p> : null}
      <button className="btn w-full min-h-14" type="submit" disabled={busy}>
        {saveLabel}
      </button>
    </form>
  );
}
