import { capitalize, toParagraphs, toSnippet } from "./text";

describe("toSnippet", () => {
  it("returns short text unchanged (normalized)", () => {
    expect(toSnippet("  hello\n  world ")).toBe("hello world");
  });

  it("truncates on a word boundary and appends an ellipsis", () => {
    const snippet = toSnippet("alpha beta gamma delta", 12);
    expect(snippet).toBe("alpha beta…");
  });

  it("does not leave trailing punctuation before the ellipsis", () => {
    expect(toSnippet("alpha, beta gamma", 7)).toBe("alpha…");
  });

  it("hard-cuts when the first word exceeds the limit", () => {
    expect(toSnippet("supercalifragilistic", 5)).toBe("super…");
  });

  it("keeps the snippet within maxLength + ellipsis", () => {
    const long = "lorem ipsum ".repeat(50);
    expect(toSnippet(long).length).toBeLessThanOrEqual(111);
  });

  it("does not add an ellipsis at exactly maxLength", () => {
    expect(toSnippet("abcde", 5)).toBe("abcde");
  });
});

describe("toParagraphs", () => {
  it("splits on newlines and drops empty lines", () => {
    expect(toParagraphs("a\n\n b \nc\n")).toEqual(["a", "b", "c"]);
  });
});

describe("capitalize", () => {
  it("uppercases the first character", () => {
    expect(capitalize("hello")).toBe("Hello");
    expect(capitalize("")).toBe("");
  });
});
