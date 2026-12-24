# Slice 7 — Offline sync status and inspection photos

Staging only. Draft pull request #56. Not for production publish.

## What changed

- The field queue status on signed-in pages now says waiting to sync, syncing, synced, or failed, in English and Spanish. A failed sync still offers retry.
- Authenticated `/app` pages are still not cached. The service worker was not changed.
- Check-in and check-out are not queued offline. A later apply would need a conflict model for one open punch, punch order, and the recorded time. The check-in page says check-in needs a connection.
- Inspection photos offer a camera choice and a library choice through the existing file input. `Permissions-Policy` still sets `camera=()`. `getUserMedia` was not added.
- Photos are not queued. The photo control says photos need a connection. Photos stay in the existing company document store.
- Attendance export filters the project's local date range in the database and keeps the 5,000 row safety cap. CSV escaping and company isolation stay in place.
- Missed check-out reminder title and body stay stored in English. Reminders do not have a translation path, so Spanish still shows the stored English text.
- No migration was required.

## Offline check-in decision

Check-in was not added to the offline queue. The server records the punch time when the request arrives, allows only one open check-in, and a check-out depends on that open row. Applying a delayed punch later could record the wrong time or collide with a punch made after the phone reconnected. That needs a conflict model this slice does not add.

## Outstanding

- Check-in still needs a connection.
- Photos still need a connection.
- Reminder text is stored in the language written at evaluation time. There is no reminder translation path.
- The reminder job still has no host scheduler.
