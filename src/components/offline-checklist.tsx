"use client";

import { useRef, useState, type FormEvent } from "react";
import { PAYLOAD_LIMIT, postQueue, remember, shouldKeepDraft } from "@/lib/offline-queue";

type Prompt = { key: string; label: string; result: string; note: string };
type Option = { value: string; label: string };

export function OfflineChecklist({
  inspectionId,
  organizationId,
  userId,
  prompts,
  options,
  saveLabel,
  sentLabel,
  queuedLabel,
  failedLabel,
  noteLabel,
}: {
  inspectionId: string;
  organizationId: string;
  userId: string;
  prompts: Prompt[];
  options: Option[];
  saveLabel: string;
  sentLabel: string;
  queuedLabel: string;
  failedLabel: string;
  noteLabel: string;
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
      const answers = prompts.map((prompt) => ({
        key: prompt.key,
        result: String(formData.get(`result_${prompt.key}`) ?? "UNANSWERED"),
        note: String(formData.get(`note_${prompt.key}`) ?? ""),
      }));
      const item = {
        id: crypto.randomUUID(),
        organizationId,
        userId,
        kind: "checklist" as const,
        savedAt: Date.now(),
        payload: { inspectionId, answers },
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
          // The network dropped. Keep the answers on this phone.
        }
      }
      if (JSON.stringify(item.payload).length > PAYLOAD_LIMIT) {
        setMessage(failedLabel);
        return;
      }
      await remember(item);
      setMessage(queuedLabel);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="w-full space-y-4">
      {prompts.map((prompt) => (
        <fieldset key={prompt.key} className="w-full rounded-md border border-line p-3">
          <legend className="px-1 text-sm font-semibold">{prompt.label}</legend>
          <select className="input mt-2 w-full min-h-12 text-base" name={`result_${prompt.key}`} defaultValue={prompt.result}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <input className="input mt-2 w-full min-h-12 text-base" name={`note_${prompt.key}`} aria-label={noteLabel} defaultValue={prompt.note} />
        </fieldset>
      ))}
      {message ? <p className="note" role="status">{message}</p> : null}
      <button className="btn w-full min-h-14 text-base" type="submit" disabled={busy}>
        {saveLabel}
      </button>
    </form>
  );
}
