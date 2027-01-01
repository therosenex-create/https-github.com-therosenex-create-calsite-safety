import { reminderScheduleTarget } from "../../src/lib/reminder-schedule";

const handler = async () => {
  const target = reminderScheduleTarget(process.env.REMINDER_JOB_SECRET, process.env.URL || process.env.APP_URL);
  if (target.skip) {
    console.log(JSON.stringify({ event: "reminder_job_skipped", reason: target.reason }));
    return;
  }
  try {
    const response = await fetch(target.url, {
      method: "POST",
      headers: { authorization: `Bearer ${target.secret}` },
    });
    const event = response.ok ? "reminder_job_called" : "reminder_job_failed";
    console.log(JSON.stringify({ event, status: response.status }));
  } catch (error) {
    console.log(JSON.stringify({ event: "reminder_job_failed", message: error instanceof Error ? error.message : "unknown" }));
  }
};

export default handler;

export const config = {
  schedule: "0 14 * * *",
  background: true,
};
