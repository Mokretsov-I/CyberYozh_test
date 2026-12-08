import { expect, test } from "@playwright/test";

test.describe("platform", () => {
  test("health endpoint responds", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok" });
  });

  test("security headers and CSP are sent", async ({ request }) => {
    const headers = (await request.get("/")).headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  for (const path of ["/", "/post-1", "/post-1-comments"]) {
    test(`${path} loads without console errors (incl. CSP violations)`, async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));

      await page.goto(path);
      await page.waitForLoadState("networkidle");

      expect(errors).toEqual([]);
    });
  }

  test("sitemap lists only public URLs", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain("/post-1</loc>");
    expect(xml).toContain("/post-100-comments</loc>");
    expect(xml).not.toContain("/posts/");
  });
});
