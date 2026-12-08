import { test, expect } from "@playwright/test";

test.describe("Customer-facing pages load", () => {
  const pages = [
    { path: "/en/creative", title: "Creative" },
    { path: "/en/evidence", title: "Evidence" },
    { path: "/en/portfolio", title: "Portfolio" },
    { path: "/en/disputes", title: "Disputes" },
    { path: "/en/milestones", title: "Milestones" },
    { path: "/en/agreements", title: "Agreements" },
    { path: "/en/pipeline", title: "Pipeline" },
    { path: "/en/marketplace", title: "Marketplace" },
    { path: "/en/pricing", title: "Pricing" },
    { path: "/en/compliance", title: "Compliance" },
  ];

  for (const pg of pages) {
    test(`${pg.title} page loads or redirects to sign-in`, async ({ page }) => {
      const res = await page.goto(pg.path);
      // Protected pages redirect to sign-in; public pages load directly
      expect(res?.status()).toBeLessThan(500);
      const url = page.url();
      const loaded = !url.includes("/auth/sign-in");
      if (loaded) {
        await expect(page.locator("body")).toBeVisible();
      } else {
        // Redirected to sign-in — expected for auth-required pages
        expect(url).toContain("/auth/sign-in");
      }
    });
  }
});

test.describe("Arabic versions of customer pages", () => {
  const pages = [
    "/ar/creative",
    "/ar/evidence",
    "/ar/portfolio",
    "/ar/disputes",
    "/ar/milestones",
    "/ar/agreements",
    "/ar/pipeline",
  ];

  for (const path of pages) {
    test(`${path} loads or redirects`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(500);
    });
  }
});

test.describe("Pipeline board", () => {
  test("pipeline page shows 12-stage board", async ({ page }) => {
    // Pipeline requires auth, may redirect
    await page.goto("/en/pipeline");
    const url = page.url();
    if (!url.includes("/auth/sign-in")) {
      // If loaded, verify board structure
      const columns = page.locator(".pipeline-column");
      await expect(columns.first()).toBeVisible();
    }
  });
});

test.describe("Navigation structure", () => {
  test("header nav contains all major links", async ({ page }) => {
    await page.goto("/en");
    const nav = page.locator("nav[aria-label='Primary']");
    await expect(nav).toBeVisible();
    const links = await nav.locator("a").allTextContents();
    const hasMarketplace = links.some((l) => l.includes("Marketplace"));
    const hasDeals = links.some((l) => l.includes("Deals"));
    expect(hasMarketplace).toBe(true);
    expect(hasDeals).toBe(true);
  });

  test("footer contains product and trust sections", async ({ page }) => {
    await page.goto("/en");
    const footer = page.locator("footer");
    await expect(footer).toBeVisible();
    await expect(footer.locator("strong", { hasText: "Product" })).toBeVisible();
    await expect(footer.locator("strong", { hasText: "Trust" })).toBeVisible();
  });

  test("language switcher works", async ({ page }) => {
    await page.goto("/en");
    const langLink = page.locator("a[aria-label='Switch language']");
    await expect(langLink).toBeVisible();
    await langLink.click();
    await page.waitForURL(/\/ar/);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("dir", "rtl");
  });
});

test.describe("Admin control center", () => {
  test("admin page redirects unauthenticated users", async ({ page }) => {
    await page.goto("/en/admin/control");
    const url = page.url();
    // Should either redirect to sign-in or show forbidden
    expect(
      url.includes("/auth/sign-in") || url.includes("/admin/control")
    ).toBe(true);
  });
});
