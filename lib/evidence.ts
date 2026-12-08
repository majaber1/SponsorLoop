import { query } from "./db";

export type EvidenceType =
  | "url"
  | "screenshot"
  | "video"
  | "audio"
  | "photo"
  | "analytics"
  | "attendance"
  | "document"
  | "utm_report"
  | "promo_code_report"
  | "conversion_report"
  | "other";

export type VerificationStatus = "pending" | "verified" | "rejected" | "disputed" | "manual_review";

export type CampaignEvidence = {
  id: string;
  agreementId: string;
  deliverableId: string;
  evidenceType: EvidenceType;
  sourceUrl: string | null;
  fileUrl: string | null;
  description: string | null;
  submittedBy: string;
  submittedAt: string;
  collectionMethod: "self_reported" | "independently_collected" | "platform_verified" | "manual";
  verificationStatus: VerificationStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  verificationMethod: string | null;
  verificationNotes: string | null;
  confidence: number | null;
  integrityHash: string | null;
};

export type EvidenceSummary = Record<VerificationStatus, number>;

function rowToEvidence(r: Record<string, unknown>): CampaignEvidence {
  return {
    id: r.id as string,
    agreementId: r.agreement_id as string,
    deliverableId: r.deliverable_id as string,
    evidenceType: r.evidence_type as EvidenceType,
    sourceUrl: r.source_url as string | null,
    fileUrl: r.file_url as string | null,
    description: r.description as string | null,
    submittedBy: r.submitted_by as string,
    submittedAt: String(r.submitted_at),
    collectionMethod: r.collection_method as CampaignEvidence["collectionMethod"],
    verificationStatus: r.verification_status as VerificationStatus,
    verifiedBy: r.verified_by as string | null,
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    verificationMethod: r.verification_method as string | null,
    verificationNotes: r.verification_notes as string | null,
    confidence: r.confidence ? Number(r.confidence) : null,
    integrityHash: r.integrity_hash as string | null,
  };
}

export async function submitEvidence(params: {
  agreementId: string;
  deliverableId: string;
  evidenceType: EvidenceType;
  sourceUrl?: string;
  fileUrl?: string;
  description?: string;
  submittedBy: string;
  collectionMethod?: CampaignEvidence["collectionMethod"];
  integrityHash?: string;
}): Promise<CampaignEvidence> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO campaign_evidence
     (agreement_id, deliverable_id, evidence_type, source_url, file_url, description,
      submitted_by, collection_method, integrity_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      params.agreementId, params.deliverableId, params.evidenceType,
      params.sourceUrl ?? null, params.fileUrl ?? null, params.description ?? null,
      params.submittedBy, params.collectionMethod ?? "self_reported",
      params.integrityHash ?? null,
    ],
  );
  return rowToEvidence(rows[0]);
}

export async function verifyEvidence(
  evidenceId: string,
  status: VerificationStatus,
  verifiedBy: string,
  notes?: string,
  confidence?: number,
  method?: string,
): Promise<CampaignEvidence> {
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE campaign_evidence
     SET verification_status = $2, verified_by = $3, verified_at = now(),
         verification_notes = $4, confidence = $5, verification_method = $6
     WHERE id = $1 RETURNING *`,
    [evidenceId, status, verifiedBy, notes ?? null, confidence ?? null, method ?? null],
  );
  return rowToEvidence(rows[0]);
}

export async function getEvidence(deliverableId: string): Promise<CampaignEvidence[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM campaign_evidence WHERE deliverable_id = $1 ORDER BY submitted_at DESC",
    [deliverableId],
  );
  return rows.map(rowToEvidence);
}

export async function listEvidenceByAgreement(agreementId: string): Promise<CampaignEvidence[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM campaign_evidence WHERE agreement_id = $1 ORDER BY submitted_at DESC",
    [agreementId],
  );
  return rows.map(rowToEvidence);
}

export async function getEvidenceSummary(agreementId: string): Promise<EvidenceSummary> {
  const { rows } = await query<{ verification_status: string; cnt: string }>(
    `SELECT verification_status, COUNT(*)::text AS cnt
     FROM campaign_evidence WHERE agreement_id = $1
     GROUP BY verification_status`,
    [agreementId],
  );
  const summary: EvidenceSummary = { pending: 0, verified: 0, rejected: 0, disputed: 0, manual_review: 0 };
  for (const r of rows) {
    if (r.verification_status in summary) {
      summary[r.verification_status as VerificationStatus] = Number(r.cnt);
    }
  }
  return summary;
}
