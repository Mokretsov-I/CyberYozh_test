export const SNIPPET_LENGTH = 110;

/**
 * Builds a single-line snippet: collapses whitespace/newlines and truncates on a word
 * boundary, appending an ellipsis only when the text was actually shortened.
 */
export function toSnippet(text: string, maxLength: number = SNIPPET_LENGTH): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;

  const cut = normalized.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  // Fall back to a hard cut when the first word alone exceeds the limit.
  const truncated = lastSpace > 0 ? cut.slice(0, lastSpace) : cut;
  return `${truncated.replace(/[\s.,;:!?-]+$/, "")}…`;
}

/** Splits a post body into paragraphs (JSONPlaceholder uses `\n` as a line separator). */
export function toParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
