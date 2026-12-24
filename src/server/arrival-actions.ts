"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActor, getLocale } from "@/lib/session";
import { checkInToProject, checkOutOfProject } from "@/lib/services/arrivals";
import { isAppError } from "@/lib/errors";
import { errorText } from "@/lib/i18n";
import { logServerEvent } from "@/lib/log";

export type ArrivalState = { error?: string };

function geoFrom(formData: FormData) {
  return {
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
    locationAccuracyM: formData.get("locationAccuracyM"),
  };
}

export async function checkInAction(_prev: ArrivalState, formData: FormData): Promise<ArrivalState> {
  const locale = await getLocale();
  try {
    const actor = await getActor();
    await checkInToProject(actor, {
      projectId: String(formData.get("projectId") ?? ""),
      ...geoFrom(formData),
    });
  } catch (error) {
    logServerEvent("action_failed", { name: error instanceof Error ? error.name : "unknown" });
    if (isAppError(error)) return { error: errorText(locale, error.code) };
    return { error: errorText(locale, "generic") };
  }
  revalidatePath("/app");
  revalidatePath("/app/check-in");
  redirect("/app/check-in");
}

export async function checkOutAction(_prev: ArrivalState, formData: FormData): Promise<ArrivalState> {
  const locale = await getLocale();
  try {
    const actor = await getActor();
    await checkOutOfProject(actor, geoFrom(formData));
  } catch (error) {
    logServerEvent("action_failed", { name: error instanceof Error ? error.name : "unknown" });
    if (isAppError(error)) return { error: errorText(locale, error.code) };
    return { error: errorText(locale, "generic") };
  }
  revalidatePath("/app");
  revalidatePath("/app/check-in");
  redirect("/app/check-in");
}
