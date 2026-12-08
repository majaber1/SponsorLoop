import type { PoolClient } from "pg";
import { createHash } from "node:crypto";
import { query } from "./db";

export const DEAL_STAGES = ["inquiry","offer_submitted","rights_holder_review","negotiation","internal_approval","contract_draft","seller_approved","buyer_approved","signature_pending","signed","funding_pending","funded","activation_planning","creative_review","live","evidence_submitted","milestone_approved","settlement_pending","settled","performance_reporting","completed"] as const;


export function contractHash(id:string,terms:unknown){return createHash("sha256").update(`${id}:${JSON.stringify(terms)}`).digest("hex")}
export async function assertDealAccess(dealId:string,organizationId:string,isAdmin=false){const r=await query<any>(`SELECT * FROM deals WHERE id=$1 AND ($3::boolean OR buyer_org_id=$2 OR seller_org_id=$2)`,[dealId,organizationId,isAdmin]);return r.rows[0]||null}

export async function notifyOrganization(
  client: PoolClient, organizationId: string, dealId: string, titleAr: string, titleEn: string
) {
  await client.query(
    `INSERT INTO notifications (user_id, type, title_ar, title_en, link)
     SELECT user_id, 'deal_update', $2, $3, $4 FROM memberships WHERE organization_id=$1`,
    [organizationId, titleAr, titleEn, `/deals/${dealId}`]
  );
}
