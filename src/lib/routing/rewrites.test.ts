// Next's own bundled matcher — the same one the router uses for custom routes.
// @ts-expect-error -- internal module without type declarations
import { compile, match } from "next/dist/compiled/path-to-regexp";

import { postRedirects, postRewrites } from "./rewrites";
import { routes } from "./routes";

type Rule = { source: string; destination: string };

/** Mirrors Next's matching options for custom routes (build-custom-route.js). */
const MATCH_OPTIONS = { strict: true, sensitive: false, delimiter: "/" };

/** Resolves a path through rules the way Next does: first matching rule wins. */
function resolve(rules: Rule[], path: string): string | null {
  for (const rule of rules) {
    const result = match(rule.source, MATCH_OPTIONS)(path) as false | { params: object };
    if (result) return compile(rule.destination)(result.params) as string;
  }
  return null;
}

describe("post rewrites (public URL → file-system route)", () => {
  it.each([
    ["/post-1", "/posts/1"],
    ["/post-42", "/posts/42"],
    ["/post-100", "/posts/100"],
    ["/post-1-comments", "/posts/1/comments"],
    ["/post-999999999-comments", "/posts/999999999/comments"],
  ])("rewrites %s to %s", (path, expected) => {
    expect(resolve(postRewrites, path)).toBe(expected);
  });

  it.each([
    "/post-0",
    "/post-01",
    "/post--1",
    "/post-abc",
    "/post-1.5",
    "/post-1234567890", // more than 9 digits
    "/post-",
    "/post-1-comment",
    "/post-1-comments/extra",
    "/post-1/",
    "/posts-1",
    "/post-1-comments-comments",
  ])("does not rewrite %s", (path) => {
    expect(resolve(postRewrites, path)).toBeNull();
  });

  it("matches case-insensitively like the Next router (canonical tag covers duplicates)", () => {
    expect(resolve(postRewrites, "/POST-7-Comments")).toBe("/posts/7/comments");
  });

  it("each rule matches only its own URL shape regardless of order", () => {
    const [commentsRule, postRule] = postRewrites as [Rule, Rule];
    expect(resolve([postRule], "/post-1-comments")).toBeNull();
    expect(resolve([commentsRule], "/post-1")).toBeNull();
  });
});

describe("post redirects (internal route → canonical public URL)", () => {
  it.each([
    ["/posts/1", "/post-1"],
    ["/posts/1/comments", "/post-1-comments"],
  ])("redirects %s to %s", (path, expected) => {
    expect(resolve(postRedirects, path)).toBe(expected);
  });

  it.each(["/posts/abc", "/posts/01", "/posts", "/posts/1/comments/x"])(
    "does not redirect %s",
    (path) => {
      expect(resolve(postRedirects, path)).toBeNull();
    },
  );

  it("are permanent (308)", () => {
    expect(postRedirects.every((rule) => rule.permanent)).toBe(true);
  });

  it("never redirect a public URL, so rewrites and redirects cannot loop", () => {
    for (const path of ["/post-1", "/post-1-comments"]) {
      expect(resolve(postRedirects, path)).toBeNull();
    }
  });

  it("round-trips: redirect target rewrites back to the internal route", () => {
    for (const internal of ["/posts/5", "/posts/5/comments"]) {
      const publicUrl = resolve(postRedirects, internal);
      expect(publicUrl).not.toBeNull();
      expect(resolve(postRewrites, publicUrl!)).toBe(internal);
    }
  });
});

describe("routes builders produce URLs served by the rewrites", () => {
  it.each([1, 12, 100, 999_999_999])("id %i", (id) => {
    expect(resolve(postRewrites, routes.post(id))).toBe(`/posts/${id}`);
    expect(resolve(postRewrites, routes.postComments(id))).toBe(`/posts/${id}/comments`);
  });
});
