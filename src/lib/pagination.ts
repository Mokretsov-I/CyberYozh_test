export const POSTS_PER_PAGE = 12;

/**
 * Hard upper bound for `?page=N`, enforced before any I/O so a single request
 * can never fan out into an unbounded number of upstream calls (ADR-0005).
 */
export const MAX_PAGES = 50;

const CANONICAL_POSITIVE_INT = /^[1-9]\d*$/;

/**
 * Parses the `page` search param. Accepts only a single canonical positive integer;
 * anything else falls back to 1. Large values are clamped to {@link MAX_PAGES}.
 */
export function parsePageParam(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !CANONICAL_POSITIVE_INT.test(value)) return 1;
  // Compare lengths first to avoid precision loss on absurdly long numbers.
  if (value.length > String(MAX_PAGES).length) return MAX_PAGES;
  return Math.min(Number(value), MAX_PAGES);
}

export function lastPageFor(total: number, perPage: number = POSTS_PER_PAGE): number {
  return Math.max(1, Math.ceil(total / perPage));
}

export function pageOffset(page: number, perPage: number = POSTS_PER_PAGE): number {
  return (page - 1) * perPage;
}
