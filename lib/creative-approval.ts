import { query } from "./db";

export type CreativeSubmission = {
  id: string;
  agreementId: string;
  deliverableId: string | null;
  submittedBy: string;
  contentType: "image" | "video" | "audio" | "script" | "post" | "banner" | "design" | "document" | "other";
  fileUrl: string;
  title: string;
  description: string | null;
  version: number;
  status: "draft" | "submitted" | "under_review" | "approved" | "revision_requested" | "rejected";
  reviewerId: string | null;
  reviewedAt: string | null;
  reviewComments: string | null;
  createdAt: string;
};

export type BrandGuideline = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  fileUrl: string | null;
  guidelineType: "logo" | "color" | "typography" | "messaging" | "prohibited" | "link" | "asset" | "requirement";
  active: boolean;
  createdAt: string;
};

function rowToSubmission(r: Record<string, unknown>): CreativeSubmission {
  return {
    id: r.id as string,
    agreementId: r.agreement_id as string,
    deliverableId: r.deliverable_id as string | null,
    submittedBy: r.submitted_by as string,
    contentType: r.content_type as CreativeSubmission["contentType"],
    fileUrl: r.file_url as string,
    title: r.title as string,
    description: r.description as string | null,
    version: Number(r.version_number),
    status: r.status as CreativeSubmission["status"],
    reviewerId: r.reviewer_id as string | null,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
    reviewComments: r.review_comments as string | null,
    createdAt: String(r.created_at),
  };
}

function rowToGuideline(r: Record<string, unknown>): BrandGuideline {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    name: r.name as string,
    description: r.description as string | null,
    fileUrl: r.file_url as string | null,
    guidelineType: r.guideline_type as BrandGuideline["guidelineType"],
    active: r.active as boolean,
    createdAt: String(r.created_at),
  };
}

export async function submitCreative(params: {
  agreementId: string;
  deliverableId?: string;
  submittedBy: string;
  contentType: CreativeSubmission["contentType"];
  fileUrl: string;
  title: string;
  description?: string;
}): Promise<CreativeSubmission> {
  const { rows: existing } = await query<{ max_version: string }>(
    `SELECT COALESCE(MAX(version_number), 0)::text AS max_version
     FROM creative_submissions
     WHERE agreement_id = $1 AND deliverable_id IS NOT DISTINCT FROM $2`,
    [params.agreementId, params.deliverableId ?? null],
  );
  const nextVersion = Number(existing[0]?.max_version ?? 0) + 1;

  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO creative_submissions
     (agreement_id, deliverable_id, submitted_by, content_type, file_url, title, description, version_number, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'submitted')
     RETURNING *`,
    [
      params.agreementId, params.deliverableId ?? null, params.submittedBy,
      params.contentType, params.fileUrl, params.title, params.description ?? null, nextVersion,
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
     SET status = $2, reviewer_id = $3, reviewed_at = now(), review_comments = $4, updated_at = now()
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
  name: string;
  guidelineType: BrandGuideline["guidelineType"];
  description?: string;
  fileUrl?: string;
}): Promise<BrandGuideline> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO brand_guidelines (organization_id, name, guideline_type, description, file_url)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [params.organizationId, params.name, params.guidelineType, params.description ?? null, params.fileUrl ?? null],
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
     ORDER BY version_number DESC LIMIT 1`,
    [deliverableId],
  );
  return rows[0] ? rowToSubmission(rows[0]) : null;
}
