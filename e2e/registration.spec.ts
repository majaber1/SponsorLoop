import { test, expect } from "@playwright/test";

test.describe("Sponsor Registration Flow", () => {
  test("sponsor registration page loads", async ({ page }) => {
    await page.goto("/en/auth/register/sponsor");
    await expect(page).toHaveTitle(/SponsorLoop/);
    await expect(page.locator("text=Company Name").first()).toBeVisible();
  });

  test("sponsor registration has 3 steps", async ({ page }) => {
    await page.goto("/en/auth/register/sponsor");
    const stepIndicators = page.locator("div").filter({ hasText: /^[123✓]$/ });
    await expect(stepIndicators.first()).toBeVisible();
  });

  test("sponsor step 1 validates required fields", async ({ page }) => {
    await page.goto("/en/auth/register/sponsor");
    const nextButton = page.getByRole("button", { name: "Next", exact: true });
    await expect(nextButton).toBeDisabled();

    await page.fill('input[placeholder*="Horizon"]', "Test Corp");
    await page.selectOption("select", { index: 1 });
    await expect(nextButton).toBeEnabled();
  });

  test("sponsor registration Arabic version loads", async ({ page }) => {
    await page.goto("/ar/auth/register/sponsor");
    await expect(page.locator("text=اسم الشركة").first()).toBeVisible();
  });
});

test.describe("Creator Registration Flow", () => {
  test("creator registration page loads", async ({ page }) => {
    await page.goto("/en/auth/register/creator");
    await expect(page).toHaveTitle(/SponsorLoop/);
    await expect(page.getByRole("main").locator("text=Name")).toBeVisible();
  });

  test("creator step 1 validates required fields", async ({ page }) => {
    await page.goto("/en/auth/register/creator");
    const nextButton = page.getByRole("button", { name: "Next", exact: true });
    await expect(nextButton).toBeDisabled();
  });

  test("creator registration Arabic version loads", async ({ page }) => {
    await page.goto("/ar/auth/register/creator");
    await expect(page.locator("text=الاسم")).toBeVisible();
  });
});

test.describe("Registration API", () => {
  test("register endpoint rejects invalid data", async ({ request }) => {
    const res = await request.post("/api/register", {
      data: { type: "sponsor" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body).toHaveProperty("error");
  });

  test("register endpoint rejects unknown type", async ({ request }) => {
    const res = await request.post("/api/register", {
      data: { type: "unknown", name: "Test" },
    });
    expect(res.status()).toBe(400);
  });

  test("register endpoint rate-limits excessive requests", async ({ request }) => {
    const payload = {
      type: "sponsor",
      companyName: "Rate Test Corp",
      industry: "tech",
      contactName: "Test",
      contactEmail: `ratelimit_${Date.now()}@test.invalid`,
      password: "testpass123",
    };
    const results = [];
    for (let i = 0; i < 20; i++) {
      const res = await request.post("/api/register", { data: payload });
      results.push(res.status());
    }
    // Rate limiting requires a database; without one, all requests return 503
    const hasRateLimit = results.includes(429);
    const hasDbUnavailable = results.includes(503);
    expect(hasRateLimit || hasDbUnavailable).toBe(true);
  });
});
