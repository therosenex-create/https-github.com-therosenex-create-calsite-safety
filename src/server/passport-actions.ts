"use server";

import { redirect } from "next/navigation";
import type { PassportKind } from "@/lib/services/passport";
import { issuePassport, revokePassport, savePassportItems } from "@/lib/services/passport";
import { getActor } from "@/lib/session";

function itemsFrom(formData: FormData) {
  return formData.getAll("item").flatMap((value) => {
    if (typeof value !== "string") return [];
    const split = value.indexOf(":");
    if (split <= 0) return [];
    const kind = value.slice(0, split);
    const recordId = value.slice(split + 1);
    if (kind !== "MEETING" && kind !== "INSPECTION" && kind !== "DOCUMENT") return [];
    if (!recordId) return [];
    return [{ kind: kind as PassportKind, recordId }];
  });
}

export async function issuePassportAction(projectId: string, formData: FormData) {
  const issued = await issuePassport(await getActor(), projectId, itemsFrom(formData));
  redirect(`/app/projects/${projectId}?passport=${encodeURIComponent(issued.token)}`);
}

export async function savePassportItemsAction(projectId: string, formData: FormData) {
  await savePassportItems(await getActor(), projectId, itemsFrom(formData));
  redirect(`/app/projects/${projectId}`);
}

export async function revokePassportAction(projectId: string) {
  await revokePassport(await getActor(), projectId);
  redirect(`/app/projects/${projectId}`);
}
