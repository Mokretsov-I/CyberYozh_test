import { parsePostId } from "./post-id";
import { routes } from "./routes";

describe("routes", () => {
  it("builds public post URLs", () => {
    expect(routes.post(7)).toBe("/post-7");
    expect(routes.postComments(7)).toBe("/post-7-comments");
  });

  it("builds home URLs with a page param only when needed", () => {
    expect(routes.home()).toBe("/");
    expect(routes.home(1)).toBe("/");
    expect(routes.home(3)).toBe("/?page=3");
  });
});

describe("parsePostId", () => {
  it.each([
    ["1", 1],
    ["42", 42],
    ["999999999", 999_999_999],
  ])("accepts %s", (value, expected) => {
    expect(parsePostId(value)).toBe(expected);
  });

  it.each(["0", "01", "-1", "1.5", "abc", "", " 1", "1234567890", undefined, 1, null, ["1"]])(
    "rejects %j",
    (value) => {
      expect(parsePostId(value)).toBeNull();
    },
  );
});
