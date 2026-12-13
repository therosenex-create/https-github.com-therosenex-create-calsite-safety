import { isAppError } from "@/lib/errors";
import { exportPacketPdf } from "@/lib/services/packets";
import { getActorOrNull } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorOrNull();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  const { id } = await context.params;
  try {
    const file = await exportPacketPdf(actor, id);
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${file.fileName.replaceAll('"', "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) return new Response("Not found", { status: 404 });
    if (isAppError(error) && error.code === "file_too_large") return new Response("Too large", { status: 413 });
    return new Response("Error", { status: 500 });
  }
}
