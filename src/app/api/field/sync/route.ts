import { getActorOrNull } from "@/lib/session";
import { syncFieldBatch } from "@/lib/services/field-sync";
import { isAppError } from "@/lib/errors";

export async function POST(request: Request) {
  const actor = await getActorOrNull();
  if (!actor) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const body = await request.json();
    const results = await syncFieldBatch(actor, body);
    return Response.json({ results });
  } catch (error) {
    const code = isAppError(error) ? error.code : "generic";
    return Response.json({ error: code }, { status: 400 });
  }
}
