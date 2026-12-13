import { isAppError } from "@/lib/errors";
import { exportAuditCsv } from "@/lib/services/regulatory";
import { getActorOrNull } from "@/lib/session";

export async function GET() {
  const actor = await getActorOrNull();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  try {
    const body = await exportAuditCsv(actor);
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=\"audit.csv\"",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (isAppError(error)) return new Response("Not found", { status: 404 });
    return new Response("Error", { status: 500 });
  }
}
