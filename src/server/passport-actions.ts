"use server";

import { redirect } from "next/navigation";
import type { PassportKind } from "@/lib/services/passport";
import { issuePassport, issuedPassportMatches, revokePassport, savePassportItems } from "@/lib/services/passport";
import { getActor } from "@/lib/session";

function itemsFrom(formData: FormData, key: string) {
  return formData.getAll(key).flatMap((value) => {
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
  const issued = await issuePassport(await getActor(), projectId, itemsFrom(formData, "item"));
  redirect(`/app/projects/${projectId}?passport=${encodeURIComponent(issued.token)}`);
}

export async function savePassportItemsAction(projectId: string, formData: FormData) {
  const actor = await getActor();
  await savePassportItems(actor, projectId, itemsFrom(formData, "item"), itemsFrom(formData, "shown"));
  const token = formData.get("token");
  if (typeof token === "string" && token && await issuedPassportMatches(actor, projectId, token)) {
    redirect(`/app/projects/${projectId}?passport=${encodeURIComponent(token)}`);
  }
  redirect(`/app/projects/${projectId}`);
}

export async function revokePassportAction(projectId: string) {
  await revokePassport(await getActor(), projectId);
  redirect(`/app/projects/${projectId}`);
}
