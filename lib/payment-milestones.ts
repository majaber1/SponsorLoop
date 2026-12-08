import { query } from "./db";

export type MilestoneStatus = "pending" | "eligible" | "approved" | "paid" | "disputed" | "cancelled";

export type PaymentMilestone = {
  id: string;
  agreementId: string;
  title: string;
  description: string | null;
  amount: string;
  currency: string;
  percentage: number;
  sequenceOrder: number;
  status: MilestoneStatus;
  triggerCondition: string;
  linkedDeliverableIds: string[];
  eligibleAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  paymentReference: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MilestoneSummary = {
  total: string;
  pending: string;
  eligible: string;
  approved: string;
  paid: string;
  disputed: string;
  cancelled: string;
};

function rowToMilestone(r: Record<string, unknown>): PaymentMilestone {
  return {
    id: r.id as string,
    agreementId: r.agreement_id as string,
    title: r.title as string,
    description: r.description as string | null,
    amount: String(r.amount),
    currency: r.currency as string,
    percentage: Number(r.percentage),
    sequenceOrder: Number(r.sequence_order),
    status: r.status as MilestoneStatus,
    triggerCondition: r.trigger_condition as string,
    linkedDeliverableIds: (r.linked_deliverable_ids as string[]) ?? [],
    eligibleAt: r.eligible_at ? String(r.eligible_at) : null,
    approvedBy: r.approved_by as string | null,
    approvedAt: r.approved_at ? String(r.approved_at) : null,
    paymentReference: r.payment_reference as string | null,
    paidAt: r.paid_at ? String(r.paid_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function createMilestones(
  agreementId: string,
  milestones: {
    title: string;
    description?: string;
    amount: string;
    currency?: string;
    percentage: number;
    triggerCondition: string;
    linkedDeliverableIds?: string[];
  }[],
): Promise<PaymentMilestone[]> {
  const results: PaymentMilestone[] = [];
  for (let i = 0; i < milestones.length; i++) {
    const m = milestones[i];
    const { rows } = await query<Record<string, unknown>>(
      `INSERT INTO payment_milestones
       (agreement_id, title, description, amount, currency, percentage, sequence_order,
        trigger_condition, linked_deliverable_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        agreementId, m.title, m.description ?? null, m.amount,
        m.currency ?? "SAR", m.percentage, i + 1,
        m.triggerCondition, JSON.stringify(m.linkedDeliverableIds ?? []),
      ],
    );
    results.push(rowToMilestone(rows[0]));
  }
  return results;
}

export async function checkMilestoneEligibility(milestoneId: string): Promise<{ eligible: boolean; reason?: string }> {
  const { rows: mRows } = await query<Record<string, unknown>>(
    "SELECT * FROM payment_milestones WHERE id = $1",
    [milestoneId],
  );
  if (!mRows[0]) return { eligible: false, reason: "Milestone not found" };

  const milestone = rowToMilestone(mRows[0]);
  if (milestone.status !== "pending") {
    return { eligible: false, reason: `Milestone status is ${milestone.status}` };
  }

  const linkedIds = milestone.linkedDeliverableIds;
  if (linkedIds.length === 0) return { eligible: true };

  const { rows: deliverables } = await query<{ id: string; status: string }>(
    `SELECT id, status FROM contractual_deliverables
     WHERE id = ANY($1::uuid[])`,
    [linkedIds],
  );

  const unverified = deliverables.filter(d => d.status !== "verified" && d.status !== "accepted");
  if (unverified.length > 0) {
    return { eligible: false, reason: `${unverified.length} linked deliverables not yet verified` };
  }

  return { eligible: true };
}

export async function approveMilestone(milestoneId: string, approvedBy: string): Promise<PaymentMilestone> {
  const eligibility = await checkMilestoneEligibility(milestoneId);
  if (!eligibility.eligible) {
    throw new Error(`Milestone not eligible: ${eligibility.reason}`);
  }

  const { rows } = await query<Record<string, unknown>>(
    `UPDATE payment_milestones
     SET status = 'approved', approved_by = $2, approved_at = now(), eligible_at = now(), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [milestoneId, approvedBy],
  );
  return rowToMilestone(rows[0]);
}

export async function markPaid(milestoneId: string, paymentReference: string): Promise<PaymentMilestone> {
  const { rows: current } = await query<{ status: string }>(
    "SELECT status FROM payment_milestones WHERE id = $1",
    [milestoneId],
  );
  if (current[0]?.status !== "approved") {
    throw new Error("Milestone must be approved before payment");
  }

  const { rows } = await query<Record<string, unknown>>(
    `UPDATE payment_milestones
     SET status = 'paid', payment_reference = $2, paid_at = now(), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [milestoneId, paymentReference],
  );
  return rowToMilestone(rows[0]);
}

export async function getMilestones(agreementId: string): Promise<PaymentMilestone[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM payment_milestones WHERE agreement_id = $1 ORDER BY sequence_order",
    [agreementId],
  );
  return rows.map(rowToMilestone);
}

export async function getMilestoneSummary(agreementId: string): Promise<MilestoneSummary> {
  const { rows } = await query<Record<string, string>>(
    `SELECT
       COALESCE(SUM(amount), 0)::text AS total,
       COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0)::text AS pending,
       COALESCE(SUM(amount) FILTER (WHERE status = 'eligible'), 0)::text AS eligible,
       COALESCE(SUM(amount) FILTER (WHERE status = 'approved'), 0)::text AS approved,
       COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)::text AS paid,
       COALESCE(SUM(amount) FILTER (WHERE status = 'disputed'), 0)::text AS disputed,
       COALESCE(SUM(amount) FILTER (WHERE status = 'cancelled'), 0)::text AS cancelled
     FROM payment_milestones WHERE agreement_id = $1`,
    [agreementId],
  );
  const r = rows[0];
  return {
    total: r?.total ?? "0",
    pending: r?.pending ?? "0",
    eligible: r?.eligible ?? "0",
    approved: r?.approved ?? "0",
    paid: r?.paid ?? "0",
    disputed: r?.disputed ?? "0",
    cancelled: r?.cancelled ?? "0",
  };
}
