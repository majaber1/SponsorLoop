import { test, expect } from "@playwright/test";

test.describe("API Route Smoke Tests", () => {
  const apiRoutes = [
    { path: "/api/health", method: "GET" },
    { path: "/api/pipeline?view=summary", method: "GET" },
    { path: "/api/prospects?limit=5", method: "GET" },
    { path: "/api/portfolio", method: "GET" },
    { path: "/api/agreements", method: "GET" },
    { path: "/api/orchestrator", method: "GET" },
  ];

  for (const route of apiRoutes) {
    test(`${route.method} ${route.path} responds`, async ({ request }) => {
      const res = await request.get(route.path);
      // Should return 200 OK or 401/403 (auth required) or 503 (DB not configured)
      // Should NOT return 404 or 500
      expect([200, 401, 403, 503]).toContain(res.status());
    });
  }

  test("POST /api/creative rejects without body", async ({ request }) => {
    const res = await request.post("/api/creative", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("POST /api/evidence rejects without body", async ({ request }) => {
    const res = await request.post("/api/evidence", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("POST /api/disputes rejects without body", async ({ request }) => {
    const res = await request.post("/api/disputes", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("POST /api/milestones rejects without body", async ({ request }) => {
    const res = await request.post("/api/milestones", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("POST /api/consent rejects without body", async ({ request }) => {
    const res = await request.post("/api/consent", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Auth API", () => {
  test("sign-in rejects invalid credentials", async ({ request }) => {
    const res = await request.post("/api/auth/sign-in", {
      data: { email: "nonexistent@test.invalid", password: "wrong" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("sign-out works without session", async ({ request }) => {
    const res = await request.post("/api/auth/sign-out");
    // Should not error — just clear any session
    expect([200, 204, 302]).toContain(res.status());
  });
});
