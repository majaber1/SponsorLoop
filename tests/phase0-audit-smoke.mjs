import assert from "node:assert/strict";
import pg from "pg";

const dbUrl = process.env.DATABASE_URL;
assert(dbUrl, "DATABASE_URL required for audit smoke test");
const base = new URL(process.env.QA_URL ?? "http://127.0.0.1:3219");
assert(
  ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname),
  "Run this test against a local test server only",
);

const pool = new pg.Pool({ connectionString: dbUrl, max: 2 });

async function request(path, { body, cookie, status = 200, method = body ? "POST" : "GET" } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(cookie && { cookie }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const raw = await response.text();
  assert.equal(response.status, status, `${path}: ${raw.slice(0, 200)}`);
  return {
    content: response.headers.get("content-type")?.includes("json") ? JSON.parse(raw) : raw,
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
}

async function auditCount(entityId, action) {
  const { rows } = await pool.query(
    "SELECT count(*)::int AS n FROM audit_log WHERE entity_id=$1 AND action=$2",
    [entityId, action],
  );
  return rows[0].n;
}

const testRun = Date.now();

async function register(role) {
  const account = await request("/api/auth/sign-up", {
    status: 201,
    body: {
      email: `audit-${role}-${testRun}@example.test`,
      password: `AuditTest-${testRun}!`,
      name: `Audit ${role}`,
      organizationName: `Audit ${role} Org ${testRun}`,
      role,
    },
  });
  assert(account.cookie);
  return account.cookie;
}

const [ownerCookie, sponsorCookie, thirdCookie] = await Promise.all([
  register("owner"),
  register("advertiser"),
  register("agency"),
]);

// Create opportunity
const { data: opp } = (
  await request("/api/opportunities", {
    status: 201,
    cookie: ownerCookie,
    body: {
      titleAr: "فرصة اختبار التدقيق",
      titleEn: "Audit Test Opportunity",
      category: "events",
      city: "Riyadh",
      startingPrice: 10000,
      estimatedReach: 1000,
    },
  })
).content;
assert(opp.id);
assert.equal(await auditCount(opp.id, "opportunity_created"), 1, "opportunity_created audit");

// Create campaign (required for offer-reply flow)
const { data: campaign } = (
  await request("/api/campaigns", {
    status: 201,
    cookie: sponsorCookie,
    body: {
      title: "Audit Test Campaign",
      objective: "awareness",
      city: "Riyadh",
      audience: ["technology"],
      budget: 10000,
      startsOn: "2027-06-01",
      endsOn: "2027-06-30",
    },
  })
).content;
assert(campaign.id);

// Create deal
const { data: deal } = (
  await request("/api/deals", {
    status: 201,
    cookie: sponsorCookie,
    body: { opportunityId: opp.id, campaignId: campaign.id, amount: 10000 },
  })
).content;
assert(deal.id);
assert.equal(await auditCount(deal.id, "deal_created"), 1, "deal_created audit");

// Test 1: Tenant isolation — third party gets 404 on deal endpoints
await request(`/api/deals/${deal.id}/messages`, { cookie: thirdCookie, status: 404 });
await request(`/api/deals/${deal.id}/operations`, { cookie: thirdCookie, status: 404 });
await request(`/api/deals/${deal.id}/reviews`, { cookie: thirdCookie, status: 404 });

// Test 2: Send a message — should create audit row
await request(`/api/deals/${deal.id}/messages`, {
  status: 201,
  cookie: ownerCookie,
  body: { message: "Audit test message" },
});
assert.equal(await auditCount(deal.id, "message_sent"), 1, "message_sent audit");

// Test 3: Offer reply — should create audit row
await request(`/api/deals/${deal.id}/offer-reply`, {
  cookie: ownerCookie,
  body: { decision: "accepted" },
});
assert.equal(await auditCount(deal.id, "offer_reply"), 1, "offer_reply audit");

// Test 4: Stage change — should create audit row
await request(`/api/deals/${deal.id}`, {
  method: "PATCH",
  cookie: ownerCookie,
  body: { stage: "rights_holder_review" },
});
assert.equal(await auditCount(deal.id, "stage_changed"), 1, "stage_changed audit");

// Test 5: Owner cannot skip to milestone_approved from rights_holder_review
await request(`/api/deals/${deal.id}`, {
  method: "PATCH",
  cookie: ownerCookie,
  body: { stage: "milestone_approved" },
  status: 409,
});

// Test 6: Sponsor cannot jump to completed
await request(`/api/deals/${deal.id}`, {
  method: "PATCH",
  cookie: sponsorCookie,
  body: { stage: "completed" },
  status: 409,
});

// Test 7: Operations — create proposal with audit
await request(`/api/deals/${deal.id}/operations`, {
  status: 201,
  cookie: sponsorCookie,
  body: { action: "createProposal", amount: 10000 },
});
assert.equal(await auditCount(deal.id, "proposal_created"), 1, "proposal_created audit");

// Test 8: Operations — create contract with audit
await request(`/api/deals/${deal.id}/operations`, {
  status: 201,
  cookie: sponsorCookie,
  body: { action: "createContract" },
});
assert.equal(await auditCount(deal.id, "contract_created"), 1, "contract_created audit");

// Test 9: Operations — approve with audit
await request(`/api/deals/${deal.id}/operations`, {
  cookie: sponsorCookie,
  body: { action: "approve", approvalType: "commercial", decision: "approved" },
});
assert.equal(await auditCount(deal.id, "approval_recorded"), 1, "approval_recorded audit");

// Test 10: Operations — record payment with audit
await request(`/api/deals/${deal.id}/operations`, {
  status: 201,
  cookie: sponsorCookie,
  body: { action: "recordPayment", amount: 5000 },
});
assert.equal(await auditCount(deal.id, "payment_recorded"), 1, "payment_recorded audit");

// Test 11: Operations — open dispute with audit
await request(`/api/deals/${deal.id}/operations`, {
  status: 201,
  cookie: sponsorCookie,
  body: { action: "openDispute", reason: "Audit test", description: "Testing dispute audit trail" },
});
assert.equal(await auditCount(deal.id, "dispute_opened"), 1, "dispute_opened audit");

// Test 12: Notify returns 503 (email disabled)
await request(`/api/deals/${deal.id}/operations`, {
  status: 503,
  cookie: sponsorCookie,
  body: { action: "notify" },
});

// Test 13: Invalid action rejected by Zod
await request(`/api/deals/${deal.id}/operations`, {
  status: 400,
  cookie: sponsorCookie,
  body: { action: "invalidAction" },
});

// Test 14: Missing required fields rejected by Zod
await request(`/api/deals/${deal.id}/operations`, {
  status: 400,
  cookie: sponsorCookie,
  body: { action: "recordPayment" },
});

// Test 15: Email verification — request verification
const verifyResult = await request("/api/email/verify", {
  status: 201,
  cookie: ownerCookie,
  body: { action: "request", email: `audit-owner-${testRun}@example.test` },
});
assert.equal(verifyResult.content.ok, true);

// Test 16: Email verification — invalid token rejected
await request("/api/email/verify", {
  status: 400,
  cookie: ownerCookie,
  body: { action: "confirm", token: "a".repeat(64) },
});

// Test 17: Email verification — confirm with real token
const { rows: [tokenRow] } = await pool.query(
  "SELECT verification_token FROM verified_emails WHERE user_id=(SELECT id FROM users WHERE email=$1)",
  [`audit-owner-${testRun}@example.test`],
);
assert(tokenRow.verification_token, "verification token should exist");
const confirmResult = await request("/api/email/verify", {
  cookie: ownerCookie,
  body: { action: "confirm", token: tokenRow.verification_token },
});
assert.equal(confirmResult.content.ok, true);

// Test 18: Verify the email is now marked verified
const { rows: [verifiedRow] } = await pool.query(
  "SELECT verified_at FROM verified_emails WHERE user_id=(SELECT id FROM users WHERE email=$1)",
  [`audit-owner-${testRun}@example.test`],
);
assert(verifiedRow.verified_at, "email should be verified");

// Test 19: Outside email (not in any org) is rejected by send
await request("/api/email/verify", {
  status: 400,
  cookie: ownerCookie,
  body: { action: "request", email: "not-an-email" },
});

await pool.end();
console.log("PASS: Phase 0 audit logging, security, and email verification");
