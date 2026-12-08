import { chunk, resolveColumns, rowOf, withPinnedRows } from "./virtual-grid";

describe("resolveColumns", () => {
  it.each([
    [{ sm: false, lg: false }, 1],
    [{ sm: true, lg: false }, 2],
    [{ sm: true, lg: true }, 3],
  ] as const)("%j → %i columns", (matches, expected) => {
    expect(resolveColumns(matches)).toBe(expected);
  });
});

describe("rowOf", () => {
  it("maps an item index to its row", () => {
    expect(rowOf(0, 3)).toBe(0);
    expect(rowOf(2, 3)).toBe(0);
    expect(rowOf(3, 3)).toBe(1);
    expect(rowOf(99, 3)).toBe(33);
    expect(rowOf(99, 1)).toBe(99);
  });
});

describe("chunk", () => {
  it("splits items into rows, the last row may be partial", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });

  it("keeps earlier rows stable when a page of 12 is appended (12 divides by 1, 2 and 3)", () => {
    const first = Array.from({ length: 12 }, (_, i) => i);
    const more = Array.from({ length: 24 }, (_, i) => i);
    for (const columns of [1, 2, 3]) {
      expect(chunk(more, columns).slice(0, 12 / columns)).toEqual(chunk(first, columns));
    }
  });
});

describe("withPinnedRows", () => {
  it("adds pinned rows to the visible range, sorted and unique", () => {
    expect(withPinnedRows([4, 5, 6], [0, 33, 5, 6], 34)).toEqual([0, 4, 5, 6, 33]);
  });

  it("drops out-of-range and non-integer indexes (e.g. focused row - 1 at the top)", () => {
    expect(withPinnedRows([0, 1], [-1, 0, 1, 34, Number.NaN], 34)).toEqual([0, 1]);
  });

  it("returns an empty range for an empty list", () => {
    expect(withPinnedRows([], [0, -1], 0)).toEqual([]);
  });
});
