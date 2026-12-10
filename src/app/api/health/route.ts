import { prisma } from "@/lib/db";
import { buildInfo } from "@/lib/version";

export const dynamic = "force-dynamic";

export async function GET() {
  let db: "up" | "down" = "down";
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = "up";
  } catch {
    db = "down";
  }
  const info = buildInfo();
  return Response.json(
    { ok: db === "up", db, version: info.version, commit: info.commit, builtAt: info.builtAt },
    { status: db === "up" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
