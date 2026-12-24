import { reminderJobAuthorized, runReminderJob } from "@/lib/services/reminder-job";

export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const gate = reminderJobAuthorized(request);
  if (!gate.ok) {
    return Response.json({ ok: false, error: gate.error }, { status: gate.status, headers: { "Cache-Control": "no-store" } });
  }
  const result = await runReminderJob();
  return Response.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  return handle(request);
}

export async function GET(request: Request) {
  return handle(request);
}
