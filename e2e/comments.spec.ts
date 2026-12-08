import { expect, test } from "@playwright/test";

import { API, commentItems } from "./helpers";

test.describe("comments page", () => {
  test("lists the post's comments", async ({ page, request }) => {
    const comments = (await (await request.get(`${API}/posts/2/comments`)).json()) as unknown[];

    await page.goto("/post-2-comments");

    await expect(commentItems(page)).toHaveCount(comments.length);
    await expect(
      page.getByRole("heading", { name: `Comments (${comments.length})` }),
    ).toBeVisible();
  });

  test("a submitted comment appears on the page (Server Action on a rewritten URL)", async ({
    page,
  }) => {
    await page.goto("/post-2-comments");
    const initial = await commentItems(page).count();

    await page.getByLabel("Name", { exact: true }).fill("E2E Tester");
    await page.getByLabel("Email", { exact: true }).fill("e2e@example.com");
    await page.getByLabel("Comment", { exact: true }).fill("Posted from Playwright.");
    await page.getByRole("button", { name: "Post comment" }).click();

    await expect(page.getByText("Your comment was added.")).toBeVisible();
    await expect(commentItems(page)).toHaveCount(initial + 1);
    await expect(commentItems(page).last()).toContainText("Posted from Playwright.");
    await expect(commentItems(page).last()).toContainText("e2e@example.com");
    await expect(page.getByLabel("Comment", { exact: true })).toHaveValue("");
    await expect(page).toHaveURL(/\/post-2-comments$/);
  });

  test("several comments can be added although the API returns the same id", async ({ page }) => {
    await page.goto("/post-4-comments");
    const initial = await commentItems(page).count();

    for (const text of ["First from e2e", "Second from e2e"]) {
      await page.getByLabel("Name", { exact: true }).fill("E2E Tester");
      await page.getByLabel("Email", { exact: true }).fill("e2e@example.com");
      await page.getByLabel("Comment", { exact: true }).fill(text);
      await page.getByRole("button", { name: "Post comment" }).click();
      await expect(commentItems(page).filter({ hasText: text })).toHaveCount(1);
    }

    await expect(commentItems(page)).toHaveCount(initial + 2);
  });

  test("shows validation errors and keeps the entered values", async ({ page }) => {
    await page.goto("/post-2-comments");

    await page.getByLabel("Name", { exact: true }).fill("E2E Tester");
    await page.getByLabel("Email", { exact: true }).fill("not-an-email");
    await page.getByRole("button", { name: "Post comment" }).click();

    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Comment must be at least 5 characters.")).toBeVisible();
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("E2E Tester");
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("not-an-email");
  });
});
