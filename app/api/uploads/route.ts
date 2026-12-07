import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pool, query } from "@/lib/db";
import { assertDealAccess } from "@/lib/operations";
import { matchesObjectMetadata, r2Config, signObject } from "@/lib/r2-documents";
import { limitRequest } from "@/lib/request-rate-limit";
import { getSession } from "@/lib/session";

const contentTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] as const;
const maxBytes = 10 * 1024 * 1024;
const validitySeconds = 600;

const uploadRequest = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("presign"),
    dealId: z.uuid(),
    category: z.enum(["proposal", "evidence", "logo"]),
    fileName: z.string().trim().min(1).max(255).regex(/^[^\/\\\x00-\x1f]+$/),
    contentType: z.enum(contentTypes),
    sizeBytes: z.number().int().min(1).max(maxBytes),
  }),
  z.object({ action: z.literal("complete"), dealId: z.uuid(), objectKey: z.string().min(1).max(180) }),
]);

type Grant = {
  category: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  expired: boolean;
  rejected_at: Date | null;
};

function error(code: string, status: number) {
  return NextResponse.json({ error: code }, { status });
}

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return error("authentication_required", 401);
  const parsed = uploadRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("invalid_upload_request", 400);

  const input = parsed.data;
  if (!pool) return error("object_storage_not_configured", 503);
  const isAdmin = user.role === "admin";
  if (!await assertDealAccess(input.dealId, user.organizationId, isAdmin)) return error("deal_not_found", 404);
  const limited = await limitRequest("upload:user", user.id, 20);
  if (limited) return limited;
  const storage = r2Config();
  if (!storage) return error("object_storage_not_configured", 503);

  if (input.action === "presign") {
    const key = `deals/${input.dealId}/${user.organizationId}/${input.category}/${randomUUID()}`;
    const headers = { "content-type": input.contentType, "if-none-match": "*" };
    await query(
      `INSERT INTO deal_upload_grants
        (object_key,deal_id,organization_id,user_id,category,file_name,content_type,size_bytes,expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '10 minutes')`,
      [key, input.dealId, user.organizationId, user.id, input.category, input.fileName, input.contentType, input.sizeBytes],
    );
    return NextResponse.json({
      uploadUrl: signObject(storage, "PUT", key, validitySeconds, headers),
      objectKey: key, method: "PUT", headers, expiresIn: validitySeconds,
    });
  }

  const key = input.objectKey;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [grant] } = await client.query<Grant>(
      `SELECT category,file_name,content_type,size_bytes,expires_at<=now() AS expired,rejected_at
       FROM deal_upload_grants
       WHERE object_key=$1 AND deal_id=$2 AND organization_id=$3 AND user_id=$4 FOR UPDATE`,
      [key, input.dealId, user.organizationId, user.id],
    );
    if (!grant || grant.rejected_at) {
      await client.query("ROLLBACK");
      return error("upload_grant_not_found", 404);
    }
    const { rows: [existing] } = await client.query("SELECT id FROM deal_documents WHERE object_key=$1", [key]);
    if (existing) {
      await client.query("COMMIT");
      return NextResponse.json({ data: existing });
    }
    if (grant.expired) {
      await client.query("ROLLBACK");
      return error("upload_grant_expired", 410);
    }

    const metadata = await fetch(signObject(storage, "HEAD", key, 30), { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!metadata.ok) {
      await client.query("ROLLBACK");
      return error("uploaded_object_unavailable", metadata.status === 404 ? 409 : 502);
    }
    if (!matchesObjectMetadata(metadata.headers, grant)) {
      const removed = await fetch(signObject(storage, "DELETE", key, 30), { method: "DELETE", signal: AbortSignal.timeout(5000) });
      if (!removed.ok && removed.status !== 404) throw new Error("Could not remove rejected upload");
      await client.query("UPDATE deal_upload_grants SET rejected_at=now() WHERE object_key=$1", [key]);
      await client.query("COMMIT");
      return error("object_metadata_mismatch", 422);
    }

    const { rows: [document] } = await client.query<{ id: string }>(
      `INSERT INTO deal_documents (deal_id,organization_id,category,object_key,file_name,content_type,size_bytes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [input.dealId, user.organizationId, grant.category, key, grant.file_name, grant.content_type, grant.size_bytes],
    );
    await client.query(
      `INSERT INTO audit_log (user_id,organization_id,action,entity_type,entity_id,after_state)
       VALUES ($1,$2,'document_uploaded','deal_document',$3,$4::jsonb)`,
      [user.id, user.organizationId, document.id, JSON.stringify({ dealId: input.dealId, category: grant.category, sizeBytes: grant.size_bytes })],
    );
    await client.query("COMMIT");
    return NextResponse.json({ data: document }, { status: 201 });
  } catch {
    await client.query("ROLLBACK");
    return error("upload_verification_unavailable", 502);
  } finally {
    client.release();
  }
}

export async function GET(request: Request) {
  const user = await getSession();
  if (!user) return error("authentication_required", 401);
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("documentId"));
  if (!id.success) return error("invalid_document_id", 400);
  if (!pool) return error("object_storage_not_configured", 503);

  const { rows: [document] } = await query<{ object_key: string }>(
    `SELECT doc.object_key FROM deal_documents doc
     JOIN deals d ON d.id=doc.deal_id
     JOIN deal_upload_grants g ON g.object_key=doc.object_key AND g.rejected_at IS NULL
     WHERE doc.id=$1 AND doc.status='uploaded'
       AND ($3::boolean OR d.buyer_org_id=$2 OR d.seller_org_id=$2)`,
    [id.data, user.organizationId, user.role === "admin"],
  );
  if (!document) return error("document_not_found", 404);
  const storage = r2Config();
  if (!storage) return error("object_storage_not_configured", 503);
  return NextResponse.redirect(signObject(storage, "GET", document.object_key, 60), {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
