# Slice 9 — Spanish for built-in stored text

Staging only. Draft pull request #56. Not for production publish.

## What changed

- Spanish screens translate known built-in stored text at display time.
- The sample acknowledgment sentence `Keep walkways clear and report hazards to the foreman.` shows in Spanish when the interface language is Spanish.
- Missed check-out reminder title and body show in Spanish. Other system-generated reminder titles and bodies on that page use the same display path.
- Customer-entered text and unknown text stay as stored.
- Stored English source text is not rewritten.
- English screens are unchanged.
- No migration was required.

## Outstanding

- Text that is not a known built-in string stays in the language it was stored.
- Reminder email still uses the stored English text.
- The reminder job still has no host scheduler.
- Production publish still needs Owner approval.
