import assert from "node:assert/strict";
import { matchesObjectMetadata, signObject } from "../lib/r2-documents.ts";

const expected = { content_type: "image/png", size_bytes: 12 };
assert(matchesObjectMetadata(new Headers({ "content-type": "image/png", "content-length": "12" }), expected));
assert(!matchesObjectMetadata(new Headers({ "content-type": "image/jpeg", "content-length": "12" }), expected));
assert(!matchesObjectMetadata(new Headers({ "content-type": "image/png", "content-length": "13" }), expected));
assert(!matchesObjectMetadata(new Headers({ "content-type": "image/png" }), expected));

const config = { accountId: "fixture", accessKey: "fixture", secretKey: "fixture", bucket: "private" };
const sample = new Date("2026-12-07T00:00:00Z");
const url = new URL(signObject(config, "PUT", "deals/example test", 600, {
  "content-type": "image/png", "if-none-match": "*",
}, sample));
assert.equal(url.pathname, "/private/deals/example%20test");
assert.equal(url.searchParams.get("X-Amz-Date"), "20261207T000000Z");
assert.equal(url.searchParams.get("X-Amz-SignedHeaders"), "content-type;host;if-none-match");
assert.match(url.searchParams.get("X-Amz-Signature"), /^[a-f0-9]{64}$/);
const download = new URL(signObject(config, "GET", "deals/example test", 60, {}, sample));
assert.equal(download.searchParams.get("X-Amz-Expires"), "60");
assert.notEqual(url.searchParams.get("X-Amz-Signature"), download.searchParams.get("X-Amz-Signature"));
console.log("PASS: R2 URL scopes and expiry, exact metadata match, wrong type, wrong size, missing size");
