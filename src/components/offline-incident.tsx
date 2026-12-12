"use client";

import { useState } from "react";
import { postQueue, putQueue } from "@/lib/offline-queue";

export function OfflineIncident({
  organizationId,
  userId,
  saveLabel,
  sentLabel,
  queuedLabel,
  descriptionLabel,
  whenLabel,
}: {
  organizationId: string;
  userId: string;
  saveLabel: string;
  sentLabel: string;
  queuedLabel: string;
  descriptionLabel: string;
  whenLabel: string;
}) {
  const [message, setMessage] = useState("");

  async function onSubmit(formData: FormData) {
    const item = {
      id: crypto.randomUUID(),
      organizationId,
      userId,
      kind: "incident" as const,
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
        if (body.results[0]?.ok) {
          setMessage(sentLabel);
          return;
        }
      } catch {
        // Keep the draft on the phone.
      }
    }
    await putQueue(item);
    setMessage(queuedLabel);
  }

  return (
    <form action={onSubmit} className="mt-4 space-y-4">
      <label className="block">
        <span className="label">{whenLabel}</span>
        <input className="input w-full min-h-12" name="occurredAt" type="datetime-local" required />
      </label>
      <label className="block">
        <span className="label">{descriptionLabel}</span>
        <textarea className="input min-h-24 w-full" name="description" required minLength={2} />
      </label>
      {message ? <p className="note" role="status">{message}</p> : null}
      <button className="btn w-full min-h-14" type="submit">
        {saveLabel}
      </button>
    </form>
  );
}
