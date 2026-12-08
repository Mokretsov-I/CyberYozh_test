import { expect, test } from "@playwright/test";

import { expectSameDocument, markDocument } from "./helpers";

test.describe("custom URL scheme (ADR-0003)", () => {
  for (const path of ["/post-1", "/post-1-comments", "/post-57", "/post-57-comments"]) {
    test(`${path} is served with 200`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
    });
  }

  for (const [from, to] of [
    ["/posts/1", "/post-1"],
    ["/posts/1/comments", "/post-1-comments"],
  ] as const) {
    test(`internal ${from} permanently redirects to ${to}`, async ({ request }) => {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      expect(new URL(response.headers()["location"]!, "http://x").pathname).toBe(to);
    });
  }

  for (const path of [
    "/post-abc",
    "/post-01",
    "/post-0",
    "/post--1",
    "/post-1-comment",
    "/posts/abc",
    "/post-999",
    "/post-999-comments",
  ]) {
    test(`${path} responds with HTTP 404`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    });
  }

  test("case variants declare the canonical public URL", async ({ page }) => {
    await page.goto("/POST-1");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/post-1$/);
  });

  test("home → post → comments is a soft navigation that keeps public URLs", async ({ page }) => {
    await page.goto("/");
    await markDocument(page);

    await page.getByRole("list", { name: "Posts" }).getByRole("link").first().click();
    await expect(page).toHaveURL(/\/post-1$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.getByRole("link", { name: "View comments" }).click();
    await expect(page).toHaveURL(/\/post-1-comments$/);
    await expect(page.getByRole("heading", { name: /^Comments \(\d+\)$/ })).toBeVisible();

    await page.getByRole("link", { name: "← Back to post" }).click();
    await expect(page).toHaveURL(/\/post-1$/);
    await expectSameDocument(page);
  });
});
