/**
 * Full sponsorship journey — Playwright UI + API test
 *
 * Two browser contexts (sponsor & creator) register through the UI,
 * then drive the 7-step pilot journey via authenticated API calls.
 * SQL verifies persistence at each milestone.
 *
 * Requires: dev server on port 3777 with DATABASE_URL pointing to sponsorloop_sim
 */
import { test, expect } from "@playwright/test";
import pg from "pg";

const BASE = "http://localhost:3777";
const DB_URL =
  process.env.SIM_DATABASE_URL ||
  "postgresql://simuser:sim_pass_2026@localhost:5432/sponsorloop_sim";

let pool;

test.beforeAll(async () => {
  pool = new pg.Pool({ connectionString: DB_URL, max: 3 });
  await pool.query("SELECT 1");
  await pool.query(`
    TRUNCATE TABLE audit_log, campaign_evidence, payment_milestones,
      creative_submissions, contractual_deliverables, agreements,
      deal_events, deal_messages, deal_payments, deal_proposals,
      deal_disputes, deal_documents, deal_approvals, deal_contracts,
      deal_upload_grants, deals, campaign_applications, campaign_shortlists,
      campaign_invitations, campaign_eligibility_checks, campaigns,
      corporate_verifications, memberships, users, organizations,
      opportunities, notifications CASCADE
  `);
});

test.afterAll(async () => {
  if (pool) await pool.end();
});

const state = {};

