# Slice 5 — State list and timezone validation

Staging only. Draft pull request #56. Not for production publish.

## What changed

- The jurisdiction pack selector now lists Not chosen, all 50 states, and the District of Columbia.
- Only California stays configured. Every other choice stays not configured. Those choices do not invent citations and do not copy California citations.
- Existing backfilled California companies keep their current citations and catalog behavior.
- Project create and edit use a select of US time zones. An empty value still saves as `America/Los_Angeles`.
- Save rejects a value that is not a real IANA time zone name. The error is shown in English and Spanish.
- No migration was required.

## Tests

- `npm run lint`, `npm run typecheck`, `npm test` (181 tests), and `npm run build` passed.
- Playwright: 34 of 35 cases passed on the full run. One desktop MFA enrollment timeout passed when re-run alone.

## Outstanding

- Only California has a verified regulatory pack.
- Company-level IIPP acknowledgment times still use the Pacific default.
- The reminder job still has no host scheduler. Production scheduling needs Owner approval.
