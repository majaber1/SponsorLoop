import assert from "node:assert/strict";

const base = new URL(process.env.QA_URL ?? "http://127.0.0.1:3230");
assert.equal(base.hostname, "127.0.0.1");
const run = Date.now();

async function call(path, { body, cookie, status = 200 } = {}) {
  const response = await fetch(new URL(path, base), {
    method: body ? "POST" : "GET",
    redirect: "manual",
    headers: { ...(cookie && { cookie }), ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const raw = await response.text();
  assert.equal(response.status, status, `${path}: ${raw.slice(0, 300)}`);
  return {
    data: response.headers.get("content-type")?.includes("json") ? JSON.parse(raw) : null,
    cookie: response.headers.get("set-cookie")?.split(";")[0],
    location: response.headers.get("location"),
  };
}

const register = role => call("/api/auth/sign-up", { status: 201, body: {
  name: "Upload QA", email: `qa-upload-${role}-${run}@example.test`,
  password: "LocalUploadQA!", organizationName: "Upload QA " + role, role,
} });
const [{ cookie: owner }, { cookie: buyer }, { cookie: outsider }] =
  await Promise.all(["owner", "advertiser", "agency"].map(register));
const { data: { data: opportunity } } = await call("/api/opportunities", { cookie: owner, status: 201, body: {
  titleAr: "فرصة اختبار الرفع", titleEn: "Upload QA", category: "events", city: "Riyadh", startingPrice: 1000, estimatedReach: 0,
} });
const { data: { data: deal } } = await call("/api/deals", {
  cookie: buyer, status: 201, body: { opportunityId: opportunity.id },
});
const metadata = { action: "presign", dealId: deal.id, fileName: "evidence.png", contentType: "image/png", sizeBytes: 12 };
await call("/api/uploads", { cookie: outsider, status: 404, body: { ...metadata, category: "proposal" } });
for (const category of ["evidence", "logo"]) {
  const { data: grant } = await call("/api/uploads", { cookie: owner, body: { ...metadata, category } });
  const complete = { action: "complete", dealId: deal.id, objectKey: grant.objectKey };
  await call("/api/uploads", { cookie: owner, status: 422, body: complete });
  await call("/api/uploads", { cookie: owner, status: 404, body: complete });
}

const { data: grant } = await call("/api/uploads", { cookie: owner, body: { ...metadata, category: "proposal" } });
assert.equal(grant.headers["if-none-match"], "*");
const complete = { action: "complete", dealId: deal.id, objectKey: grant.objectKey };
await call("/api/uploads", { cookie: buyer, status: 404, body: complete });
const { data: { data: document } } = await call("/api/uploads", { cookie: owner, status: 201, body: complete });
const { data: { data: retried } } = await call("/api/uploads", { cookie: owner, body: complete });
assert.equal(retried.id, document.id);
const downloadPath = `/api/uploads?documentId=${document.id}`;
await call(downloadPath, { cookie: outsider, status: 404 });
const download = await call(downloadPath, { cookie: buyer, status: 307 });
assert.equal(new URL(download.location).searchParams.get("X-Amz-Expires"), "60");
const { data: { data: ops } } = await call(`/api/deals/${deal.id}/operations`, { cookie: buyer });
assert.deepEqual(ops.documents.map(item => item.id), [document.id]);
console.log("PASS: mocked R2 + PostgreSQL reject wrong size/type, isolate tenant, download privately, deduplicate completion");
