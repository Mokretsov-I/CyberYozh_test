import { expect, test, type Page } from "@playwright/test";

import { expectFeedSize, postAt, postItems, scrollToPost } from "./helpers";

/** aria-posinset of the card that contains the focused element, or null. */
const focusedPosition = (page: Page) =>
  page.evaluate(() => {
    const item = document.activeElement?.closest("[aria-posinset]");
    return item ? Number(item.getAttribute("aria-posinset")) : null;
  });

/** Waits for the debounced scroll anchor to land in the current history entry. */
const expectAnchorWritten = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          (window.history.state as { feedAnchor?: { postId: number } } | null)?.feedAnchor
            ?.postId ?? null,
      ),
    )
    .not.toBeNull();

test.describe("virtualized feed (ADR-0010)", () => {
  test("keeps the DOM bounded and renders cards on demand while scrolling", async ({ page }) => {
    await page.goto("/?page=9");
    await expectFeedSize(page, 100);

    const rendered = await postItems(page).count();
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(60);

    const last = await scrollToPost(page, 100);
    await expect(last).toContainText("#100");
    expect(await postItems(page).count()).toBeLessThan(60);
  });

  test("hydrates without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/?page=3");
    await page.waitForLoadState("networkidle");

    expect(errors).toEqual([]);
  });

  test("Tab walks through cards beyond the initial window in order", async ({ page }) => {
    await page.goto("/?page=9");
    await postAt(page, 1).getByRole("link").focus();

    for (let step = 0; step < 45; step++) await page.keyboard.press("Tab");

    expect(await focusedPosition(page)).toBe(46);
    await expect(postAt(page, 46)).toBeInViewport();
  });

  test("Shift+Tab from Show More reaches the last loaded post", async ({ page }) => {
    await page.goto("/?page=3");
    await expectFeedSize(page, 36);

    await page.getByRole("link", { name: "Show More" }).focus();
    await page.keyboard.press("Shift+Tab");

    expect(await focusedPosition(page)).toBe(36);
  });

  test("a focused card keeps focus while the page is wheel-scrolled away", async ({ page }) => {
    await page.goto("/?page=9");
    await postAt(page, 1).getByRole("link").focus();

    for (let step = 0; step < 15; step++) await page.mouse.wheel(0, 600);

    // The page really scrolled away from the focused card…
    await expect(postAt(page, 1)).not.toBeInViewport();
    // …and focus stayed on it (its row is pinned, never unmounted).
    expect(await focusedPosition(page)).toBe(1);
  });

  test("Back restores the clicked post into the viewport", async ({ page }) => {
    await page.goto("/?page=4");
    const card = await scrollToPost(page, 40);

    await card.getByRole("link").click();
    await expect(page).toHaveURL(/\/post-40$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/\?page=4$/);
    await expect(postAt(page, 40)).toBeInViewport();
  });

  test("reload keeps the reader at the same post", async ({ page }) => {
    await page.goto("/?page=4");
    await scrollToPost(page, 30);
    await expectAnchorWritten(page);

    await page.reload();

    await expect(postAt(page, 30)).toBeInViewport();
  });

  test("crossing a column breakpoint keeps the anchor post in view", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop-only resize scenario");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?page=4");
    await scrollToPost(page, 31);
    await expectAnchorWritten(page);

    await page.setViewportSize({ width: 700, height: 800 }); // 3 → 2 columns

    await expect(postAt(page, 31)).toBeInViewport();
  });
});
