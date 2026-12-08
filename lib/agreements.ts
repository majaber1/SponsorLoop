import { query } from "./db";

export type DeliverableStatus =
  | "pending"
  | "submitted"
  | "in_review"
  | "approved"
  | "rejected"
  | "remediation"
  | "verified"
  | "accepted"
  | "disputed";

export type Agreement = {
  id: string;
  dealId: string | null;
  allocationId: string | null;
  sponsorOrgId: string;
  creatorOrgId: string;
  title: string;
  totalValue: string;
  currency: string;
  status: "draft" | "pending_sponsor" | "pending_creator" | "active" | "completed" | "cancelled" | "disputed";
  sponsorAcceptedBy: string | null;
  sponsorAcceptedAt: string | null;
  creatorAcceptedBy: string | null;
  creatorAcceptedAt: string | null;
  startDate: string | null;
  endDate: string | null;
  terms: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ContractualDeliverable = {
  id: string;
  agreementId: string;
  title: string;
  description: string | null;
  responsibleParty: "sponsor" | "creator";
  quantity: number;
  deadline: string | null;
  financialValue: string | null;
  acceptanceCriteria: string | null;
  requiredEvidence: string[];
  status: DeliverableStatus;
  remediationNotes: string | null;
  relatedMilestoneId: string | null;
  createdAt: string;
  updatedAt: string;
};

function rowToAgreement(r: Record<string, unknown>): Agreement {
  return {
    id: r.id as string,
    dealId: r.deal_id as string | null,
    allocationId: r.allocation_id as string | null,
    sponsorOrgId: r.sponsor_org_id as string,
    creatorOrgId: r.creator_org_id as string,
    title: r.title as string,
    totalValue: String(r.total_value),
    currency: r.currency as string,
    status: r.status as Agreement["status"],
    sponsorAcceptedBy: r.sponsor_accepted_by as string | null,
    sponsorAcceptedAt: r.sponsor_accepted_at ? String(r.sponsor_accepted_at) : null,
    creatorAcceptedBy: r.creator_accepted_by as string | null,
    creatorAcceptedAt: r.creator_accepted_at ? String(r.creator_accepted_at) : null,
    startDate: r.start_date ? String(r.start_date) : null,
    endDate: r.end_date ? String(r.end_date) : null,
    terms: (r.terms as Record<string, unknown>) ?? {},
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function rowToDeliverable(r: Record<string, unknown>): ContractualDeliverable {
  return {
    id: r.id as string,
    agreementId: r.agreement_id as string,
    title: r.title as string,
    description: r.description as string | null,
    responsibleParty: r.responsible_party as "sponsor" | "creator",
    quantity: Number(r.quantity),
    deadline: r.deadline ? String(r.deadline) : null,
    financialValue: r.financial_value ? String(r.financial_value) : null,
    acceptanceCriteria: r.acceptance_criteria as string | null,
    requiredEvidence: (r.required_evidence as string[]) ?? [],
    status: r.status as DeliverableStatus,
    remediationNotes: r.remediation_notes as string | null,
    relatedMilestoneId: r.related_milestone_id as string | null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function createAgreement(params: {
  dealId?: string;
  allocationId?: string;
  sponsorOrgId: string;
  creatorOrgId: string;
  title: string;
  totalValue: string;
  currency?: string;
  startDate?: string;
  endDate?: string;
  terms?: Record<string, unknown>;
}): Promise<Agreement> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO agreements (deal_id, allocation_id, sponsor_org_id, creator_org_id, title, total_value, currency, start_date, end_date, terms)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      params.dealId ?? null, params.allocationId ?? null, params.sponsorOrgId,
      params.creatorOrgId, params.title, params.totalValue, params.currency ?? "SAR",
      params.startDate ?? null, params.endDate ?? null, JSON.stringify(params.terms ?? {}),
    ],
  );
  return rowToAgreement(rows[0]);
}

export async function acceptAgreement(
  agreementId: string,
  role: "sponsor" | "creator",
  userId: string,
): Promise<Agreement> {
  const col = role === "sponsor" ? "sponsor" : "creator";
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE agreements
     SET ${col}_accepted_by = $2, ${col}_accepted_at = now(),
         status = CASE
           WHEN ${col === "sponsor" ? "creator" : "sponsor"}_accepted_at IS NOT NULL THEN 'active'
           ELSE 'pending_${col === "sponsor" ? "creator" : "sponsor"}'
         END,
         updated_at = now()
     WHERE id = $1 RETURNING *`,
    [agreementId, userId],
  );
  return rowToAgreement(rows[0]);
}

export async function getAgreement(id: string): Promise<Agreement | null> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM agreements WHERE id = $1",
    [id],
  );
  return rows[0] ? rowToAgreement(rows[0]) : null;
}

export async function listAgreements(organizationId: string): Promise<Agreement[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM agreements WHERE sponsor_org_id = $1 OR creator_org_id = $1 ORDER BY created_at DESC",
    [organizationId],
  );
  return rows.map(rowToAgreement);
}

export async function addDeliverable(params: {
  agreementId: string;
  title: string;
  description?: string;
  responsibleParty: "sponsor" | "creator";
  quantity?: number;
  deadline?: string;
  financialValue?: string;
  acceptanceCriteria?: string;
  requiredEvidence?: string[];
  relatedMilestoneId?: string;
}): Promise<ContractualDeliverable> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO contractual_deliverables
     (agreement_id, title, description, responsible_party, quantity, deadline,
      financial_value, acceptance_criteria, required_evidence, related_milestone_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      params.agreementId, params.title, params.description ?? null,
      params.responsibleParty, params.quantity ?? 1, params.deadline ?? null,
      params.financialValue ?? null, params.acceptanceCriteria ?? null,
      JSON.stringify(params.requiredEvidence ?? []), params.relatedMilestoneId ?? null,
    ],
  );
  return rowToDeliverable(rows[0]);
}

const DELIVERABLE_ORDER: DeliverableStatus[] = [
  "pending", "submitted", "in_review", "approved", "verified", "accepted",
];

export async function updateDeliverableStatus(
  id: string,
  status: DeliverableStatus,
): Promise<ContractualDeliverable> {
  if (status !== "remediation" && status !== "rejected" && status !== "disputed") {
    const { rows: current } = await query<{ status: string }>(
      "SELECT status FROM contractual_deliverables WHERE id = $1",
      [id],
    );
    if (current[0]) {
      const curIdx = DELIVERABLE_ORDER.indexOf(current[0].status as DeliverableStatus);
      const newIdx = DELIVERABLE_ORDER.indexOf(status);
      if (curIdx >= 0 && newIdx >= 0 && newIdx < curIdx) {
        throw new Error(`Cannot move from ${current[0].status} to ${status}`);
      }
    }
  }

  const { rows } = await query<Record<string, unknown>>(
    "UPDATE contractual_deliverables SET status = $2, updated_at = now() WHERE id = $1 RETURNING *",
    [id, status],
  );
  return rowToDeliverable(rows[0]);
}

export async function getDeliverables(agreementId: string): Promise<ContractualDeliverable[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM contractual_deliverables WHERE agreement_id = $1 ORDER BY created_at",
    [agreementId],
  );
  return rows.map(rowToDeliverable);
}

export async function getDeliverableSummary(
  agreementId: string,
): Promise<Record<DeliverableStatus, number>> {
  const { rows } = await query<{ status: string; cnt: string }>(
    "SELECT status, COUNT(*)::text AS cnt FROM contractual_deliverables WHERE agreement_id = $1 GROUP BY status",
    [agreementId],
  );
  const summary: Record<string, number> = {};
  for (const s of DELIVERABLE_ORDER.concat(["rejected", "remediation", "disputed"])) summary[s] = 0;
  for (const r of rows) summary[r.status] = Number(r.cnt);
  return summary as Record<DeliverableStatus, number>;
}
