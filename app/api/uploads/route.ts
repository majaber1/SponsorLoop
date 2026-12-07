import { limitRequest } from "@/lib/request-rate-limit";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { assertDealAccess } from "@/lib/operations";
import { query } from "@/lib/db";
const allowed = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]), keys = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"], sha = (v: string) => createHash("sha256").update(v).digest("hex"), hmac = (k: any, v: string, e?: any) => createHmac("sha256", k).update(v).digest(e), enc = (v: string) => encodeURIComponent(v).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
function sign(bucket: string, key: string) { const now = new Date(), stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "").slice(0, 15) + "Z", day = stamp.slice(0, 8), host = `${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, scope = `${day}/auto/s3/aws4_request`, p: Record<string, string> = { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${process.env.R2_ACCESS_KEY_ID}/${scope}`, "X-Amz-Date": stamp, "X-Amz-Expires": "600", "X-Amz-SignedHeaders": "host" }, q = Object.entries(p).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${enc(k)}=${enc(v)}`).join("&"), uri = `/${enc(bucket)}/${key.split("/").map(enc).join("/")}`, canon = ["PUT", uri, q, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n"), str = ["AWS4-HMAC-SHA256", stamp, scope, sha(canon)].join("\n"), dk = hmac(`AWS4${process.env.R2_SECRET_ACCESS_KEY}`, day), rk = hmac(dk, "auto"), sk = hmac(rk, "s3"), sig = hmac(hmac(sk, "aws4_request"), str, "hex"); return `https://${host}${uri}?${q}&X-Amz-Signature=${sig}`; }
export async function POST(req: Request) { const u = await getSession(); if (!u)
    return NextResponse.json({ error: "Authentication required" }, { status: 401 }); if (await limitRequest("upload:user", u.id, 20))
    return NextResponse.json({ error: "rate_limit_exceeded" }, { status: 429, headers: { "Retry-After": "60" } }); if (!keys.every(k => process.env[k]))
    return NextResponse.json({ error: "object_storage_not_configured", required: keys }, { status: 503 }); const b = await req.json(), dealId = String(b.dealId || ""); if (!await assertDealAccess(dealId, u.organizationId, u.role === "admin"))
    return NextResponse.json({ error: "Not authorized" }, { status: 404 }); if (b.action === "presign") {
    const size = Number(b.sizeBytes), type = String(b.contentType || "");
    if (!allowed.has(type) || !Number.isInteger(size) || size < 1 || size > 10485760)
        return NextResponse.json({ error: "invalid_file", allowed: [...allowed], maxBytes: 10485760 }, { status: 400 });
    const ext = type.includes("pdf") ? "pdf" : type.includes("word") ? "docx" : type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg", category = String(b.category || "proposal").replace(/[^a-z0-9_-]/gi, "").slice(0, 40), key = `deals/${dealId}/${u.organizationId}/${category}/${randomUUID()}.${ext}`;
    return NextResponse.json({ uploadUrl: sign(process.env.R2_BUCKET!, key), objectKey: key, expiresIn: 600, method: "PUT", headers: { "Content-Type": type } });
} if (b.action === "complete") {
    const key = String(b.objectKey || "");
    if (!key.startsWith(`deals/${dealId}/${u.organizationId}/`))
        return NextResponse.json({ error: "invalid_object_key" }, { status: 400 });
    const r = await query<any>("INSERT INTO deal_documents(deal_id,organization_id,category,object_key,file_name,content_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(object_key) DO UPDATE SET status='uploaded' RETURNING *", [dealId, u.organizationId, b.category || "proposal", key, b.fileName, b.contentType, b.sizeBytes]);
    return NextResponse.json({ data: r.rows[0] }, { status: 201 });
} return NextResponse.json({ error: "Invalid action" }, { status: 400 }); }
