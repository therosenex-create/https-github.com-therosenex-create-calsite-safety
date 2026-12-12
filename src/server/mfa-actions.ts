"use server";

import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { isAppError } from "@/lib/errors";
import { errorText, t } from "@/lib/i18n";
import { logServerEvent } from "@/lib/log";
import { getActor, getLocale } from "@/lib/session";
import { confirmTotp, disableTotp } from "@/lib/services/mfa";

async function fail(error: unknown): Promise<ActionState> {
  unstable_rethrow(error);
  const locale = await getLocale();
  if (isAppError(error)) return { error: errorText(locale, error.code, error.field) };
  logServerEvent("action_failed", { name: error instanceof Error ? error.name : "unknown" });
  return { error: errorText(locale, "generic") };
}

export async function confirmTotpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const codes = await confirmTotp(await getActor(), String(formData.get("code") ?? ""));
    const locale = await getLocale();
    return { notice: `${t(locale, "mfa.codes")} ${codes.join(" ")}` };
  } catch (error) {
    return fail(error);
  }
}

export async function disableTotpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await disableTotp(await getActor(), String(formData.get("code") ?? ""));
  } catch (error) {
    return fail(error);
  }
  return {};
}
