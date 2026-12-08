import { query } from "./db";

export type CreativeSubmission = {
  id: string;
  agreementId: string;
  deliverableId: string | null;
  submittedBy: string;
  assetType: "image" | "video" | "audio" | "script" | "social_post" | "banner" | "design" | "other";
  assetUrl: string;
  title: string;
  description: string | null;
  version: number;
  status: "submitted" | "in_review" | "approved" | "rejected" | "revision_requested";
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewComments: string | null;
  createdAt: string;
};

export type BrandGuideline = {
  id: string;
  organizationId: string;
  title: string;
  documentUrl: string;
  guidelineType: "logo" | "brand_book" | "messaging" | "prohibited" | "approved_assets" | "other";
  notes: string | null;
  createdAt: string;
};

function rowToSubmission(r: Record<string, unknown>): CreativeSubmission {
  return {
    id: r.id as string,
    agreementId: r.agreement_id as string,
    deliverableId: r.deliverable_id as string | null,
    submittedBy: r.submitted_by as string,
    assetType: r.asset_type as CreativeSubmission["assetType"],
    assetUrl: r.asset_url as string,
    title: r.title as string,
    description: r.description as string | null,
    version: Number(r.version),
    status: r.status as CreativeSubmission["status"],
    reviewedBy: r.reviewed_by as string | null,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
    reviewComments: r.review_comments as string | null,
    createdAt: String(r.created_at),
  };
}

function rowToGuideline(r: Record<string, unknown>): BrandGuideline {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    title: r.title as string,
    documentUrl: r.document_url as string,
    guidelineType: r.guideline_type as BrandGuideline["guidelineType"],
    notes: r.notes as string | null,
    createdAt: String(r.created_at),
  };
}

export async function submitCreative(params: {
  agreementId: string;
  deliverableId?: string;
  submittedBy: string;
  assetType: CreativeSubmission["assetType"];
  assetUrl: string;
  title: string;
  description?: string;
}): Promise<CreativeSubmission> {
  const { rows: existing } = await query<{ max_version: string }>(
    `SELECT COALESCE(MAX(version), 0)::text AS max_version
     FROM creative_submissions
     WHERE agreement_id = $1 AND deliverable_id IS NOT DISTINCT FROM $2`,
    [params.agreementId, params.deliverableId ?? null],
  );
  const nextVersion = Number(existing[0]?.max_version ?? 0) + 1;

  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO creative_submissions
     (agreement_id, deliverable_id, submitted_by, asset_type, asset_url, title, description, version)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      params.agreementId, params.deliverableId ?? null, params.submittedBy,
      params.assetType, params.assetUrl, params.title, params.description ?? null, nextVersion,
    ],
  );
  return rowToSubmission(rows[0]);
}

export async function reviewCreative(
  submissionId: string,
  status: "approved" | "rejected" | "revision_requested",
  reviewerId: string,
  comments?: string,
): Promise<CreativeSubmission> {
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE creative_submissions
     SET status = $2, reviewed_by = $3, reviewed_at = now(), review_comments = $4
     WHERE id = $1 RETURNING *`,
    [submissionId, status, reviewerId, comments ?? null],
  );
  return rowToSubmission(rows[0]);
}

export async function getSubmission(id: string): Promise<CreativeSubmission | null> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM creative_submissions WHERE id = $1",
    [id],
  );
  return rows[0] ? rowToSubmission(rows[0]) : null;
}

export async function listSubmissions(agreementId: string): Promise<CreativeSubmission[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM creative_submissions WHERE agreement_id = $1 ORDER BY created_at DESC",
    [agreementId],
  );
  return rows.map(rowToSubmission);
}

export async function uploadBrandGuideline(params: {
  organizationId: string;
  title: string;
  documentUrl: string;
  guidelineType: BrandGuideline["guidelineType"];
  notes?: string;
}): Promise<BrandGuideline> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO brand_guidelines (organization_id, title, document_url, guideline_type, notes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [params.organizationId, params.title, params.documentUrl, params.guidelineType, params.notes ?? null],
  );
  return rowToGuideline(rows[0]);
}

export async function listBrandGuidelines(organizationId: string): Promise<BrandGuideline[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM brand_guidelines WHERE organization_id = $1 ORDER BY created_at DESC",
    [organizationId],
  );
  return rows.map(rowToGuideline);
}

export async function getLatestApprovedVersion(deliverableId: string): Promise<CreativeSubmission | null> {
  const { rows } = await query<Record<string, unknown>>(
    `SELECT * FROM creative_submissions
     WHERE deliverable_id = $1 AND status = 'approved'
     ORDER BY version DESC LIMIT 1`,
    [deliverableId],
  );
  return rows[0] ? rowToSubmission(rows[0]) : null;
}
