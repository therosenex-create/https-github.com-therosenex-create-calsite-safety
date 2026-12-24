import { redirect } from "next/navigation";
import { evaluateReminders, evaluateWeekly } from "@/lib/services/reminders";
import { can } from "@/lib/authz";
import { t } from "@/lib/i18n";
import { rethrowPageError } from "@/lib/page-errors";
import { getActor, getLocale } from "@/lib/session";
import { displayStoredText } from "@/lib/stored-text";

export default async function RemindersPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (!can(actor, "write_operations")) redirect("/app");
  const [reminders, weekly] = await Promise.all([evaluateReminders(actor), evaluateWeekly(actor)]).catch(rethrowPageError);
  return (
    <div>
      <h1 className="font-serif text-3xl text-navy">{t(locale, "reminders.title")}</h1>
      <p className="note mt-3">{t(locale, "reminders.intro")}</p>
      <section className="card mt-4">
        <h2 className="font-serif text-2xl">{t(locale, "weekly.title")}</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm">{displayStoredText(locale, weekly.body)}</p>
      </section>
      <ul className="mt-4 space-y-3">
        {reminders.length === 0 ? <li className="text-sm text-muted">{t(locale, "reminders.empty")}</li> : null}
        {reminders.map((reminder) => (
          <li key={reminder.id} className="card">
            <p className="font-semibold">{displayStoredText(locale, reminder.title)}</p>
            <p className="mt-1 text-sm">{displayStoredText(locale, reminder.body)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
