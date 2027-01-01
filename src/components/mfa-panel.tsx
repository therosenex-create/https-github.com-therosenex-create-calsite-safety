"use client";

import { useActionState } from "react";
import { ActionForm, type ActionState } from "@/components/action-form";
import { TextField } from "@/components/fields";

export function MfaPanel({
  enabled,
  secret,
  url,
  secretLabel,
  codeLabel,
  confirmLabel,
  disableLabel,
  onLabel,
  confirmAction,
  disableAction,
}: {
  enabled: boolean;
  secret?: string;
  url?: string;
  secretLabel: string;
  codeLabel: string;
  confirmLabel: string;
  disableLabel: string;
  onLabel: string;
  confirmAction: (state: ActionState, formData: FormData) => Promise<ActionState>;
  disableAction: (state: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(confirmAction, {});

  // Recovery codes are returned once. Keep them on screen even after the
  // server page re-renders into the enabled state and would otherwise unmount the form.
  if (state.notice) {
    return (
      <div className="card mt-6">
        <p className="note" role="status">
          {state.notice}
        </p>
      </div>
    );
  }

  if (enabled || !secret) {
    return (
      <div className="card mt-6">
        <p>{onLabel}</p>
        <div className="mt-4">
          <ActionForm action={disableAction} submitLabel={disableLabel} variant="secondary">
            <TextField label={codeLabel} name="code" autoComplete="one-time-code" required />
          </ActionForm>
        </div>
      </div>
    );
  }

  return (
    <div className="card mt-6">
      <p className="text-sm text-muted">{secretLabel}</p>
      <p className="mt-1 break-all font-mono text-sm">{secret}</p>
      {url ? <p className="mt-3 break-all text-xs text-muted">{url}</p> : null}
      <form action={formAction} className="mt-4 space-y-4">
        <TextField label={codeLabel} name="code" autoComplete="one-time-code" required />
        {state.error ? (
          <p className="alert" role="alert">
            {state.error}
          </p>
        ) : null}
        <button className="btn" type="submit" disabled={pending}>
          {confirmLabel}
        </button>
      </form>
    </div>
  );
}
