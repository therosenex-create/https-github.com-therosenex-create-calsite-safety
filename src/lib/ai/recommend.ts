/**
 * Builds a recommendation from the words the person typed.
 * This file does not call a model, a network API, or a paid service.
 */
export const AI_RECOMMENDATION =
  "This is a recommendation that needs human review. It does not replace a qualified safety professional or a competent person, and it is not a company record until a person accepts it.";

export function recommendDraft(input: { title: string; notes: string }) {
  const title = input.title.trim();
  const notes = input.notes.trim();
  const body = [
    AI_RECOMMENDATION,
    "",
    title,
    notes,
    "",
    "Accepting this copies it into a company record. Rejecting it leaves official records unchanged.",
  ].join("\n");
  return { title, body, disclaimer: AI_RECOMMENDATION };
}
