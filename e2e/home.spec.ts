import { expect, test } from "@playwright/test";

import { expectFeedSize, expectSameDocument, markDocument, postAt, postItems } from "./helpers";

test.describe("home page", () => {
  test("shows 12 posts with snippets", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "Latest posts" })).toBeVisible();
    await expectFeedSize(page, 12);

    const firstSnippet = postAt(page, 1).locator("p").last();
    await expect(firstSnippet).not.toBeEmpty();
  });

  test("Show More loads the next 12 posts without reloading the page", async ({ page }) => {
    await page.goto("/");
    await markDocument(page);

    await page.getByRole("link", { name: "Show More" }).click();

    await expect(page).toHaveURL(/\/\?page=2$/);
    await expectFeedSize(page, 24);
    await expectSameDocument(page);
  });

  test("Back navigation from a post keeps the expanded list", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Show More" }).click();
    await expectFeedSize(page, 24);

    await postAt(page, 1).getByRole("link").click();
    await expect(page).toHaveURL(/\/post-1$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/\?page=2$/);
    await expectFeedSize(page, 24);
  });

  test("the last page shows all posts and hides Show More", async ({ page }) => {
    await page.goto("/?page=9");

    await expectFeedSize(page, 100);
    await expect(page.getByRole("link", { name: "Show More" })).toHaveCount(0);
  });

  test("out-of-range and malformed page params are clamped", async ({ page }) => {
    await page.goto("/?page=999");
    await expectFeedSize(page, 100);

    await page.goto("/?page=abc");
    await expectFeedSize(page, 12);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("Show More still works and the full list is server-rendered", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("link", { name: "Show More" }).click();

      await expect(page).toHaveURL(/\/\?page=2$/);
      // Without JS there is no windowing: every card is in the DOM.
      await expect(postItems(page)).toHaveCount(24);
    });
  });
});
