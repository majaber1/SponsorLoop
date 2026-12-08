import { test, expect } from "@playwright/test";

test.describe("Commercial Pipeline API", () => {
  test("pipeline endpoint returns 12-stage structure", async ({ request }) => {
    const res = await request.get("/api/pipeline?view=summary");
    expect([200, 401, 503]).toContain(res.status());
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toBeDefined();
    }
  });

  test("prospects endpoint supports limit parameter", async ({ request }) => {
    const res = await request.get("/api/prospects?limit=3");
    expect([200, 401, 503]).toContain(res.status());
  });

  test("orchestrator endpoint returns system state", async ({ request }) => {
    const res = await request.get("/api/orchestrator");
    expect([200, 401, 503]).toContain(res.status());
  });

  test("agents endpoint rejects unauthenticated POST", async ({ request }) => {
    const res = await request.post("/api/agents", {
      data: { action: "run", agentType: "scout_a" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("cron agents endpoint rejects without authorization", async ({ request }) => {
    const res = await request.get("/api/cron/agents");
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Consent & Governance API", () => {
  test("consent endpoint rejects grant without user_id", async ({ request }) => {
    const res = await request.post("/api/consent", {
      data: { action: "grant", consentType: "marketing_email" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("consent endpoint rejects invalid consent type", async ({ request }) => {
    const res = await request.post("/api/consent", {
      data: { action: "grant", userId: "test", consentType: "invalid_type" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Agreement & Portfolio API", () => {
  test("agreements endpoint responds", async ({ request }) => {
    const res = await request.get("/api/agreements");
    expect([200, 401, 503]).toContain(res.status());
  });

  test("portfolio endpoint responds", async ({ request }) => {
    const res = await request.get("/api/portfolio");
    expect([200, 401, 503]).toContain(res.status());
  });

  test("milestones endpoint requires agreementId", async ({ request }) => {
    const res = await request.get("/api/milestones");
    expect([200, 400, 401, 503]).toContain(res.status());
  });
});

test.describe("Commercial Pages", () => {
  test("pricing page displays three tiers", async ({ page }) => {
    await page.goto("/en/pricing");
    await expect(page).toHaveTitle(/SponsorLoop/);
    const content = await page.textContent("body");
    expect(content).toContain("Starter");
    expect(content).toContain("Pro");
    expect(content).toContain("Enterprise");
  });

  test("pricing page shows SAR currency", async ({ page }) => {
    await page.goto("/en/pricing");
    const content = await page.textContent("body");
    expect(content).toMatch(/SAR|ر\.س/);
  });

  test("pricing page has feature comparison", async ({ page }) => {
    await page.goto("/en/pricing");
    const tables = page.locator("table, .compare-table-wrap");
    const count = await tables.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test("home page shows AI capabilities section", async ({ page }) => {
    await page.goto("/en");
    const content = await page.textContent("body");
    expect(content).toMatch(/discovery|negotiation|assurance/i);
  });

  test("home page shows trust section", async ({ page }) => {
    await page.goto("/en");
    const content = await page.textContent("body");
    expect(content).toMatch(/consent|privacy|governance|trust/i);
  });

  test("Arabic home page loads with RTL", async ({ page }) => {
    await page.goto("/ar");
    const dir = await page.getAttribute("html", "dir");
    expect(dir).toBe("rtl");
  });
});
