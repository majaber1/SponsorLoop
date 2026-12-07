import assert from "node:assert/strict";

const base = new URL(process.env.QA_URL ?? "http://127.0.0.1:3219");
assert(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Run this write test against a local test server only");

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

assert.match((await request("/ar")).content, /lang="ar" dir="rtl"/);
assert.match((await request("/en")).content, /lang="en" dir="ltr"/);
const health = (await request("/api/health")).content;
assert.equal(health.status, "ok");
const testRun = Date.now();

async function register(role) {
  const account = await request("/api/auth/sign-up", {
    status: 201,
    body: { email: `qa-${role}-${testRun}@example.test`, password: `LocalOnly-${testRun}!`, name: `QA ${role}`, organizationName: `QA ${role} ${testRun}`, role },
  });
  assert(account.cookie);
  return account.cookie;
}

const [owner, sponsor] = await Promise.all([register("owner"), register("advertiser")]);
if (health.database === "connected") {
  await request("/api/campaigns", { body: { title: "Wrong role", objective: "awareness", budget: 1000 }, cookie: owner, status: 403 });
}
const { data: opportunity } = (await request("/api/opportunities", {
  status: 201, cookie: owner,
  body: { titleAr: "فعالية اختبار الرعاية", titleEn: "QA Sponsorship Event", category: "events", city: "Riyadh", startingPrice: 45000, estimatedReach: 4000, audience: ["technology"], formats: ["event"] },
})).content;
assert(opportunity.id);

const campaignInput = { title: "QA Sponsor Campaign", objective: "awareness", city: "Riyadh", audience: ["technology"], budget: 45000, startsOn: "2027-01-01", endsOn: "2027-01-31" };
await request("/api/campaigns", { body: { ...campaignInput, endsOn: "2026-12-31" }, cookie: sponsor, status: 400 });
const { data: campaign } = (await request("/api/campaigns", { body: campaignInput, cookie: sponsor, status: 201 })).content;

await request("/api/match", { body: { ...campaignInput, budget: 0 }, status: 400 });
const { data: tooLow } = (await request("/api/match", { body: { ...campaignInput, budget: 1 } })).content;
assert.deepEqual(tooLow, []);
const { data: matches } = (await request("/api/match", { body: campaignInput })).content;
assert(matches.every(match => match.opportunity.startingPrice <= campaignInput.budget));
assert(matches.some(match => match.opportunity.id === opportunity.id));

const offer = { opportunityId: opportunity.id, campaignId: campaign.id, amount: 45000 };
await request("/api/deals", { body: { ...offer, amount: 45001 }, cookie: sponsor, status: 422 });
await request("/api/deals", { body: { ...offer, campaignId: "missing" }, cookie: sponsor, status: 404 });
const submissions = await Promise.all([1, 2].map(() => request("/api/deals", { body: offer, cookie: sponsor, status: 201 })));
const { data: deal } = submissions[0].content;
assert.equal(submissions[1].content.data.id, deal.id);
assert.equal(deal.stage, "offer_submitted");
assert.equal(deal.campaignId ?? deal.campaign_id, campaign.id);
assert.match((await request(`/ar/deals/${deal.id}`, { cookie: owner })).content, /تم إرسال العرض/);

const message = "شكرًا على العرض. نرغب بمراجعة الجدول الزمني.";
const { data: reply } = (await request(`/api/deals/${deal.id}/messages`, { body: { message, senderRole: "buyer" }, cookie: owner, status: 201 })).content;
assert.equal(reply.senderRole, "seller");
const { data: sharedMessages } = (await request(`/api/deals/${deal.id}/messages`, { cookie: sponsor })).content;
assert(sharedMessages.some(item => item.message === message));

const decisionPath = `/api/deals/${deal.id}/offer-reply`;
const decision = { decision: "changes_requested" };
await request(decisionPath, { body: decision, cookie: sponsor, status: 404 });
assert.equal((await request(decisionPath, { body: decision, cookie: owner })).content.data, decision.decision);
assert.equal((await request(decisionPath, { body: { decision: "accepted" }, cookie: owner })).content.data, decision.decision);
assert.match((await request(`/en/deals/${deal.id}`, { cookie: sponsor })).content, /The opportunity owner requested changes/);
if (health.database === "connected") {
  const { data: ownerNotices } = (await request("/api/notifications", { cookie: owner })).content;
  const { data: sponsorNotices } = (await request("/api/notifications", { cookie: sponsor })).content;
  assert.equal(ownerNotices.filter(item => item.link === `/deals/${deal.id}`).length, 1);
  assert.equal(sponsorNotices.filter(item => item.link === `/deals/${deal.id}`).length, 1);
  const thirdParty = await register("agency");
  await request(`/en/deals/${deal.id}`, { cookie: thirdParty, status: 404 });
  await request(`/api/deals/${deal.id}/messages`, { cookie: thirdParty, status: 404 });
  await request(`/api/deals/${deal.id}/operations`, { cookie: thirdParty, status: 404 });
  const stagePath = `/api/deals/${deal.id}`;
  for (const stage of ["milestone_approved", "completed"]) {
    await request(stagePath, { method: "PATCH", body: { stage }, cookie: owner, status: 409 });
  }
  await request(stagePath, { method: "PATCH", body: { stage: "milestone_approved" }, cookie: sponsor, status: 409 });
  await request(stagePath, { method: "PATCH", body: { stage: "rights_holder_review" }, cookie: thirdParty, status: 404 });
  await request(stagePath, { method: "PATCH", body: { stage: "rights_holder_review" }, cookie: owner });
  const renewed = await request("/api/auth/sign-in", {
    body: { email: `qa-advertiser-${testRun}@example.test`, password: `LocalOnly-${testRun}!` },
  });
  assert(renewed.cookie);
  assert.match((await request(`/en/deals/${deal.id}`, { cookie: renewed.cookie })).content, /The opportunity owner requested changes/);
  await request("/api/auth/sign-out", { method: "POST", cookie: renewed.cookie });
  await request("/api/deals", { cookie: renewed.cookie, status: 401 });
  assert((await request("/api/deals", { cookie: sponsor })).content.data.some(item => item.id === deal.id));

  const wrongPassword = { email: `rate-test-${testRun}@example.test`, password: "InvalidTestOnly!" };
  for (let attempt = 0; attempt < 12; attempt++) {
    await request("/api/auth/sign-in", { body: wrongPassword, status: 401 });
  }
  await request("/api/auth/sign-in", { body: wrongPassword, status: 429 });

  // Verify tenant isolation on reviews and offer-reply
  await request(`/api/deals/${deal.id}/reviews`, { cookie: thirdParty, status: 404 });
  await request(`/api/deals/${deal.id}/offer-reply`, { body: { decision: "accepted" }, cookie: thirdParty, status: 404 });
}

for (const [decision, status] of [
  ["accepted", "The opportunity owner accepted"],
  ["declined", "The opportunity owner declined"],
]) {
  const { data: extraCampaign } = (await request("/api/campaigns", {
    body: { ...campaignInput, title: `QA decision: ${decision}` }, cookie: sponsor, status: 201,
  })).content;
  const { data: extraDeal } = (await request("/api/deals", {
    body: { ...offer, campaignId: extraCampaign.id }, cookie: sponsor, status: 201,
  })).content;
  const posted = await request(`/api/deals/${extraDeal.id}/offer-reply`, { body: { decision }, cookie: owner });
  assert.equal(posted.content.data, decision);
  assert((await request(`/en/deals/${extraDeal.id}`, { cookie: sponsor })).content.includes(status));
}

console.log(`PASS: bilingual pages, campaign dates, matching budget, duplicate submission, messages, tenant isolation and all offer decisions (${health.database})`);
