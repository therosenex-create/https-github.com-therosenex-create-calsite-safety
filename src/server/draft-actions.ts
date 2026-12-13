"use server";

import { redirect } from "next/navigation";
import { acceptDraft, createDraft, rejectDraft } from "@/lib/services/drafts";
import { getActor } from "@/lib/session";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createDraftAction(formData: FormData) {
  await createDraft(await getActor(), {
    kind: text(formData, "kind"),
    title: text(formData, "title"),
    notes: text(formData, "notes"),
    projectId: text(formData, "projectId"),
    location: text(formData, "location"),
    findingId: text(formData, "findingId"),
  });
  redirect("/app/drafts");
}

export async function acceptDraftAction(formData: FormData) {
  await acceptDraft(await getActor(), text(formData, "id"));
  redirect("/app/drafts");
}

export async function rejectDraftAction(formData: FormData) {
  await rejectDraft(await getActor(), text(formData, "id"));
  redirect("/app/drafts");
}
