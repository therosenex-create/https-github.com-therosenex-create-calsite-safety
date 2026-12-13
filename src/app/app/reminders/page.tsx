import { evaluateReminders } from "@/lib/services/reminders";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";

export default async function RemindersPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const reminders = await evaluateReminders(actor);
  return (
    <div>
      <h1 className="font-serif text-3xl text-navy">{t(locale, "reminders.title")}</h1>
      <p className="note mt-3">{t(locale, "reminders.intro")}</p>
      <ul className="mt-4 space-y-3">
        {reminders.length === 0 ? <li className="text-sm text-muted">{t(locale, "reminders.empty")}</li> : null}
        {reminders.map((reminder) => (
          <li key={reminder.id} className="card">
            <p className="font-semibold">{reminder.title}</p>
            <p className="mt-1 text-sm">{reminder.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
