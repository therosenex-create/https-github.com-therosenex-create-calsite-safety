import { notFound, redirect } from "next/navigation";
import { isAppError } from "@/lib/errors";
import { getActor } from "@/lib/session";
import { getProject } from "@/lib/services/work";

/** Signed-in project entrance. Anyone else is sent to sign-in before a project is read. */
export default async function ProjectGate({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const actor = await getActor();
  const project = await getProject(actor, projectId).catch((error) => {
    if (isAppError(error) && error.code === "not_found") notFound();
    throw error;
  });
  redirect(`/app/projects/${project.id}`);
}
