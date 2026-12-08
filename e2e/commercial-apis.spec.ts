import { test, expect } from "@playwright/test";

test.describe("Commercial Platform API Routes", () => {
  const getRoutes = [
    "/api/health",
    "/api/pipeline?view=summary",
    "/api/prospects?limit=5",
    "/api/portfolio",
    "/api/agreements",
    "/api/orchestrator",
    "/api/creative",
    "/api/evidence",
    "/api/disputes",
  ];

  for (const path of getRoutes) {
    test(`GET ${path} responds without 500`, async ({ request }) => {
      const res = await request.get(path);
      expect([200, 401, 403, 503]).toContain(res.status());
    });
  }
});

test.describe("Orchestrator API", () => {
  test("GET /api/orchestrator returns config or requires auth", async ({ request }) => {
    const res = await request.get("/api/orchestrator");
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("config");
    } else {
      expect([401, 403, 503]).toContain(res.status());
    }
  });

  test("POST /api/orchestrator rejects without action", async ({ request }) => {
    const res = await request.post("/api/orchestrator", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("POST /api/orchestrator emergency_stop requires admin", async ({ request }) => {
    const res = await request.post("/api/orchestrator", {
      data: { action: "emergency_stop" },
    });
    expect([401, 403, 503]).toContain(res.status());
  });
});

test.describe("Pipeline API", () => {
  test("GET /api/pipeline returns entries or requires auth", async ({ request }) => {
    const res = await request.get("/api/pipeline");
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("entries");
      expect(Array.isArray(body.entries)).toBe(true);
    } else {
      expect([401, 503]).toContain(res.status());
    }
  });

  test("GET /api/pipeline?view=summary returns stage counts", async ({ request }) => {
    const res = await request.get("/api/pipeline?view=summary");
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("summary");
    }
  });

  test("POST /api/pipeline rejects without required fields", async ({ request }) => {
    const res = await request.post("/api/pipeline", { data: {} });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Consent API", () => {
  test("POST /api/consent requires auth and valid body", async ({ request }) => {
    const res = await request.post("/api/consent", {
      data: { action: "grant" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Milestones API", () => {
  test("GET /api/milestones requires agreementId", async ({ request }) => {
    const res = await request.get("/api/milestones");
    if (res.status() !== 401 && res.status() !== 503) {
      expect(res.status()).toBe(400);
      const body = await res.json();
      expect(body.error).toContain("agreementId");
    }
  });

  test("POST /api/milestones rejects unknown action", async ({ request }) => {
    const res = await request.post("/api/milestones", {
      data: { action: "unknown" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Agreements API", () => {
  test("GET /api/agreements returns list or requires auth", async ({ request }) => {
    const res = await request.get("/api/agreements");
    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toHaveProperty("agreements");
    } else {
      expect([401, 503]).toContain(res.status());
    }
  });

  test("POST /api/agreements rejects unknown action", async ({ request }) => {
    const res = await request.post("/api/agreements", {
      data: { action: "unknown" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("Register API validation", () => {
  test("rejects sponsor registration with missing email", async ({ request }) => {
    const res = await request.post("/api/register", {
      data: {
        type: "sponsor",
        companyName: "Test Corp",
        industry: "tech",
        contactName: "Test User",
        password: "securepass123",
      },
    });
    expect(res.status()).toBe(400);
  });

  test("rejects creator registration with missing fields", async ({ request }) => {
    const res = await request.post("/api/register", {
      data: {
        type: "creator",
        name: "Test Creator",
      },
    });
    expect(res.status()).toBe(400);
  });
});

test.describe("Cron endpoint", () => {
  test("GET /api/cron/agents rejects without authorization", async ({ request }) => {
    const res = await request.get("/api/cron/agents");
    // Cron endpoints should check for Vercel cron authorization
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});
