import { query } from "./db";

export type ProspectStatus =
  | "discovered"
  | "qualified"
  | "contact_eligible"
  | "invited"
  | "interested"
  | "registered"
  | "verified"
  | "publication_approved"
  | "published"
  | "active_partner"
  | "rejected"
  | "opted_out"
  | "suspended"
  | "withdrawn";

export type ProspectType =
  | "sponsor" | "brand" | "merchant" | "creator" | "influencer"
  | "podcast" | "event" | "exhibition" | "conference" | "website" | "publisher";

export type Prospect = {
  id: string;
  sourceLeadId: string | null;
  entityName: string;
  entityType: ProspectType;
  industry: string | null;
  website: string | null;
  countryCode: string;
  city: string | null;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contactName: string | null;
  commercialSignals: unknown[];
  opportunityScore: number | null;
  sponsorshipRelevance: string | null;
  sourceUrl: string | null;
  discoveredAt: string;
  verifiedAt: string | null;
  informationConfidence: string | null;
  crmStatus: ProspectStatus;
  contactEligible: boolean;
  lawfulBasis: string | null;
  consentStatus: string | null;
  dataRetentionUntil: string | null;
  dedupKey: string | null;
  createdAt: string;
  updatedAt: string;
};

const STATUS_ORDER: ProspectStatus[] = [
  "discovered", "qualified", "contact_eligible", "invited", "interested",
  "registered", "verified", "publication_approved", "published", "active_partner",
];

function rowToProspect(r: Record<string, unknown>): Prospect {
  return {
    id: r.id as string,
    sourceLeadId: r.source_lead_id as string | null,
    entityName: r.entity_name as string,
    entityType: r.entity_type as ProspectType,
    industry: r.industry as string | null,
    website: r.website as string | null,
    countryCode: r.country_code as string,
    city: r.city as string | null,
    description: r.description as string | null,
    contactEmail: r.contact_email as string | null,
    contactPhone: r.contact_phone as string | null,
    contactName: r.contact_name as string | null,
    commercialSignals: (r.commercial_signals as unknown[]) ?? [],
    opportunityScore: r.opportunity_score != null ? Number(r.opportunity_score) : null,
    sponsorshipRelevance: r.sponsorship_relevance as string | null,
    sourceUrl: r.source_url as string | null,
    discoveredAt: String(r.discovered_at),
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    informationConfidence: r.information_confidence as string | null,
    crmStatus: r.crm_status as ProspectStatus,
    contactEligible: Boolean(r.contact_eligible),
    lawfulBasis: r.lawful_basis as string | null,
    consentStatus: r.consent_status as string | null,
    dataRetentionUntil: r.data_retention_until ? String(r.data_retention_until) : null,
    dedupKey: r.dedup_key as string | null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function checkDuplicate(dedupKey: string): Promise<Prospect | null> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM prospect_crm WHERE dedup_key = $1 LIMIT 1",
    [dedupKey],
  );
  return rows[0] ? rowToProspect(rows[0]) : null;
}

export async function createProspect(params: {
  entityType: ProspectType;
  entityName: string;
  industry?: string;
  website?: string;
  countryCode?: string;
  city?: string;
  description?: string;
  sourceUrl?: string;
  opportunityScore?: number;
  informationConfidence?: string;
  commercialSignals?: unknown[];
  contactEmail?: string;
  contactName?: string;
  sponsorshipRelevance?: string;
  dedupKey: string;
}): Promise<Prospect> {
  const existing = await checkDuplicate(params.dedupKey);
  if (existing) return existing;

  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO prospect_crm
     (entity_type, entity_name, industry, website, country_code, city, description,
      source_url, opportunity_score, information_confidence, commercial_signals,
      contact_email, contact_name, sponsorship_relevance, dedup_key)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      params.entityType, params.entityName, params.industry ?? null,
      params.website ?? null, params.countryCode ?? "SA", params.city ?? null,
      params.description ?? null, params.sourceUrl ?? null,
      params.opportunityScore ?? null, params.informationConfidence ?? null,
      JSON.stringify(params.commercialSignals ?? []),
      params.contactEmail ?? null, params.contactName ?? null,
      params.sponsorshipRelevance ?? null, params.dedupKey,
    ],
  );
  return rowToProspect(rows[0]);
}

