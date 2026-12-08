import { test, expect } from "@playwright/test";

test.describe("Smoke tests", () => {
  test("home page loads in English", async ({ page }) => {
    await page.goto("/en");
    await expect(page).toHaveTitle(/SponsorLoop/);
    await expect(page.locator("body")).toBeVisible();
  });

  test("home page loads in Arabic", async ({ page }) => {
    await page.goto("/ar");
    await expect(page).toHaveTitle(/SponsorLoop/);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("dir", "rtl");
  });

  test("health endpoint responds", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body).toHaveProperty("status");
  });
});

test.describe("Navigation", () => {
  test("marketplace page is accessible", async ({ page }) => {
    await page.goto("/en/marketplace");
    await expect(page.locator("h1")).toBeVisible();
  });

  test("sign-up page shows role choice", async ({ page }) => {
    await page.goto("/en/auth/sign-up");
    await expect(page.locator(".role-card")).toHaveCount(2);
  });

  test("sign-in page loads", async ({ page }) => {
    await page.goto("/en/auth/sign-in");
    await expect(page.locator("body")).toBeVisible();
  });
});
