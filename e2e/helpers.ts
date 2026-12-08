import { expect, type Page } from "@playwright/test";

export const API = "https://jsonplaceholder.typicode.com";

/**
 * Marks the current document. If the marker survives a navigation, the navigation
 * was a client-side (soft) one — the page was not reloaded.
 */
export async function markDocument(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __e2eMarker: boolean }).__e2eMarker = true;
  });
}

export async function expectSameDocument(page: Page) {
  const marker = await page.evaluate(
    () => (window as unknown as { __e2eMarker?: boolean }).__e2eMarker ?? false,
  );
  expect(marker, "navigation should not reload the document").toBe(true);
}

export const postItems = (page: Page) =>
  page.getByRole("list", { name: "Posts" }).getByRole("listitem");

export const commentItems = (page: Page) =>
  page.getByRole("list", { name: "Comments" }).getByRole("listitem");

export const normalize = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/** A feed card by its 1-based position (the feed is virtualized: it may not be rendered). */
export const postAt = (page: Page, position: number) =>
  page.getByRole("list", { name: "Posts" }).locator(`[aria-posinset="${position}"]`);

/** The feed size as announced to assistive tech (independent of how many cards are rendered). */
export async function expectFeedSize(page: Page, size: number) {
  await expect(page.getByText(`Showing ${size} of 100 posts`)).toBeVisible();
  await expect(postItems(page).first()).toHaveAttribute("aria-setsize", String(size));
}

/**
 * Wheel-scrolls like a user until the card at `position` is fully inside the viewport.
 * (`isVisible()` is not enough: pinned/overscan rows are rendered off-screen.)
 */
export async function scrollToPost(page: Page, position: number) {
  const card = postAt(page, position);
  const isFullyInViewport = () =>
    card.evaluateAll((nodes) => {
      const rect = nodes[0]?.getBoundingClientRect();
      return !!rect && rect.top >= 0 && rect.bottom <= window.innerHeight;
    });
  for (let step = 0; step < 150 && !(await isFullyInViewport()); step++) {
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(30);
  }
  await expect(card).toBeInViewport({ ratio: 1 });
  return card;
}
