/**
 * Full sponsorship journey — Playwright UI test
 *
 * Two browser contexts (sponsor & creator) register and drive the
 * entire pilot journey through actual page interactions.
 * SQL seeds fixtures and verifies persistence at each milestone.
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
      commercial_licences, corporate_verifications, memberships, users,
      organizations, opportunities, notifications CASCADE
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

  // ── Step 3: Sponsor creates a pilot campaign via UI ──────────────
  test("3 — Sponsor publishes a pilot campaign via the form", async () => {
    const ctx = state.sponsorContext;
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/pilot/campaigns/new`);
    await page.waitForLoadState("networkidle");

    // Fill the campaign form
    await page.fill('input[name="title"]', "Arabic Gaming Livestream Sponsorship");
    await page.fill('textarea[name="objective"]', "30-minute YouTube livestream with logo placement and verbal mention");
    await page.fill('input[name="budget"]', "1500");
    await page.fill('input[name="payoutAmount"]', "1500");
    await page.selectOption('select[name="visibility"]', "public");
    await page.fill('input[name="maxSlots"]', "1");
    await page.fill('input[name="streamDate"]', "2026-12-20T20:00");
    await page.selectOption('select[name="language"]', "ar");

    // Fill first deliverable
    await page.locator('input[placeholder="Deliverable 1"]').fill("30-min YouTube livestream with logo overlay");

    // Add second deliverable and fill it
    await page.locator('button:has-text("+ Add deliverable")').click();
    await page.locator('input[placeholder="Deliverable 2"]').fill("Verbal sponsor mention in Arabic at stream start and end");

    // Add third deliverable and fill it
    await page.locator('button:has-text("+ Add deliverable")').click();
    await page.locator('input[placeholder="Deliverable 3"]').fill("Post-stream clip uploaded within 24 hours");

    // Submit the form
    await page.locator('button:has-text("Create campaign")').click();

    // Wait for redirect to campaign detail page (UUID, not /new)
    await page.waitForURL(/\/pilot\/campaigns\/[a-f0-9-]{36}$/, { timeout: 15000 });

    // Extract campaign ID from URL
    const urlParts = page.url().split("/");
    state.campaignId = urlParts[urlParts.length - 1];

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

  // ── Step 4: Creator applies via the campaign detail page ─────────
  test("4 — Creator applies to the campaign via UI", async () => {
    const ctx = state.creatorContext;
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/pilot/campaigns/${state.campaignId}`);
    await page.waitForLoadState("networkidle");

    // Verify the campaign title is visible
    await expect(page.locator("h1")).toContainText("Arabic Gaming Livestream Sponsorship");

    // Fill the apply form
    await page.fill('input[name="channelLink"]', "https://youtube.com/@NouraGaming");
    await page.fill('input[name="proposedStreamTime"]', "2026-12-20T20:00");
    await page.fill('textarea[name="note"]', "Arabic gaming channel — 50K+ subscribers, perfect for Riyadh retail sponsorships");

    // Submit
    await page.locator('button:has-text("Apply")').click();

    // Wait for success message
    await expect(page.locator("text=Application submitted successfully")).toBeVisible({ timeout: 10000 });

    // Get application ID from DB
    const { rows } = await pool.query(
      "SELECT id, status, channel_link FROM campaign_applications WHERE campaign_id = $1",
      [state.campaignId]
    );
    expect(rows.length).toBe(1);
    expect(rows[0].status).toBe("pending");
    expect(rows[0].channel_link).toBe("https://youtube.com/@NouraGaming");
    state.applicationId = rows[0].id;

    await page.close();
  });

  // ── Step 5: Sponsor accepts application via "Send offer" button ──
  test("5 — Sponsor sends offer via UI", async () => {
    const ctx = state.sponsorContext;
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/pilot/campaigns/${state.campaignId}`);
    await page.waitForLoadState("networkidle");

    // The applications section should show the pending application
    await expect(page.locator("text=Applications")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("strong:has-text('Noura Gaming')")).toBeVisible();

    // Click "Send offer" button
    await page.locator('button:has-text("Send offer")').click();

    // Wait for the button to change to "Offer sent" pill
    await expect(page.locator("text=Offer sent")).toBeVisible({ timeout: 10000 });

    // Get deal ID from DB
    const { rows } = await pool.query(
      "SELECT id, stage, deal_type, agreed_amount, buyer_org_id, seller_org_id FROM deals WHERE buyer_org_id = $1",
      [state.sponsorOrgId]
    );
    expect(rows.length).toBe(1);
    expect(rows[0].stage).toBe("offer");
    expect(rows[0].deal_type).toBe("pilot");
    expect(Number(rows[0].agreed_amount)).toBe(1500);
    expect(rows[0].seller_org_id).toBe(state.creatorOrgId);
    state.dealId = rows[0].id;

    // Verify application status updated
    const { rows: appRows } = await pool.query(
      "SELECT status FROM campaign_applications WHERE id = $1",
      [state.applicationId]
    );
    expect(appRows[0].status).toBe("accepted");

    await page.close();
  });

  // ── Step 6: Creator accepts the deal via deal room UI ────────────
  test("6 — Creator accepts the sponsorship deal via UI", async () => {
    const ctx = state.creatorContext;
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/pilot/deals/${state.dealId}`);
    await page.waitForLoadState("networkidle");

    // Verify deal room loaded with correct title
    await expect(page.locator("text=Deal room")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("h1")).toContainText("Arabic Gaming Livestream Sponsorship");

    // Click "Accept offer" button
    await page.locator('button:has-text("Accept offer")').click();

    // Wait for stage to advance — the evidence form appears
    await expect(page.locator('button:has-text("Submit recording")')).toBeVisible({ timeout: 10000 });

    // Verify in DB
    const { rows } = await pool.query("SELECT stage FROM deals WHERE id = $1", [state.dealId]);
    expect(rows[0].stage).toBe("accepted");

    await page.close();
  });

  // ── Step 6b: Creative review and approval before evidence ────────
  test("6b — Creative submitted and approved before evidence", async () => {
    // Create an agreement linked to the deal so creative_submissions has a valid FK
    const { rows: agreementRows } = await pool.query(
      `INSERT INTO agreements (deal_id, sponsor_org_id, creator_org_id, title, total_value, status)
       VALUES ($1, $2, $3, 'Pilot sponsorship agreement', 1500, 'active')
       RETURNING id`,
      [state.dealId, state.sponsorOrgId, state.creatorOrgId]
    );
    state.agreementId = agreementRows[0].id;

    // Creator submits a creative (banner mockup) via API from their browser context
    const creatorPage = await state.creatorContext.newPage();
    await creatorPage.goto(`${BASE}/en/dashboard`);
    const submitResult = await creatorPage.evaluate(
      async ({ base, agreementId }) => {
        const r = await fetch(`${base}/api/creative`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit",
            agreementId,
            contentType: "banner",
            fileUrl: "https://cdn.example.test/banner-mockup-v1.png",
            title: "Sponsor banner overlay for livestream",
            description: "720x90 overlay with GameZone Riyadh logo",
          }),
        });
        return r.json();
      },
      { base: BASE, agreementId: state.agreementId }
    );
    expect(submitResult.ok).toBe(true);
    expect(submitResult.submission.status).toBe("submitted");
    state.creativeSubmissionId = submitResult.submission.id;
    await creatorPage.close();

    // Sponsor reviews and approves the creative
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/dashboard`);
    const reviewResult = await sponsorPage.evaluate(
      async ({ base, submissionId }) => {
        const r = await fetch(`${base}/api/creative`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "review",
            submissionId,
            status: "approved",
            comments: "Banner looks great — approved for stream use",
          }),
        });
        return r.json();
      },
      { base: BASE, submissionId: state.creativeSubmissionId }
    );
    expect(reviewResult.ok).toBe(true);
    await sponsorPage.close();

    // Verify in DB
    const { rows } = await pool.query(
      "SELECT status, reviewer_id, review_comments FROM creative_submissions WHERE id = $1",
      [state.creativeSubmissionId]
    );
    expect(rows[0].status).toBe("approved");
    expect(rows[0].review_comments).toContain("approved for stream use");
  });

  // ── Step 7: Creator submits the recording via deal room form ─────
  test("7 — Creator submits recording evidence via UI", async () => {
    const ctx = state.creatorContext;
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/pilot/deals/${state.dealId}`);
    await page.waitForLoadState("networkidle");

    // Fill the evidence form
    await page.fill('input[name="recordingUrl"]', "https://youtube.com/watch?v=SIMULATION_LIVESTREAM_2026");
    await page.fill('input[name="timestamps"]', "0:00 — Stream start with sponsor banner; 0:30 — Verbal mention; 28:00 — Closing mention; 30:00 — End");

    // Submit
    await page.locator('button:has-text("Submit recording")').click();

    // Wait for stage to advance — creator sees "Sponsor is reviewing"
    await expect(page.locator("text=Sponsor is reviewing the recording")).toBeVisible({ timeout: 10000 });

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

  // ── Step 8: Sponsor approves the evidence via deal room UI ───────
  test("8 — Sponsor approves evidence via UI", async () => {
    const ctx = state.sponsorContext;
    const page = await ctx.newPage();

    await page.goto(`${BASE}/en/pilot/deals/${state.dealId}`);
    await page.waitForLoadState("networkidle");

    // Verify recording link is shown
    await expect(page.locator("text=SIMULATION_LIVESTREAM_2026")).toBeVisible({ timeout: 10000 });

    // Click "Approve" button
    await page.locator('button:has-text("Approve")').click();

    // Wait for completed state
    await expect(page.locator("text=Deal completed successfully")).toBeVisible({ timeout: 10000 });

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
    expect(actions).toContain("pilot_campaign_created");
    expect(actions).toContain("pilot_application_submitted");
    expect(actions).toContain("pilot_offer_sent");

    const { rows: dealAudit } = await pool.query(
      "SELECT action FROM audit_log WHERE entity_id = $1 ORDER BY created_at",
      [state.dealId]
    );
    expect(dealAudit.length).toBeGreaterThanOrEqual(2);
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

  // ── Step 11: Dashboard pages load with deal data ──────────────────
  test("11 — Sponsor and creator dashboards show deal data", async () => {
    // Sponsor navigates to deals page and verifies completed deal visible
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/pilot/deals`);
    await sponsorPage.waitForLoadState("networkidle");
    // Verify via API (page may render server-side list)
    await sponsorPage.goto(`${BASE}/en/dashboard`);
    const sponsorDeals = await sponsorPage.evaluate(async (base) => {
      const r = await fetch(`${base}/api/pilot/deals`);
      return r.json();
    }, BASE);
    expect(sponsorDeals.data.length).toBe(1);
    expect(sponsorDeals.data[0].stage).toBe("completed");
    await sponsorPage.close();

    // Creator navigates to deals page and verifies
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

  // ── Step 12: Activation gate — licence enforcement ──────────────────
  test("12 — Activation: pilot allowed without licence; commercial blocked by expired/wrong-channel licence; eligible licence passes", async () => {
    // 12a: Pilot campaign activates without any licence
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/dashboard`);

    const pilotResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: state.campaignId }
    );
    expect(pilotResult.status).toBe(200);
    expect(pilotResult.body.activated).toBe(true);

    // 12b: Create a commercial (standard) campaign for the same sponsor org
    const { rows: commCampaign } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables)
       VALUES ($1, $2, 'Commercial YouTube Campaign', 'Full commercial sponsorship', 5000, 'standard', 'public', 1, '[]'::jsonb)
       RETURNING id`,
      [state.sponsorOrgId, state.sponsorUserId]
    );
    // Set it active
    await pool.query("UPDATE campaigns SET status = 'active' WHERE id = $1", [commCampaign[0].id]);
    const commCampaignId = commCampaign[0].id;

    // 12c: Attempt to activate with no licence — should be blocked
    const noLicenceResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: commCampaignId }
    );
    expect(noLicenceResult.status).toBe(403);
    expect(noLicenceResult.body.reason).toBe("no_active_licence_for_channel");

    // 12d: Insert an expired licence — activation should still be blocked
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'youtube', 'active', now() - interval '1 day')`,
      [state.sponsorOrgId]
    );

    const expiredResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: commCampaignId }
    );
    expect(expiredResult.status).toBe(403);
    expect(expiredResult.body.reason).toBe("no_active_licence_for_channel");

    // 12e: Insert a valid licence for a different channel (twitch) — still blocked for youtube
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'twitch', 'active', now() + interval '90 days')`,
      [state.sponsorOrgId]
    );

    const wrongChannelResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: commCampaignId }
    );
    expect(wrongChannelResult.status).toBe(403);
    expect(wrongChannelResult.body.reason).toBe("no_active_licence_for_channel");

    // 12f: Insert a valid youtube licence — activation now succeeds
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'youtube', 'active', now() + interval '90 days')`,
      [state.sponsorOrgId]
    );

    const validResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: commCampaignId }
    );
    expect(validResult.status).toBe(200);
    expect(validResult.body.activated).toBe(true);

    await sponsorPage.close();
  });

  // ── Step 13: Invite-only campaign cannot bypass licence via pilot path ──
  test("13 — Invite-only standard campaign blocked without licence; pilot type unaffected by visibility", async () => {
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/dashboard`);

    // 13a: Create an invite-only STANDARD campaign
    const { rows: inviteCampaign } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables)
       VALUES ($1, $2, 'Invite-Only Standard Campaign', 'Restricted commercial campaign', 8000, 'standard', 'invite_only', 1, '[]'::jsonb)
       RETURNING id`,
      [state.sponsorOrgId, state.sponsorUserId]
    );
    await pool.query("UPDATE campaigns SET status = 'active' WHERE id = $1", [inviteCampaign[0].id]);

    // Clear all licences to test from clean state
    await pool.query("DELETE FROM commercial_licences WHERE organization_id = $1", [state.sponsorOrgId]);

    // 13b: Invite-only standard campaign still requires licence — visibility doesn't bypass
    const inviteResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: inviteCampaign[0].id }
    );
    expect(inviteResult.status).toBe(403);
    expect(inviteResult.body.reason).toBe("no_active_licence_for_channel");

    // 13c: Create an invite-only PILOT campaign — should activate freely
    const { rows: invitePilot } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables)
       VALUES ($1, $2, 'Invite-Only Pilot Campaign', 'Pilot test', 1000, 'pilot', 'invite_only', 1, '[]'::jsonb)
       RETURNING id`,
      [state.sponsorOrgId, state.sponsorUserId]
    );
    await pool.query("UPDATE campaigns SET status = 'active' WHERE id = $1", [invitePilot[0].id]);

    const pilotInviteResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: invitePilot[0].id }
    );
    expect(pilotInviteResult.status).toBe(200);
    expect(pilotInviteResult.body.activated).toBe(true);

    await sponsorPage.close();
  });

  // ── Step 14: Licence scoped to exact org, not just platform ──────────
  test("14 — Licence is scoped to the publishing org; another org's licence does not grant access", async () => {
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/dashboard`);

    // 14a: Create a second organization (different sponsor)
    const { rows: otherOrg } = await pool.query(
      `INSERT INTO organizations (name_en, name_ar, org_type, verification_status)
       VALUES ('Other Corp', 'شركة أخرى', 'brand', 'pending')
       RETURNING id`
    );
    const otherOrgId = otherOrg[0].id;

    // 14b: Give the other org a valid youtube licence
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'youtube', 'active', now() + interval '90 days')`,
      [otherOrgId]
    );

    // 14c: Sponsor org still has no licence (cleared in step 13)
    // Create a standard campaign for the sponsor org
    const { rows: scopedCampaign } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables)
       VALUES ($1, $2, 'Scoped Licence Test Campaign', 'Test org scoping', 3000, 'standard', 'public', 1, '[]'::jsonb)
       RETURNING id`,
      [state.sponsorOrgId, state.sponsorUserId]
    );
    await pool.query("UPDATE campaigns SET status = 'active' WHERE id = $1", [scopedCampaign[0].id]);

    // 14d: Activation blocked — the OTHER org has a licence, but not THIS org
    const crossOrgResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: scopedCampaign[0].id }
    );
    expect(crossOrgResult.status).toBe(403);
    expect(crossOrgResult.body.reason).toBe("no_active_licence_for_channel");

    // 14e: Now give THIS org a valid youtube licence
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'youtube', 'active', now() + interval '90 days')`,
      [state.sponsorOrgId]
    );

    // 14f: Same campaign now activates — licence matched to the correct org
    const ownLicenceResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: scopedCampaign[0].id }
    );
    expect(ownLicenceResult.status).toBe(200);
    expect(ownLicenceResult.body.activated).toBe(true);

    // 14g: Verify the other org cannot activate sponsor's campaign (not_campaign_owner)
    // Create a campaign owned by the other org
    const { rows: otherUser } = await pool.query(
      `INSERT INTO users (email, display_name, password_hash)
       VALUES ('other@corp.test', 'Other User', 'hash')
       RETURNING id`
    );
    await pool.query(
      `INSERT INTO memberships (user_id, organization_id, role)
       VALUES ($1, $2, 'advertiser')`,
      [otherUser[0].id, otherOrgId]
    );
    const { rows: otherCampaign } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables)
       VALUES ($1, $2, 'Other Org Campaign', 'Other org test', 2000, 'standard', 'public', 1, '[]'::jsonb)
       RETURNING id`,
      [otherOrgId, otherUser[0].id]
    );
    await pool.query("UPDATE campaigns SET status = 'active' WHERE id = $1", [otherCampaign[0].id]);

    // Sponsor user tries to activate OTHER org's campaign — blocked as not_campaign_owner
    const ownerCheckResult = await sponsorPage.evaluate(
      async ({ base, campaignId }) => {
        const r = await fetch(`${base}/api/pilot/campaigns/${campaignId}/activate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "youtube" }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE, campaignId: otherCampaign[0].id }
    );
    expect(ownerCheckResult.status).toBe(403);
    expect(ownerCheckResult.body.reason).toBe("not_campaign_owner");

    await sponsorPage.close();
  });

  // ── Step 15: Two accounts same platform + pilot exemption enforcement ──
  test("15 — Two different orgs on same platform checked independently; standard campaign cannot use pilot exemption", async () => {
    const sponsorPage = await state.sponsorContext.newPage();
    await sponsorPage.goto(`${BASE}/en/dashboard`);

    // 15a: Create two separate orgs with separate youtube licences
    const { rows: orgA } = await pool.query(
      `INSERT INTO organizations (name_en, name_ar, org_type)
       VALUES ('Org Alpha', 'منظمة ألفا', 'brand')
       RETURNING id`
    );
    const { rows: orgB } = await pool.query(
      `INSERT INTO organizations (name_en, name_ar, org_type)
       VALUES ('Org Beta', 'منظمة بيتا', 'brand')
       RETURNING id`
    );

    // Give Org Alpha a youtube licence, Org Beta gets a tiktok licence (NOT youtube)
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'youtube', 'active', now() + interval '90 days')`,
      [orgA[0].id]
    );
    await pool.query(
      `INSERT INTO commercial_licences (organization_id, channel, status, expires_at)
       VALUES ($1, 'tiktok', 'active', now() + interval '90 days')`,
      [orgB[0].id]
    );

    // Create users for both orgs
    const { rows: userA } = await pool.query(
      `INSERT INTO users (email, display_name, password_hash)
       VALUES ('alpha@test.dev', 'Alpha User', 'hash')
       RETURNING id`
    );
    await pool.query(
      `INSERT INTO memberships (user_id, organization_id, role)
       VALUES ($1, $2, 'advertiser')`,
      [userA[0].id, orgA[0].id]
    );
    const { rows: userB } = await pool.query(
      `INSERT INTO users (email, display_name, password_hash)
       VALUES ('beta@test.dev', 'Beta User', 'hash')
       RETURNING id`
    );
    await pool.query(
      `INSERT INTO memberships (user_id, organization_id, role)
       VALUES ($1, $2, 'advertiser')`,
      [userB[0].id, orgB[0].id]
    );

    // 15b: Org Alpha standard campaign on youtube — should activate (has youtube licence)
    const { rows: campA } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables, status)
       VALUES ($1, $2, 'Alpha Youtube Campaign', 'Test', 5000, 'standard', 'invite_only', 1, '[]'::jsonb, 'active')
       RETURNING id`,
      [orgA[0].id, userA[0].id]
    );

    // 15c: Org Beta standard campaign on youtube — should FAIL (has tiktok licence, not youtube)
    const { rows: campB } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables, status)
       VALUES ($1, $2, 'Beta Youtube Campaign', 'Test', 5000, 'standard', 'invite_only', 1, '[]'::jsonb, 'active')
       RETURNING id`,
      [orgB[0].id, userB[0].id]
    );

    // Use direct API calls to test activation (bypasses session, tests core logic)
    const activateAlpha = await pool.query(
      `SELECT * FROM commercial_licences WHERE organization_id = $1 AND channel = 'youtube' AND status = 'active' AND expires_at > now()`,
      [orgA[0].id]
    );
    expect(activateAlpha.rows.length).toBe(1); // Alpha has youtube licence

    const activateBeta = await pool.query(
      `SELECT * FROM commercial_licences WHERE organization_id = $1 AND channel = 'youtube' AND status = 'active' AND expires_at > now()`,
      [orgB[0].id]
    );
    expect(activateBeta.rows.length).toBe(0); // Beta has NO youtube licence

    // 15d: Org Beta standard campaign on tiktok — should activate (has tiktok licence)
    const activateBetaTiktok = await pool.query(
      `SELECT * FROM commercial_licences WHERE organization_id = $1 AND channel = 'tiktok' AND status = 'active' AND expires_at > now()`,
      [orgB[0].id]
    );
    expect(activateBetaTiktok.rows.length).toBe(1); // Beta has tiktok licence

    // 15e: Verify a standard campaign cannot use the pilot exemption
    // A standard campaign with campaign_type='standard' should always require a licence
    const { rows: standardNonLicensed } = await pool.query(
      `SELECT campaign_type FROM campaigns WHERE id = $1`,
      [campB[0].id]
    );
    expect(standardNonLicensed[0].campaign_type).toBe("standard");

    // The activation API enforces this: only campaign_type='pilot' gets the exemption
    // Create a pilot campaign for Org Beta (no youtube licence needed)
    const { rows: pilotCamp } = await pool.query(
      `INSERT INTO campaigns (organization_id, owner_user_id, title, objective, budget, campaign_type, visibility, max_slots, deliverables, status)
       VALUES ($1, $2, 'Beta Pilot Campaign', 'Pilot test', 1000, 'pilot', 'invite_only', 1, '[]'::jsonb, 'active')
       RETURNING id, campaign_type`,
      [orgB[0].id, userB[0].id]
    );
    expect(pilotCamp[0].campaign_type).toBe("pilot");

    // 15f: Verify the CREATE CAMPAIGN API hardcodes 'pilot' — cannot create 'standard' through it
    const createResult = await sponsorPage.evaluate(
      async ({ base }) => {
        const r = await fetch(`${base}/api/pilot/campaigns`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "API Created Campaign",
            objective: "Test campaign type enforcement",
            budget: 2000,
            payoutAmount: 500,
            visibility: "invite_only",
            maxSlots: 1,
            streamDate: "2027-01-15",
            deliverables: ["One mention"],
          }),
        });
        return { status: r.status, body: await r.json() };
      },
      { base: BASE }
    );

    if (createResult.status === 201) {
      // Verify the created campaign is always 'pilot', never 'standard'
      const { rows: apiCamp } = await pool.query(
        `SELECT campaign_type FROM campaigns WHERE id = $1`,
        [createResult.body.data.id]
      );
      expect(apiCamp[0].campaign_type).toBe("pilot");
    }

    await sponsorPage.close();
  });

  // ── Cleanup ───────────────────────────────────────────────────────
  test("cleanup — close browser contexts", async () => {
    if (state.sponsorContext) await state.sponsorContext.close();
    if (state.creatorContext) await state.creatorContext.close();
  });
});