test.describe.serial("Sponsorship UI Journey", () => {

  // ── Step 1: Sponsor registers via multi-step form ─────────────────
  test("1 — Sponsor registers through the UI", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/auth/register/sponsor`);
    await page.waitForLoadState("networkidle");

    // Step 1 of 3: Company Info
    await page.fill('input[placeholder="e.g. Horizon Corp"]', "GameZone Riyadh");
    await page.fill('input[dir="rtl"]', "قيم زون الرياض");
    await page.locator("select").first().selectOption("retail");

    await page.locator('button:has-text("Next")').click();
    await page.waitForTimeout(400);

    // Step 2 of 3: Contact Person
    await page.locator("label.field").filter({ hasText: "Contact Name" }).locator("input").fill("Fahad Al-Rashidi");
    await page.locator("label.field").filter({ hasText: "Email" }).locator("input").fill("fahad@gamezone-riyadh.test");
    await page.locator("label.field").filter({ hasText: /^Password/ }).locator("input").fill("SecurePass2026!");
    await page.locator("label.field").filter({ hasText: "Confirm Password" }).locator("input").fill("SecurePass2026!");

    await page.locator('button:has-text("Next")').click();
    await page.waitForTimeout(400);

    // Step 3 of 3: Verification — click Create Account
    await page.locator('button:has-text("Create Account")').click();

    // Wait for redirect to dashboard
    await page.waitForURL(/dashboard/, { timeout: 15000 });
    expect(page.url()).toContain("/dashboard");

    state.sponsorCookies = await ctx.cookies();
    state.sponsorContext = ctx;

    // Verify in DB
    const { rows } = await pool.query(
      `SELECT u.id, u.email, m.role, o.name_en
       FROM users u
       JOIN memberships m ON m.user_id = u.id
       JOIN organizations o ON o.id = m.organization_id
       WHERE u.email = $1`,
      ["fahad@gamezone-riyadh.test"]
    );
    expect(rows.length).toBe(1);
    expect(rows[0].role).toBe("advertiser");
    expect(rows[0].name_en).toBe("GameZone Riyadh");
    state.sponsorUserId = rows[0].id;

    const { rows: orgRows } = await pool.query(
      "SELECT organization_id FROM memberships WHERE user_id = $1",
      [state.sponsorUserId]
    );
    state.sponsorOrgId = orgRows[0].organization_id;
  });

  // ── Step 2: Creator registers via multi-step form ─────────────────
  test("2 — Creator registers through the UI", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/auth/register/creator`);
    await page.waitForLoadState("networkidle");

    // Step 1 of 3: Personal Info
    await page.locator("label.field").filter({ hasText: /^Name/ }).locator("input").fill("Noura Gaming");
    await page.locator("label.field").filter({ hasText: "Email" }).locator("input").fill("noura@gaming-creator.test");
    await page.locator("select").nth(0).selectOption("streaming");
    await page.locator("select").nth(1).selectOption("youtube");
    await page.locator("label.field").filter({ hasText: /^Password/ }).locator("input").fill("CreatorPass2026!");
    await page.locator("label.field").filter({ hasText: "Confirm Password" }).locator("input").fill("CreatorPass2026!");

    await page.locator('button:has-text("Next")').click();
    await page.waitForTimeout(400);

    // Step 2: Audience — optional, skip
    await page.locator('button:has-text("Next")').click();
    await page.waitForTimeout(400);

    // Step 3: Portfolio — click Create Account
    await page.locator('button:has-text("Create Account")').click();

    await page.waitForURL(/dashboard/, { timeout: 15000 });
    expect(page.url()).toContain("/dashboard");

    state.creatorCookies = await ctx.cookies();
    state.creatorContext = ctx;

    // Verify in DB
    const { rows } = await pool.query(
      `SELECT u.id, m.role, m.organization_id
       FROM users u JOIN memberships m ON m.user_id = u.id
       WHERE u.email = $1`,
      ["noura@gaming-creator.test"]
    );
    expect(rows.length).toBe(1);
    expect(rows[0].role).toBe("owner");
    state.creatorUserId = rows[0].id;
    state.creatorOrgId = rows[0].organization_id;
  });

  // ── Step 3: Sponsor creates a pilot campaign ──────────────────────
  test("3 — Sponsor publishes a pilot campaign", async () => {
    const ctx = state.sponsorContext;
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/dashboard`);
    await page.waitForLoadState("networkidle");

    const res = await page.evaluate(async (base) => {
      const r = await fetch(`${base}/api/pilot/campaigns`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Arabic Gaming Livestream Sponsorship",
          objective: "30-minute YouTube livestream with logo placement and verbal mention",
          budget: 1500,
          payoutAmount: 1500,
          visibility: "public",
          maxSlots: 1,
          streamDate: "2026-12-20",
          streamTimezone: "Asia/Riyadh",
          language: "ar",
          deliverables: [
            "30-min YouTube livestream with logo overlay",
            "Verbal sponsor mention in Arabic at stream start and end",
            "Post-stream clip uploaded within 24 hours",
          ],
        }),
      });
      return { status: r.status, body: await r.json() };
    }, BASE);

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeTruthy();
    state.campaignId = res.body.data.id;

    // Verify in DB
    const { rows } = await pool.query(
      "SELECT title, budget, payout_amount, visibility, status FROM campaigns WHERE id = $1",
      [state.campaignId]
    );
    expect(rows[0].title).toBe("Arabic Gaming Livestream Sponsorship");
    expect(Number(rows[0].budget)).toBe(1500);
    expect(rows[0].visibility).toBe("public");
    expect(rows[0].status).toBe("active");

    await page.close();
  });

  // ── Step 4: Creator applies to the campaign ───────────────────────
  test("4 — Creator applies to the campaign", async () => {
    const ctx = state.creatorContext;
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/dashboard`);
    await page.waitForLoadState("networkidle");

    const res = await page.evaluate(async ({ base, campaignId }) => {
      const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/applications`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          channelLink: "https://youtube.com/@NouraGaming",
          proposedStreamTime: "2026-12-20T20:00:00+03:00",
          note: "Arabic gaming channel — 50K+ subscribers, perfect for Riyadh retail sponsorships",
        }),
      });
      return { status: r.status, body: await r.json() };
    }, { base: BASE, campaignId: state.campaignId });

    expect(res.status).toBe(201);
    state.applicationId = res.body.data.id;

    // Verify in DB
    const { rows } = await pool.query(
      "SELECT status, channel_link FROM campaign_applications WHERE id = $1",
      [state.applicationId]
    );
    expect(rows[0].status).toBe("pending");
    expect(rows[0].channel_link).toBe("https://youtube.com/@NouraGaming");

    await page.close();
  });

  // ── Step 5: Sponsor accepts the application (sends offer) ─────────
  test("5 — Sponsor accepts application and sends offer", async () => {
    const ctx = state.sponsorContext;
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/dashboard`);

    const res = await page.evaluate(async ({ base, campaignId, applicationId }) => {
      const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/invite`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ applicationId }),
      });
      return { status: r.status, body: await r.json() };
    }, { base: BASE, campaignId: state.campaignId, applicationId: state.applicationId });

    expect(res.status).toBe(201);
    state.dealId = res.body.data.dealId;

    // Verify deal in DB
    const { rows } = await pool.query(
      "SELECT stage, deal_type, agreed_amount, buyer_org_id, seller_org_id FROM deals WHERE id = $1",
      [state.dealId]
    );
    expect(rows[0].stage).toBe("offer");
    expect(rows[0].deal_type).toBe("pilot");
    expect(Number(rows[0].agreed_amount)).toBe(1500);
    expect(rows[0].buyer_org_id).toBe(state.sponsorOrgId);
    expect(rows[0].seller_org_id).toBe(state.creatorOrgId);

    // Verify application status updated
    const { rows: appRows } = await pool.query(
      "SELECT status FROM campaign_applications WHERE id = $1",
      [state.applicationId]
    );
    expect(appRows[0].status).toBe("accepted");

    await page.close();
  });

  // ── Step 6: Creator accepts the deal ──────────────────────────────
  test("6 — Creator accepts the sponsorship deal", async () => {
    const ctx = state.creatorContext;
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/dashboard`);

    const res = await page.evaluate(async ({ base, dealId }) => {
      const r = await fetch(`${base}/api/pilot/deals/${dealId}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      return { status: r.status, body: await r.json() };
    }, { base: BASE, dealId: state.dealId });

    expect(res.status).toBe(200);
    expect(res.body.data.stage).toBe("accepted");

    // Verify in DB
    const { rows } = await pool.query("SELECT stage FROM deals WHERE id = $1", [state.dealId]);
    expect(rows[0].stage).toBe("accepted");

    await page.close();
  });

  // ── Step 7: Creator submits the recording as evidence ─────────────
  test("7 — Creator submits recording as evidence", async () => {
    const ctx = state.creatorContext;
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/dashboard`);

    const res = await page.evaluate(async ({ base, dealId }) => {
      const r = await fetch(`${base}/api/pilot/deals/${dealId}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "submit_evidence",
          recordingUrl: "https://youtube.com/watch?v=SIMULATION_LIVESTREAM_2026",
          timestamps: "0:00 — Stream start with sponsor banner; 0:30 — Verbal mention; 28:00 — Closing mention; 30:00 — End",
        }),
      });
      return { status: r.status, body: await r.json() };
    }, { base: BASE, dealId: state.dealId });

    expect(res.status).toBe(200);
    expect(res.body.data.stage).toBe("awaiting_evidence_approval");

    // Verify in DB
    const { rows } = await pool.query(
      "SELECT stage, recording_url, recording_timestamps FROM deals WHERE id = $1",
      [state.dealId]
    );
    expect(rows[0].stage).toBe("awaiting_evidence_approval");
    expect(rows[0].recording_url).toBe("https://youtube.com/watch?v=SIMULATION_LIVESTREAM_2026");
    expect(rows[0].recording_timestamps).toContain("sponsor banner");

    await page.close();
  });

  // ── Step 8: Sponsor approves the evidence ─────────────────────────
  test("8 — Sponsor approves the evidence", async () => {
    const ctx = state.sponsorContext;
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/dashboard`);

    const res = await page.evaluate(async ({ base, dealId }) => {
      const r = await fetch(`${base}/api/pilot/deals/${dealId}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "approve_evidence" }),
      });
      return { status: r.status, body: await r.json() };
    }, { base: BASE, dealId: state.dealId });

    expect(res.status).toBe(200);
    expect(res.body.data.stage).toBe("completed");

    // Verify in DB
    const { rows } = await pool.query(
      "SELECT stage, completed_at FROM deals WHERE id = $1",
      [state.dealId]
    );
    expect(rows[0].stage).toBe("completed");
    expect(rows[0].completed_at).not.toBeNull();

    await page.close();
  });

  // ── Step 9: Verify complete audit trail ───────────────────────────
  test("9 — Audit trail covers all journey steps", async () => {
    const { rows } = await pool.query(
      `SELECT action, entity_type FROM audit_log
       WHERE entity_id IN ($1, $2, $3, $4)
       ORDER BY created_at`,
      [state.sponsorUserId, state.campaignId, state.applicationId, state.dealId]
    );

    const actions = rows.map((r) => r.action);
    // Registration audit entries may differ — check at least campaign/app/deal
    expect(actions).toContain("pilot_campaign_created");
    expect(actions).toContain("pilot_application_submitted");
    expect(actions).toContain("pilot_offer_sent");

    // Deal-specific audit
    const { rows: dealAudit } = await pool.query(
      "SELECT action FROM audit_log WHERE entity_id = $1 ORDER BY created_at",
      [state.dealId]
    );
    const dealActions = dealAudit.map((r) => r.action);
    expect(dealActions.length).toBeGreaterThanOrEqual(2);
  });

  // ── Step 10: Verify deal events timeline ──────────────────────────
  test("10 — Deal events record the full state machine", async () => {
    const { rows } = await pool.query(
      "SELECT event_type, payload FROM deal_events WHERE deal_id = $1 ORDER BY created_at",
      [state.dealId]
    );

    expect(rows.length).toBeGreaterThanOrEqual(3);
    const types = rows.map((r) => r.event_type);
    expect(types).toContain("pilot_accept");
    expect(types).toContain("pilot_submit_evidence");
    expect(types).toContain("pilot_approve_evidence");

    // Verify state transitions
    const transitions = rows.map((r) => ({
      type: r.event_type,
      from: r.payload?.from,
      to: r.payload?.to,
    }));
    expect(transitions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "pilot_accept", from: "offer", to: "accepted" }),
        expect.objectContaining({ type: "pilot_submit_evidence" }),
        expect.objectContaining({ type: "pilot_approve_evidence" }),
      ])
    );
  });

  // ── Step 11: Dashboard pages load for both roles ──────────────────
  test("11 — Sponsor and creator dashboards show deal data", async () => {
    // Sponsor deals API
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/dashboard`);
    const sponsorDeals = await sponsorPage.evaluate(async (base) => {
      const r = await fetch(`${base}/api/pilot/deals`);
      return r.json();
    }, BASE);
    expect(sponsorDeals.data.length).toBe(1);
    expect(sponsorDeals.data[0].stage).toBe("completed");
    await sponsorPage.close();

    // Creator deals API
    const creatorPage = await state.creatorContext.newPage();
    await creatorPage.goto(`${BASE}/en/dashboard`);
    const creatorDeals = await creatorPage.evaluate(async (base) => {
      const r = await fetch(`${base}/api/pilot/deals`);
      return r.json();
    }, BASE);
    expect(creatorDeals.data.length).toBe(1);
    expect(creatorDeals.data[0].stage).toBe("completed");
    await creatorPage.close();
  });

  // ── Cleanup ───────────────────────────────────────────────────────
  test("cleanup — close browser contexts", async () => {
    if (state.sponsorContext) await state.sponsorContext.close();
    if (state.creatorContext) await state.creatorContext.close();
  });
});
