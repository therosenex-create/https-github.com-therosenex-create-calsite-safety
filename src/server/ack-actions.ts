"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActor, getLocale } from "@/lib/session";
import { acknowledgeOwnRecord } from "@/lib/services/acknowledgments";
import { isAppError } from "@/lib/errors";
import { errorText } from "@/lib/i18n";
import { logServerEvent } from "@/lib/log";

export type AckState = { error?: string };

export async function acknowledgeRecordAction(_prev: AckState, formData: FormData): Promise<AckState> {
  const locale = await getLocale();
  try {
    const actor = await getActor();
    await acknowledgeOwnRecord(actor, {
      kind: String(formData.get("kind") ?? ""),
      recordId: String(formData.get("recordId") ?? ""),
      language: locale,
      confirmed: String(formData.get("confirmed") ?? ""),
    });
  } catch (error) {
    logServerEvent("action_failed", { name: error instanceof Error ? error.name : "unknown" });
    if (isAppError(error)) return { error: errorText(locale, error.code) };
    return { error: errorText(locale, "generic") };
  }
  revalidatePath("/app");
  revalidatePath("/app/acknowledge");
  revalidatePath("/app/training");
  revalidatePath("/app/iipp");
  redirect("/app/acknowledge");
}
