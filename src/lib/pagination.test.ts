import { lastPageFor, MAX_PAGES, pageOffset, parsePageParam, POSTS_PER_PAGE } from "./pagination";

describe("parsePageParam", () => {
  it.each([
    ["1", 1],
    ["2", 2],
    ["9", 9],
    [String(MAX_PAGES), MAX_PAGES],
  ])("parses %s", (value, expected) => {
    expect(parsePageParam(value)).toBe(expected);
  });

  it.each([undefined, "", "0", "-1", "1.5", "abc", "01", " 2", "2 ", "1e9", "0x10"])(
    "falls back to 1 for %j",
    (value) => {
      expect(parsePageParam(value)).toBe(1);
    },
  );

  it("falls back to 1 for repeated params", () => {
    expect(parsePageParam(["2", "3"])).toBe(1);
  });

  it.each(["51", "1000", "1000000000", "9".repeat(400)])("caps %s at MAX_PAGES", (value) => {
    expect(parsePageParam(value)).toBe(MAX_PAGES);
  });
});

describe("lastPageFor", () => {
  it.each([
    [100, 9],
    [96, 8],
    [97, 9],
    [12, 1],
    [1, 1],
    [0, 1],
  ])("total %i → %i pages", (total, expected) => {
    expect(lastPageFor(total)).toBe(expected);
  });
});

describe("pageOffset", () => {
  it("converts a 1-based page into a _start offset", () => {
    expect(pageOffset(1)).toBe(0);
    expect(pageOffset(2)).toBe(POSTS_PER_PAGE);
    expect(pageOffset(9)).toBe(96);
  });
});
