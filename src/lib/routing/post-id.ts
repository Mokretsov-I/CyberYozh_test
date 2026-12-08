/**
 * Canonical post id: positive integer without leading zeros, at most 9 digits
 * (fits safely into a JS number and into upstream ids). Shared by the rewrite
 * rules and runtime param parsing so both layers accept exactly the same ids.
 */
export const POST_ID_PATTERN = "[1-9]\\d{0,8}";

const POST_ID_REGEX = new RegExp(`^${POST_ID_PATTERN}$`);

/** Returns the numeric id, or `null` if the value is not a canonical post id. */
export function parsePostId(value: unknown): number | null {
  if (typeof value !== "string" || !POST_ID_REGEX.test(value)) return null;
  return Number(value);
}
