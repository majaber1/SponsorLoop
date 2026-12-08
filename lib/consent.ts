import { query } from "./db";

export type ConsentType =
  | "terms_of_service"
  | "privacy_notice"
  | "marketing"
  | "email"
  | "whatsapp"
  | "profile_publication"
  | "brand_usage"
  | "logo_usage"
  | "campaign_participation"
  | "contract_acceptance";

export type ConsentRecord = {
  id: string;
  organizationId: string;
  consentType: ConsentType;
  granted: boolean;
  grantedBy: string;
  grantedAt: string;
  withdrawnAt: string | null;
  withdrawnBy: string | null;
  policyVersion: string;
  scope: string | null;
  evidence: string | null;
};

export type PublicationApproval = {
  id: string;
  organizationId: string;
  approvedBy: string;
  approvedAt: string;
  profileVersion: string;
  brandAssetsApproved: boolean;
  logoApproved: boolean;
  revokedAt: string | null;
  revokedBy: string | null;
  revokeReason: string | null;
};

export type CorporateVerification = {
  id: string;
  organizationId: string;
  verifiedEmail: boolean;
  registrationNumber: string | null;
  representativeName: string;
  representativeTitle: string | null;
  documentUrls: string[];
  status: "pending" | "approved" | "rejected";
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  submittedAt: string;
};

function rowToConsent(r: Record<string, unknown>): ConsentRecord {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    consentType: r.consent_type as ConsentType,
    granted: r.granted as boolean,
    grantedBy: r.granted_by as string,
    grantedAt: String(r.granted_at),
    withdrawnAt: r.withdrawn_at ? String(r.withdrawn_at) : null,
    withdrawnBy: r.withdrawn_by as string | null,
    policyVersion: r.policy_version as string,
    scope: r.scope as string | null,
    evidence: r.evidence as string | null,
  };
}

function rowToApproval(r: Record<string, unknown>): PublicationApproval {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    approvedBy: r.approved_by as string,
    approvedAt: String(r.approved_at),
    profileVersion: r.profile_version as string,
    brandAssetsApproved: r.brand_assets_approved as boolean,
    logoApproved: r.logo_approved as boolean,
    revokedAt: r.revoked_at ? String(r.revoked_at) : null,
    revokedBy: r.revoked_by as string | null,
    revokeReason: r.revoke_reason as string | null,
  };
}

function rowToVerification(r: Record<string, unknown>): CorporateVerification {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    verifiedEmail: r.verified_email as boolean,
    registrationNumber: r.registration_number as string | null,
    representativeName: r.representative_name as string,
    representativeTitle: r.representative_title as string | null,
    documentUrls: (r.document_urls as string[]) ?? [],
    status: r.status as CorporateVerification["status"],
    reviewedBy: r.reviewed_by as string | null,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
    reviewNotes: r.review_notes as string | null,
    submittedAt: String(r.submitted_at),
  };
}

export async function grantConsent(params: {
  organizationId: string;
  consentType: ConsentType;
  grantedBy: string;
  policyVersion: string;
  scope?: string;
  evidence?: string;
}): Promise<ConsentRecord> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO consent_records (organization_id, consent_type, granted, granted_by, policy_version, scope, evidence)
     VALUES ($1, $2, true, $3, $4, $5, $6)
     RETURNING *`,
    [params.organizationId, params.consentType, params.grantedBy, params.policyVersion, params.scope ?? null, params.evidence ?? null],
  );
  return rowToConsent(rows[0]);
}

export async function withdrawConsent(
  organizationId: string,
  consentType: ConsentType,
  withdrawnBy: string,
): Promise<void> {
  await query(
    `UPDATE consent_records
     SET granted = false, withdrawn_at = now(), withdrawn_by = $3
     WHERE organization_id = $1 AND consent_type = $2 AND granted = true`,
    [organizationId, consentType, withdrawnBy],
  );

  if (consentType === "profile_publication") {
    await query(
      `UPDATE publication_approvals
       SET revoked_at = now(), revoked_by = $2, revoke_reason = 'Publication consent withdrawn'
       WHERE organization_id = $1 AND revoked_at IS NULL`,
      [organizationId, withdrawnBy],
    );
  }

  if (consentType === "marketing") {
    await withdrawConsent(organizationId, "email", withdrawnBy);
    await withdrawConsent(organizationId, "whatsapp", withdrawnBy);
  }
}

export async function hasConsent(organizationId: string, consentType: ConsentType): Promise<boolean> {
  const { rows } = await query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM consent_records
       WHERE organization_id = $1 AND consent_type = $2 AND granted = true
     ) AS exists`,
    [organizationId, consentType],
  );
  return rows[0]?.exists ?? false;
}

