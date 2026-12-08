/**
 * Pure helpers for the virtualized post grid (ADR-0010). Kept free of React/DOM
 * so they can be unit-tested without a layout engine.
 */

/** Must match the grid's Tailwind v4 breakpoints (`sm:grid-cols-2 lg:grid-cols-3`). */
export const GRID_MEDIA = {
  sm: "(min-width: 40rem)",
  lg: "(min-width: 64rem)",
} as const;

export type GridColumns = 1 | 2 | 3;

export function resolveColumns(matches: { sm: boolean; lg: boolean }): GridColumns {
  if (matches.lg) return 3;
  if (matches.sm) return 2;
  return 1;
}

export function rowOf(index: number, columns: number): number {
  return Math.floor(index / columns);
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    rows.push(items.slice(start, start + size));
  }
  return rows;
}

/**
 * Merges the virtualizer's visible indexes with rows that must stay rendered
 * (first/last row, focused row ±1). Returns sorted, unique, in-range indexes so
 * DOM order always equals visual order.
 */
export function withPinnedRows(
  visible: readonly number[],
  pinned: readonly number[],
  count: number,
): number[] {
  const all = new Set<number>();
  for (const index of [...visible, ...pinned]) {
    if (Number.isInteger(index) && index >= 0 && index < count) all.add(index);
  }
  return [...all].sort((a, b) => a - b);
}
