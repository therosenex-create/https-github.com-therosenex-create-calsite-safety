# Slice 4 — Configurable state regulatory packs

Staging only. Draft pull request #56. Not for production publish.

## What changed

California remains the first verified regulatory pack. Existing companies, projects, catalog rows, and IIPP citations keep California behavior.

- Jurisdictions and regulatory requirements now carry a pack identity. California is `CA` / `CONFIGURED`. The United States catalog jurisdiction is not a state pack.
- Existing contractor organizations, projects, and IIPP programs were backfilled to the California pack so current citations stay in place.
- A newly registered contractor starts with no pack. The default IIPP template keeps the element headings and does not cite 8 CCR §3203 until a configured pack is chosen.
- Choosing California on a template whose citations are still empty fills the California citations. Existing stored citations are not rewritten.
- Catalog search for a contractor uses the company pack. An unconfigured state returns no requirements and the page says the pack is not configured. California citations are not copied onto that state.
- Projects store a timezone. Arrival and acknowledgment times use the project timezone. Pacific (`America/Los_Angeles`) remains the default when a project has no timezone.
- Agency catalog browsing still shows the California catalog, because that catalog is the verified pack.

## Migration

`prisma/migrations/20261224100000_regulatory_packs`

Applied to the local `calsite` and `calsite_test` databases only. Not applied to production.

No new tenant table was added. Existing tenant tables keep their row-level security policies. The isolation pack still covers those tables.

## Sample acknowledgment description

The Spanish acknowledgment detail still shows the stored sample description `Keep walkways clear and report hazards to the foreman.` There is no existing translation path for that stored document text, so the stored content was left unchanged.

## Tests

- `npm run lint`, `npm run typecheck`, `npm test` (179 tests), and `npm run build` passed.
- Playwright: the full suite had intermittent MFA enrollment timeouts on two phone runs. The same cases passed when re-run alone. Existing California catalog and IIPP behavior stayed in place for backfilled companies.
- `prisma migrate diff` reported no schema drift after the migration.

## Outstanding

- Only California has a verified pack. Other states can be selected and are shown as not configured.
- Company-level IIPP acknowledgment times use the Pacific default, because those records are not tied to one project.
- The reminder job still has no host scheduler. Production scheduling needs Owner approval.
- Production migration, Netlify settings, domains, authentication, and billing were not changed.
