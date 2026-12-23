# Privacy details draft

Draft for the Owner. The public policy at `/privacy` is unchanged. Do not treat this file as the policy, and do not send it to Apple, Google, or a customer.

The product named on the public policy is **FieldBrim**. The public policy URL is `https://fieldbrim.com/privacy`. Until DNS cutover, the live host is still `https://calsite-safety.netlify.app/privacy`.

Contact on the public page: info@fieldbrim.com. The page loads without a sign-in. Account deletion is in Settings after sign-in, and on `/privacy#deletion` for someone who cannot sign in.

## Already stated on `/privacy`

- Account name, email, company name, and a bcrypt password hash.
- Jobsite address, employee name, phone, email, trade, and job title.
- Training, meetings, inspections, uploaded files, and incident reports. Injury or illness notes are called out as health information the company typed.
- A GPS point only when someone taps to record it. No background tracking.
- Crew Sign: a drawn signature, a PIN hash, a consent version, time, IP, a short user-agent, and a device cookie. Signature rows are append-only.
- Stripe customer and subscription ids. The card number is not stored.
- Sign-in attempts, a session cookie, a locale cookie, and a workspace cookie. No advertising cookies.
- The service worker caches static files and an offline notice. It does not cache records, incident notes, or passwords.
- Netlify hosts the site. Neon hosts Postgres. Stripe bills. Resend is used only when email is configured. The optional bid assistant can send pasted bid text to Anthropic. That assistant is behind `LEGACY_NON_SAFETY_FEATURES`, which stays off.
- Company safety records stay when a sign-in is deleted. The policy names 8 CCR retention examples and says a lawyer should confirm the period. It does not claim one number of years covers every row.
- Personal information is not sold.

## Facts on main that the public page does not yet name

These are true in the code that this publish would take live. Add them to `/privacy` only after the Owner accepts the wording.

- Admin authenticator. An admin who enrolls stores a TOTP secret and hashes of one-time recovery codes. Workers are not asked. Production had 0 authenticator rows on 13 Dec 2026.
- Inspection photos. A JPEG, PNG, or WEBP is stored as a company file, up to 8 MB, linked to that inspection. Files are database rows, not a separate object store.
- Project passport. The company can issue a link. The database stores a hash of the token. The public page shows titles, dates, and counts the company selected. It does not show file bytes or incident narratives.
- Recommendations. The draft is stored until a person accepts or rejects it. The words are not sent to an outside model. Accepting copies them into a company record. Rejecting writes no official record.
- Reminders and the weekly summary. Dates and counts for the same company. The weekly text is counts only and is not a compliance determination.
- Share grants. An organization sees a category only while the contractor's grant for that category is active. Summary counts are the default. Incident narratives require a separate grant.
- Offline queue. One person's checklist answers, incident draft, and attendance can wait on that phone. The queue does not keep another person's record.

## Do not claim

- Do not say injury and illness text is not collected.
- Do not say the product files with an agency or proves compliance.
- Do not say email, SMS, or a paid model is in use unless that provider is actually configured. SMS is not in the product. Recommendations do not call a model.