export async function listConsents(organizationId: string): Promise<ConsentRecord[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM consent_records WHERE organization_id = $1 ORDER BY granted_at DESC",
    [organizationId],
  );
  return rows.map(rowToConsent);
}

export async function approvePublication(params: {
  organizationId: string;
  approvedBy: string;
  profileVersion: string;
  brandAssetsApproved?: boolean;
  logoApproved?: boolean;
}): Promise<PublicationApproval> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO publication_approvals (organization_id, approved_by, profile_version, brand_assets_approved, logo_approved)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [params.organizationId, params.approvedBy, params.profileVersion, params.brandAssetsApproved ?? false, params.logoApproved ?? false],
  );
  return rowToApproval(rows[0]);
}

export async function revokePublication(approvalId: string, revokedBy: string, reason: string): Promise<void> {
  await query(
    "UPDATE publication_approvals SET revoked_at = now(), revoked_by = $2, revoke_reason = $3 WHERE id = $1",
    [approvalId, revokedBy, reason],
  );
}

export async function isPublicationApproved(organizationId: string): Promise<boolean> {
  const { rows } = await query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM publication_approvals
       WHERE organization_id = $1 AND revoked_at IS NULL
     ) AS exists`,
    [organizationId],
  );
  return rows[0]?.exists ?? false;
}

export async function submitCorporateVerification(params: {
  organizationId: string;
  verifiedEmail: boolean;
  registrationNumber?: string;
  representativeName: string;
  representativeTitle?: string;
  documentUrls?: string[];
}): Promise<CorporateVerification> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO corporate_verifications (organization_id, verified_email, registration_number,
     representative_name, representative_title, document_urls)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      params.organizationId, params.verifiedEmail, params.registrationNumber ?? null,
      params.representativeName, params.representativeTitle ?? null,
      JSON.stringify(params.documentUrls ?? []),
    ],
  );
  return rowToVerification(rows[0]);
}

export async function reviewCorporateVerification(
  verificationId: string,
  status: "approved" | "rejected",
  reviewerId: string,
  notes?: string,
): Promise<void> {
  await query(
    "UPDATE corporate_verifications SET status = $2, reviewed_by = $3, reviewed_at = now(), review_notes = $4 WHERE id = $1",
    [verificationId, status, reviewerId, notes ?? null],
  );
}

export async function checkPublicationGate(organizationId: string): Promise<{ allowed: boolean; missing: string[] }> {
  const missing: string[] = [];

  if (!(await hasConsent(organizationId, "terms_of_service"))) missing.push("terms_of_service");
  if (!(await hasConsent(organizationId, "privacy_notice"))) missing.push("privacy_notice");
  if (!(await hasConsent(organizationId, "profile_publication"))) missing.push("profile_publication");

  const { rows: verif } = await query<{ status: string }>(
    "SELECT status FROM corporate_verifications WHERE organization_id = $1 ORDER BY submitted_at DESC LIMIT 1",
    [organizationId],
  );
  if (!verif[0] || verif[0].status !== "approved") missing.push("corporate_verification");

  if (!(await isPublicationApproved(organizationId))) missing.push("publication_approval");

  return { allowed: missing.length === 0, missing };
}
