import { expect, test } from "@playwright/test";

import { API, normalize } from "./helpers";

test.describe("post page", () => {
  test("renders the full post text and links to its comments", async ({ page, request }) => {
    const post = (await (await request.get(`${API}/posts/3`)).json()) as {
      title: string;
      body: string;
    };

    await page.goto("/post-3");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(new RegExp(post.title, "i"));
    const article = normalize((await page.getByRole("article").innerText()) ?? "");
    expect(article).toContain(normalize(post.body));
    await expect(page).toHaveTitle(new RegExp(post.title, "i"));

    const toComments = page.getByRole("link", { name: "View comments" });
    await expect(toComments).toHaveAttribute("href", "/post-3-comments");
  });

  test("declares the public canonical URL", async ({ page }) => {
    await page.goto("/post-3");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/post-3$/);
  });
});
