# FieldBrim 30-day website work (staging)

This branch is for a Netlify deploy preview only. Do not merge to `main` and do not put `[publish]` in a commit message. Production stays on the current live build until the Owner approves a preview.

## What this phase implements

- Technical SEO: canonical tags, unique titles and descriptions, Open Graph images, JSON-LD, branded 404, `security.txt`
- Demo request and business inquiry forms (Netlify Forms, same origin)
- Homepage redesign and six verified feature pages
- Spanish marketing URLs under `/es` with hreflang, while the cookie language switch remains
- Cookieless analytics prepared and left off unless `CLOUDFLARE_WEB_ANALYTICS_TOKEN` is set

## Owner actions that this branch does not take

- Search Console Domain property and sitemap submission need a DNS TXT record. DNS was not changed.
- Bing Webmaster Tools was not connected.
- Cloudflare Web Analytics was not turned on in the Cloudflare dashboard.
- Netlify form email notifications to `info@fieldbrim.com` must be confirmed in the Netlify Forms UI after form detection is enabled. No paid form add-on was enabled.
- Production database, authentication, domains, and customer records were not changed.

## Analytics

Cloudflare Web Analytics is cookieless and free. The beacon is not rendered unless `CLOUDFLARE_WEB_ANALYTICS_TOKEN` is set on that deploy. When the token is set, the page CSP adds `https://static.cloudflareinsights.com` and `https://cloudflareinsights.com`. Leave the token unset on production until the Owner approves analytics and a privacy-policy line.

## Forms

Forms post to `/__forms.html` on the same origin. Submissions are intended for `info@fieldbrim.com`. The `calsite-safety` project currently reports Netlify Forms as not enabled, and this branch does not change that site-level setting. After the Owner approves a settings change:

1. Enable form detection on the `calsite-safety` site.
2. Redeploy so Netlify can detect the forms in `public/__forms.html`.
3. Add a submission notification to `info@fieldbrim.com` and confirm that address if Netlify asks.
4. Send a test demo request from the preview and confirm the message arrived.

Reply target: one business day.

## Spanish URLs

Days 1–30 add `/es`, `/es/features`, `/es/pricing`, and the other public marketing paths, plus hreflang. The EN/ES cookie switch still works. Days 31–60 still need a native-speaker review and Spanish URLs for any later Help Center and Knowledge Center articles.

## Features not advertised

Offline capture, QR crew sign-in as a marketed product, certification alerts, Procore integration, and SOC 2 are not advertised. Feature pages describe only records the current app stores.
