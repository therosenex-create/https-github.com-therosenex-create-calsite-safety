import { isAppError } from "@/lib/errors";
import { exportArrivalCsv } from "@/lib/services/arrivals";
import { getActorOrNull } from "@/lib/session";

export async function GET(request: Request) {
  const actor = await getActorOrNull();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  const url = new URL(request.url);
  try {
    const body = await exportArrivalCsv(actor, {
      projectId: url.searchParams.get("projectId") ?? "",
      from: url.searchParams.get("from") ?? "",
      to: url.searchParams.get("to") ?? "",
    });
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=\"arrivals.csv\"",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (isAppError(error) && error.code === "forbidden") return new Response("Forbidden", { status: 403 });
    if (isAppError(error)) return new Response("Not found", { status: 404 });
    return new Response("Error", { status: 500 });
  }
}
