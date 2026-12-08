import { query } from "./db";

export type DisputeType =
  | "missing_deliverable"
  | "incorrect_creative"
  | "unauthorized_publication"
  | "missing_logo"
  | "incorrect_duration"
  | "late_execution"
  | "removed_content"
  | "inaccurate_metrics"
  | "rejected_evidence"
  | "financial";

export type DisputeStatus = "open" | "investigating" | "remediation" | "resolved" | "escalated" | "closed";

export type Dispute = {
  id: string;
  agreementId: string;
  deliverableId: string | null;
  disputeType: DisputeType;
  status: DisputeStatus;
  description: string;
  raisedBy: string;
  assignedTo: string | null;
  remediationDeadline: string | null;
  resolution: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function rowToDispute(r: Record<string, unknown>): Dispute {
  return {
    id: r.id as string,
    agreementId: r.agreement_id as string,
    deliverableId: r.deliverable_id as string | null,
    disputeType: r.dispute_type as DisputeType,
    status: r.status as DisputeStatus,
    description: r.description as string,
    raisedBy: r.raised_by as string,
    assignedTo: r.assigned_to as string | null,
    remediationDeadline: r.remediation_deadline ? String(r.remediation_deadline) : null,
    resolution: r.resolution as string | null,
    resolvedBy: r.resolved_by as string | null,
    resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function raiseDispute(params: {
  agreementId: string;
  deliverableId?: string;
  disputeType: DisputeType;
  description: string;
  raisedBy: string;
  remediationDeadline?: string;
}): Promise<Dispute> {
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO disputes (agreement_id, deliverable_id, dispute_type, description, raised_by, remediation_deadline)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      params.agreementId, params.deliverableId ?? null, params.disputeType,
      params.description, params.raisedBy, params.remediationDeadline ?? null,
    ],
  );
  return rowToDispute(rows[0]);
}

export async function updateDispute(
  id: string,
  updates: {
    status?: DisputeStatus;
    assignedTo?: string;
    resolution?: string;
    resolvedBy?: string;
  },
): Promise<Dispute> {
  const sets: string[] = ["updated_at = now()"];
  const vals: unknown[] = [];
  let idx = 1;

  if (updates.status) { vals.push(updates.status); sets.push(`status = $${idx++}`); }
  if (updates.assignedTo) { vals.push(updates.assignedTo); sets.push(`assigned_to = $${idx++}`); }
  if (updates.resolution) { vals.push(updates.resolution); sets.push(`resolution = $${idx++}`); }
  if (updates.resolvedBy) {
    vals.push(updates.resolvedBy);
    sets.push(`resolved_by = $${idx++}`);
    sets.push("resolved_at = now()");
  }

  vals.push(id);
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE disputes SET ${sets.join(", ")} WHERE id = $${idx} RETURNING *`,
    vals,
  );
  return rowToDispute(rows[0]);
}

export async function listDisputes(agreementId?: string): Promise<Dispute[]> {
  if (agreementId) {
    const { rows } = await query<Record<string, unknown>>(
      "SELECT * FROM disputes WHERE agreement_id = $1 ORDER BY created_at DESC",
      [agreementId],
    );
    return rows.map(rowToDispute);
  }
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM disputes ORDER BY created_at DESC LIMIT 100",
  );
  return rows.map(rowToDispute);
}

export async function getDispute(id: string): Promise<Dispute | null> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM disputes WHERE id = $1",
    [id],
  );
  return rows[0] ? rowToDispute(rows[0]) : null;
}