export async function updateProspect(
  id: string,
  updates: Partial<Pick<Prospect, "entityName" | "industry" | "website" | "city" | "opportunityScore" | "commercialSignals" | "contactEmail" | "contactPhone" | "contactName" | "sponsorshipRelevance" | "consentStatus" | "description">>,
): Promise<Prospect> {
  const sets: string[] = ["updated_at = now()"];
  const vals: unknown[] = [];
  let idx = 1;
  const mapping: Record<string, string> = {
    entityName: "entity_name", industry: "industry", website: "website",
    city: "city", opportunityScore: "opportunity_score",
    sponsorshipRelevance: "sponsorship_relevance", consentStatus: "consent_status",
    contactEmail: "contact_email", contactPhone: "contact_phone",
    contactName: "contact_name", description: "description",
  };

  for (const [key, col] of Object.entries(mapping)) {
    if (key in updates) {
      vals.push((updates as Record<string, unknown>)[key]);
      sets.push(`${col} = $${idx++}`);
    }
  }
  if (updates.commercialSignals) {
    vals.push(JSON.stringify(updates.commercialSignals));
    sets.push(`commercial_signals = $${idx++}`);
  }

  vals.push(id);
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE prospect_crm SET ${sets.join(", ")} WHERE id = $${idx} RETURNING *`,
    vals,
  );
  return rowToProspect(rows[0]);
}

export async function advanceStatus(id: string, newStatus: ProspectStatus): Promise<Prospect> {
  if (!["rejected", "opted_out", "suspended", "withdrawn"].includes(newStatus)) {
    const { rows: current } = await query<{ crm_status: string }>(
      "SELECT crm_status FROM prospect_crm WHERE id = $1",
      [id],
    );
    if (current[0]) {
      const curIdx = STATUS_ORDER.indexOf(current[0].crm_status as ProspectStatus);
      const newIdx = STATUS_ORDER.indexOf(newStatus);
      if (curIdx >= 0 && newIdx >= 0 && newIdx < curIdx) {
        throw new Error(`Cannot move from ${current[0].crm_status} to ${newStatus}`);
      }
    }
  }

  const verifiedSet = newStatus === "verified" ? ", verified_at = now()" : "";
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE prospect_crm SET crm_status = $2, updated_at = now()${verifiedSet} WHERE id = $1 RETURNING *`,
    [id, newStatus],
  );
  return rowToProspect(rows[0]);
}

export async function listProspects(filters?: {
  status?: ProspectStatus;
  entityType?: ProspectType;
  source?: string;
  limit?: number;
}): Promise<Prospect[]> {
  const conds: string[] = [];
  const vals: unknown[] = [];
  if (filters?.status) { vals.push(filters.status); conds.push(`crm_status = $${vals.length}`); }
  if (filters?.entityType) { vals.push(filters.entityType); conds.push(`entity_type = $${vals.length}`); }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const lim = filters?.limit ?? 50;
  vals.push(lim);
  const { rows } = await query<Record<string, unknown>>(
    `SELECT * FROM prospect_crm ${where} ORDER BY created_at DESC LIMIT $${vals.length}`,
    vals,
  );
  return rows.map(rowToProspect);
}

export async function getProspect(id: string): Promise<Prospect | null> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM prospect_crm WHERE id = $1",
    [id],
  );
  return rows[0] ? rowToProspect(rows[0]) : null;
}

export async function searchProspects(searchQuery: string): Promise<Prospect[]> {
  const { rows } = await query<Record<string, unknown>>(
    `SELECT * FROM prospect_crm
     WHERE entity_name ILIKE $1 OR industry ILIKE $1 OR description ILIKE $1
     ORDER BY created_at DESC LIMIT 50`,
    [`%${searchQuery}%`],
  );
  return rows.map(rowToProspect);
}

export async function getProspectSummary(): Promise<{
  byStatus: Record<string, number>;
  byType: Record<string, number>;
}> {
  const { rows: statusRows } = await query<{ crm_status: string; cnt: string }>(
    "SELECT crm_status, COUNT(*)::text AS cnt FROM prospect_crm GROUP BY crm_status",
  );
  const { rows: typeRows } = await query<{ entity_type: string; cnt: string }>(
    "SELECT entity_type, COUNT(*)::text AS cnt FROM prospect_crm GROUP BY entity_type",
  );
  return {
    byStatus: Object.fromEntries(statusRows.map(r => [r.crm_status, Number(r.cnt)])),
    byType: Object.fromEntries(typeRows.map(r => [r.entity_type, Number(r.cnt)])),
  };
}
