import { canAdvanceDeal } from "./deal-transitions";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { databaseEnabled, isDatabaseReachable, pool, query } from "./db";
import { demoState } from "./demo-store";

async function useDemo(): Promise<boolean> {
  return !databaseEnabled || !(await isDatabaseReachable());
}
import type { CampaignInput, Deal, DealStage, Opportunity, OpportunityCategory, SessionUser, SponsorshipRequest } from "./types";
import { notifyOrganization } from "./operations";

function rowToOpportunity(row: any): Opportunity {
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationNameAr: row.organization_name_ar ?? row.organization_name_en,
    organizationNameEn: row.organization_name_en,
    category: row.category,
    titleAr: row.title_ar,
    titleEn: row.title_en,
    descriptionAr: row.description_ar ?? "",
    descriptionEn: row.description_en ?? "",
    city: row.city ?? "Riyadh",
    startingPrice: Number(row.starting_price),
    currency: row.currency,
    estimatedReach: Number(row.estimated_reach ?? 0),
    audience: Array.isArray(row.audience_json) ? row.audience_json : row.audience_json?.segments ?? [],
    formats: Array.isArray(row.format_json) ? row.format_json : row.format_json?.formats ?? [],
    verified: row.verification_status === "verified",
    featured: Boolean(row.featured),
    trustScore: Number(row.trust_score ?? 80),
    availabilityScore: Number(row.availability_score ?? 80),
    performanceScore: Number(row.performance_score ?? 75)
  };
}

export async function listOpportunities(filters?: { category?: string; city?: string; q?: string }) {
  if (await useDemo()) {
    let data = demoState.opportunities;
    if (filters?.category && filters.category !== "all") data = data.filter((x) => x.category === filters.category);
    if (filters?.city && filters.city !== "all") data = data.filter((x) => x.city.toLowerCase() === filters.city!.toLowerCase());
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      data = data.filter((x) => `${x.titleAr} ${x.titleEn} ${x.organizationNameAr} ${x.organizationNameEn}`.toLowerCase().includes(q));
    }
    return data;
  }

  const values: unknown[] = [];
  const where = ["o.status = 'published'"];
  if (filters?.category && filters.category !== "all") {
    values.push(filters.category);
    where.push(`o.category = $${values.length}`);
  }
  if (filters?.city && filters.city !== "all") {
    values.push(filters.city);
    where.push(`LOWER(o.city) = LOWER($${values.length})`);
  }
  if (filters?.q) {
    values.push(`%${filters.q}%`);
    where.push(`(o.title_ar ILIKE $${values.length} OR o.title_en ILIKE $${values.length} OR org.name_ar ILIKE $${values.length} OR org.name_en ILIKE $${values.length})`);
  }
  const result = await query<any>(`
    SELECT o.*, org.name_ar AS organization_name_ar, org.name_en AS organization_name_en
    FROM opportunities o
    JOIN organizations org ON org.id = o.organization_id
    WHERE ${where.join(" AND ")}
    ORDER BY o.featured DESC, o.created_at DESC
  `, values);
  return result.rows.map(rowToOpportunity);
}

export async function getOpportunity(id: string) {
  if (await useDemo()) return demoState.opportunities.find((x) => x.id === id) ?? null;
  const result = await query<any>(`
    SELECT o.*, org.name_ar AS organization_name_ar, org.name_en AS organization_name_en
    FROM opportunities o JOIN organizations org ON org.id = o.organization_id
    WHERE o.id = $1 LIMIT 1
  `, [id]);
  return result.rows[0] ? rowToOpportunity(result.rows[0]) : null;
}

export async function createOpportunity(input: {
  organizationId?: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  category: OpportunityCategory;
  city: string;
  startingPrice: number;
  estimatedReach: number;
  audience: string[];
  formats: string[];
}) {
  if (await useDemo()) {
    const created: Opportunity = {
      id: `opp-${randomUUID()}`,
      organizationId: input.organizationId ?? "org-demo-owner",
      organizationNameAr: "جهة تجريبية",
      organizationNameEn: "Demo Rights Holder",
      category: input.category,
      titleAr: input.titleAr,
      titleEn: input.titleEn,
      descriptionAr: input.descriptionAr ?? "",
      descriptionEn: input.descriptionEn ?? "",
      city: input.city,
      startingPrice: input.startingPrice,
      currency: "SAR",
      estimatedReach: input.estimatedReach,
      audience: input.audience,
      formats: input.formats,
      verified: false,
      trustScore: 55,
      availabilityScore: 90,
      performanceScore: 65
    };
    demoState.opportunities.unshift(created);
    return created;
  }

  const orgId = input.organizationId;
  if (!orgId) throw new Error("organizationId is required in production mode");
  const result = await query<any>(`
    INSERT INTO opportunities (
      organization_id, category, title_ar, title_en, description_ar, description_en, city,
      starting_price, estimated_reach, audience_json, format_json, status
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,'published')
    RETURNING *
  `, [orgId, input.category, input.titleAr, input.titleEn, input.descriptionAr ?? "", input.descriptionEn ?? "", input.city, input.startingPrice, input.estimatedReach, JSON.stringify(input.audience), JSON.stringify(input.formats)]);
  const org = await query<any>("SELECT name_ar,name_en FROM organizations WHERE id=$1", [orgId]);
  return rowToOpportunity({ ...result.rows[0], organization_name_ar: org.rows[0]?.name_ar, organization_name_en: org.rows[0]?.name_en ?? "Organization" });
}

export async function verifyOpportunity(id: string, approved: boolean) {
  if (await useDemo()) {
    const opp = demoState.opportunities.find((x) => x.id === id);
    if (!opp) return null;
    if (approved) {
      opp.verified = true;
      opp.trustScore = Math.max(opp.trustScore ?? 55, 80);
    } else {
      demoState.opportunities = demoState.opportunities.filter((x) => x.id !== id);
    }
    return opp;
  }
  if (approved) {
    const result = await query<any>("UPDATE opportunities SET verification_status='verified', trust_score=GREATEST(trust_score,80) WHERE id=$1 RETURNING *", [id]);
    return result.rows[0] ?? null;
  }
  const result = await query<any>("UPDATE opportunities SET status='rejected' WHERE id=$1 RETURNING *", [id]);
  return result.rows[0] ?? null;
}

export async function createCampaign(input: CampaignInput, organizationId?: string, userId?: string) {
  if (await useDemo()) {
    const item = { ...input, id: `camp-${randomUUID()}`, createdAt: new Date().toISOString(), status: "draft" };
    demoState.campaigns.unshift(item);
    return item;
  }
  if (!organizationId) throw new Error("organizationId is required");
  const result = await query<any>(`
    INSERT INTO campaigns (organization_id, owner_user_id, title, objective, target_audience, budget, starts_at, ends_at)
    VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8) RETURNING *
  `, [organizationId, userId ?? null, input.title, input.objective, JSON.stringify({ segments: input.audience ?? [], city: input.city, categories: input.categories ?? [] }), input.budget, input.startsOn ? input.startsOn + "T00:00:00+03:00" : null, input.endsOn ? input.endsOn + "T23:59:59+03:00" : null]);
  return result.rows[0];
}

export async function getCampaignBudget(id: string, organizationId?: string): Promise<number | null> {
  if (await useDemo()) return demoState.campaigns.find(campaign => campaign.id === id)?.budget ?? null;
  if (!organizationId) return null;
  const result = await query<{ budget: string }>(
    "SELECT budget FROM campaigns WHERE id::text=$1 AND organization_id=$2",
    [id, organizationId]
  );
  return result.rows[0] ? Number(result.rows[0].budget) : null;
}

export async function listDeals(orgId?: string, all = false): Promise<Deal[]> {
  if (await useDemo()) return demoState.deals;
  if (!orgId && !all) return [];
  const result = all
    ? await query<any>(`
      SELECT d.*, o.title_en, seller.name_en AS seller_name, buyer.name_en AS buyer_name
      FROM deals d
      JOIN opportunities o ON o.id=d.opportunity_id
      JOIN organizations seller ON seller.id=d.seller_org_id
      JOIN organizations buyer ON buyer.id=d.buyer_org_id
      ORDER BY d.updated_at DESC
    `)
    : await query<any>(`
      SELECT d.*, o.title_en, seller.name_en AS seller_name, buyer.name_en AS buyer_name
      FROM deals d
      JOIN opportunities o ON o.id=d.opportunity_id
      JOIN organizations seller ON seller.id=d.seller_org_id
      JOIN organizations buyer ON buyer.id=d.buyer_org_id
      WHERE d.buyer_org_id=$1 OR d.seller_org_id=$1
      ORDER BY d.updated_at DESC
    `, [orgId]);
  return result.rows.map((row: any) => ({
    id: row.id,
    opportunityId: row.opportunity_id,
    campaignId: row.campaign_id ?? undefined,
    buyerOrgId: row.buyer_org_id,
    sellerOrgId: row.seller_org_id,
    title: row.title_en,
    counterparty: all ? `${row.buyer_name} ↔ ${row.seller_name}` : row.buyer_org_id === orgId ? row.seller_name : row.buyer_name,
    amount: Number(row.agreed_amount ?? 0),
    currency: row.currency,
    stage: row.stage,
    updatedAt: row.updated_at
  }));
}

export async function createDeal(input: { opportunityId: string; campaignId?: string; buyerOrgId?: string; amount?: number }) {
  const opportunity = await getOpportunity(input.opportunityId);
  if (!opportunity) throw new Error("Opportunity not found");
  if (await useDemo()) {
    const buyerOrgId = input.buyerOrgId ?? "org-demo-brand";
    const existing = input.campaignId && demoState.deals.find(deal =>
      deal.campaignId === input.campaignId && deal.opportunityId === opportunity.id && deal.buyerOrgId === buyerOrgId
    );
    if (existing) return existing;
    const deal: Deal = {
      id: `deal-${randomUUID()}`,
      opportunityId: opportunity.id,
      campaignId: input.campaignId,
      buyerOrgId,
      sellerOrgId: opportunity.organizationId,
      title: opportunity.titleEn,
      counterparty: opportunity.organizationNameEn,
      amount: input.amount ?? opportunity.startingPrice,
      currency: "SAR",
      stage: input.campaignId ? "offer_submitted" : "inquiry",
      updatedAt: new Date().toISOString()
    };
    demoState.deals.unshift(deal);
    return deal;
  }
  if (!input.buyerOrgId) throw new Error("buyerOrgId is required");

  const values = [input.campaignId ?? null, input.opportunityId, input.buyerOrgId, opportunity.organizationId,
    input.campaignId ? "offer_submitted" : "inquiry", input.amount ?? opportunity.startingPrice];
  const insert = `
    INSERT INTO deals (campaign_id,opportunity_id,buyer_org_id,seller_org_id,stage,agreed_amount)
    VALUES ($1,$2,$3,$4,$5,$6) RETURNING *
  `;
  if (!input.campaignId) return (await query(insert, values)).rows[0];

  if (!pool) throw new Error("Database unavailable");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const offerKey = JSON.stringify([input.buyerOrgId, input.campaignId, opportunity.id]);
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [offerKey]);
    const existing = await client.query(
      "SELECT * FROM deals WHERE campaign_id=$1 AND opportunity_id=$2 AND buyer_org_id=$3 ORDER BY created_at LIMIT 1",
      [input.campaignId, opportunity.id, input.buyerOrgId]
    );
    const result = existing.rows[0] ?? (await client.query(insert, values)).rows[0];
    if (!existing.rows[0]) {
      await notifyOrganization(client, opportunity.organizationId, result.id, "وصل عرض رعاية جديد", "New sponsorship offer");
    }
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateDealStage(id: string, stage: DealStage, actor: SessionUser) {
  const sideFor = (buyer: string, seller: string) =>
    actor.organizationId === buyer ? "buyer" : actor.organizationId === seller ? "seller" : actor.role === "admin" ? "admin" : null;

  if (await useDemo()) {
    const deal = demoState.deals.find(item => item.id === id);
    const side = deal && sideFor(deal.buyerOrgId, deal.sellerOrgId);
    if (!deal || !side) return null;
    if (!canAdvanceDeal(deal.stage, stage, side)) return { status: "conflict" } as const;
    deal.stage = stage;
    deal.updatedAt = new Date().toISOString();
    return { status: "updated", data: deal } as const;
  }

  if (!pool) throw new Error("Database unavailable");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [deal] } = await client.query<{ stage: DealStage; buyer_org_id: string; seller_org_id: string }>(
      "SELECT stage, buyer_org_id, seller_org_id FROM deals WHERE id::text=$1 AND ($3::boolean OR buyer_org_id=$2 OR seller_org_id=$2) FOR UPDATE",
      [id, actor.organizationId, actor.role === "admin"],
    );
    const side = deal && sideFor(deal.buyer_org_id, deal.seller_org_id);
    if (!deal || !side) {
      await client.query("ROLLBACK");
      return null;
    }
    const openDispute = stage === "completed" && (await client.query(
      "SELECT 1 FROM deal_disputes WHERE deal_id=$1 AND status='open' LIMIT 1", [id],
    )).rowCount;
    if (!canAdvanceDeal(deal.stage, stage, side) || openDispute) {
      await client.query("ROLLBACK");
      return { status: "conflict" } as const;
    }

    const { rows: [updated] } = await client.query("UPDATE deals SET stage=$2, updated_at=now() WHERE id=$1 RETURNING *", [id, stage]);
    const before = JSON.stringify({ stage: deal.stage });
    const after = JSON.stringify({ stage });
    await client.query(
      "INSERT INTO deal_events (deal_id,actor_user_id,event_type,payload) VALUES ($1,$2,'stage_changed',$3::jsonb)",
      [id, actor.id, after],
    );
    await client.query(
      "INSERT INTO audit_log (user_id,organization_id,action,entity_type,entity_id,before_state,after_state) VALUES ($1,$2,'stage_changed','deal',$3,$4::jsonb,$5::jsonb)",
      [actor.id, actor.organizationId, id, before, after],
    );
    await client.query("COMMIT");
    return { status: "updated", data: updated } as const;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function authenticate(email: string, password: string): Promise<SessionUser | null> {
  if (await useDemo()) {
    const demoAccounts: Record<string, SessionUser> = {
      "demo@sponsorloop.sa": { id: "user-demo", email: "demo@sponsorloop.sa", name: "Demo Advertiser", locale: "ar", role: "advertiser", organizationId: "org-demo-brand", organizationName: "Demo Brand" },
      "owner@sponsorloop.sa": { id: "user-owner", email: "owner@sponsorloop.sa", name: "Demo Rights Holder", locale: "ar", role: "owner", organizationId: "org-demo-owner", organizationName: "Demo Rights Holder Org" },
      "agency@sponsorloop.sa": { id: "user-agency", email: "agency@sponsorloop.sa", name: "Demo Agency", locale: "ar", role: "agency", organizationId: "org-demo-agency", organizationName: "Demo Agency" },
      "admin@sponsorloop.sa": { id: "user-admin", email: "admin@sponsorloop.sa", name: "Admin", locale: "ar", role: "admin", organizationId: "org-admin", organizationName: "SponsorLoop" },
    };
    const account = demoAccounts[email.toLowerCase()];
    if (!account || password !== "Demo123!") return null;
    return account;
  }
  const result = await query<any>(`
    SELECT u.*, m.role, o.id AS organization_id, o.name_en AS organization_name
    FROM users u JOIN memberships m ON m.user_id=u.id JOIN organizations o ON o.id=m.organization_id
    WHERE LOWER(u.email)=LOWER($1) LIMIT 1
  `, [email]);
  const user = result.rows[0];
  if (!user?.password_hash || !(await bcrypt.compare(password, user.password_hash))) return null;
  return { id: user.id, email: user.email, name: user.display_name, locale: user.locale, role: user.role, organizationId: user.organization_id, organizationName: user.organization_name };
}

export async function listNotifications(userId?: string) {
  if (await useDemo()) return demoState.notifications;
  if (!userId) return [];
  const result = await query<any>(`SELECT id,type,title_ar,title_en,body_ar,body_en,is_read,created_at,link FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50`, [userId]);
  return result.rows.map((row:any)=>({ id:row.id,type:row.type,titleAr:row.title_ar,titleEn:row.title_en,bodyAr:row.body_ar,bodyEn:row.body_en,read:row.is_read,createdAt:row.created_at,link:row.link ?? undefined }));
}

export async function markNotificationRead(id: string, userId?: string) {
  if (await useDemo()) {
    const n = demoState.notifications.find((x) => x.id === id);
    if (n) n.read = true;
    return n ?? null;
  }
  if (!userId) return null;
  const result = await query<any>("UPDATE notifications SET is_read=true WHERE id=$1 AND user_id=$2 RETURNING id", [id,userId]);
  return result.rows[0] ?? null;
}

export async function listDealMessages(dealId: string, actorOrgId?: string, isAdmin=false) {
  if (await useDemo()) return demoState.messages.filter((x) => x.dealId === dealId);
  if (!actorOrgId && !isAdmin) return [];
  const result = await query<any>(`SELECT m.* FROM deal_messages m JOIN deals d ON d.id=m.deal_id WHERE m.deal_id=$1 AND ($3::boolean OR d.buyer_org_id=$2 OR d.seller_org_id=$2) ORDER BY m.created_at`,[dealId,actorOrgId ?? null,isAdmin]);
  return result.rows.map((row:any)=>({id:row.id,dealId:row.deal_id,senderName:row.sender_name,senderRole:row.sender_role,message:row.message,createdAt:row.created_at}));
}

export async function addDealMessage(input: { dealId: string; senderName: string; senderRole: "buyer" | "seller" | "system"; message: string; senderUserId?: string; actorOrgId?: string; isAdmin?: boolean }) {
  if (await useDemo()) {
    const msg = { ...input, id: `msg-${Date.now()}`, createdAt: new Date().toISOString() };
    demoState.messages.unshift(msg);
    return msg;
  }
  if (!input.senderUserId || (!input.actorOrgId && !input.isAdmin)) return null;
  const allowed = await query<any>(`SELECT id FROM deals WHERE id=$1 AND ($3::boolean OR buyer_org_id=$2 OR seller_org_id=$2)`,[input.dealId,input.actorOrgId ?? null,Boolean(input.isAdmin)]);
  if (!allowed.rows[0]) return null;
  const result = await query<any>(`INSERT INTO deal_messages (deal_id,sender_user_id,sender_name,sender_role,message) VALUES ($1,$2,$3,$4,$5) RETURNING *`,[input.dealId,input.senderUserId,input.senderName,input.senderRole,input.message]);
  const row=result.rows[0]; return {id:row.id,dealId:row.deal_id,senderName:row.sender_name,senderRole:row.sender_role,message:row.message,createdAt:row.created_at};
}

export async function listReviews(dealId?: string, actorOrgId?: string, isAdmin=false) {
  if (await useDemo()) return dealId ? demoState.reviews.filter((x) => x.dealId === dealId) : demoState.reviews;
  if (!actorOrgId && !isAdmin) return [];
  const result = await query<any>(`SELECT r.* FROM reviews r JOIN deals d ON d.id=r.deal_id WHERE ($1::uuid IS NULL OR r.deal_id=$1) AND ($3::boolean OR d.buyer_org_id=$2 OR d.seller_org_id=$2) ORDER BY r.created_at DESC`,[dealId ?? null,actorOrgId ?? null,isAdmin]);
  return result.rows.map((row:any)=>({id:row.id,dealId:row.deal_id,rating:row.rating,comment:row.comment,reviewerName:row.reviewer_name,createdAt:row.created_at}));
}

export async function addReview(input: { dealId: string; rating: number; comment: string; reviewerName: string; reviewerUserId?: string; actorOrgId?: string; isAdmin?: boolean }) {
  if (await useDemo()) {
    const rev = { ...input, id: `rev-${Date.now()}`, createdAt: new Date().toISOString() };
    demoState.reviews.push(rev);
    return rev;
  }
  if (!input.reviewerUserId || (!input.actorOrgId && !input.isAdmin)) return null;
  const result = await query<any>(`INSERT INTO reviews (deal_id,reviewer_user_id,reviewer_name,rating,comment) SELECT d.id,$2,$3,$4,$5 FROM deals d WHERE d.id=$1 AND ($7::boolean OR d.buyer_org_id=$6 OR d.seller_org_id=$6) AND d.stage='completed' ON CONFLICT (deal_id,reviewer_user_id) DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,created_at=now() RETURNING *`,[input.dealId,input.reviewerUserId,input.reviewerName,input.rating,input.comment,input.actorOrgId ?? null,Boolean(input.isAdmin)]);
  const row=result.rows[0]; return row?{id:row.id,dealId:row.deal_id,rating:row.rating,comment:row.comment,reviewerName:row.reviewer_name,createdAt:row.created_at}:null;
}

export async function getFavorites(userId?: string) {
  if (await useDemo()) return demoState.favorites;
  if (!userId) return [];
  const result=await query<any>("SELECT opportunity_id FROM favorites WHERE user_id=$1 ORDER BY created_at DESC",[userId]); return result.rows.map((r:any)=>r.opportunity_id);
}

export async function toggleFavorite(opportunityId: string, userId?: string) {
  if (await useDemo()) {
    const idx = demoState.favorites.indexOf(opportunityId);
    if (idx >= 0) demoState.favorites.splice(idx, 1);
    else demoState.favorites.push(opportunityId);
    return demoState.favorites;
  }
  if (!userId) return [];
  const existing=await query<any>("DELETE FROM favorites WHERE user_id=$1 AND opportunity_id=$2 RETURNING opportunity_id",[userId,opportunityId]);
  if (!existing.rows[0]) await query("INSERT INTO favorites (user_id,opportunity_id) VALUES ($1,$2)",[userId,opportunityId]);
  return getFavorites(userId);
}

export async function listSponsorshipRequests(filters?: { category?: string; city?: string }): Promise<SponsorshipRequest[]> {
  if (await useDemo()) {
    let data = demoState.sponsorshipRequests;
    if (filters?.category && filters.category !== "all") data = data.filter((x) => x.category === filters.category);
    if (filters?.city && filters.city !== "all") data = data.filter((x) => x.city.toLowerCase() === filters.city!.toLowerCase());
    return data;
  }
  const values:unknown[]=[]; const where=["status='open'"];
  if(filters?.category&&filters.category!=="all"){values.push(filters.category);where.push(`category=$${values.length}`)}
  if(filters?.city&&filters.city!=="all"){values.push(filters.city);where.push(`LOWER(city)=LOWER($${values.length})`)}
  const result=await query<any>(`SELECT * FROM sponsorship_requests WHERE ${where.join(" AND ")} ORDER BY created_at DESC`,values);
  return result.rows.map((row:any)=>({id:row.id,organizationNameAr:row.organization_name_ar,organizationNameEn:row.organization_name_en,category:row.category,titleAr:row.title_ar,titleEn:row.title_en,descriptionAr:row.description_ar,descriptionEn:row.description_en,city:row.city,budgetRange:row.budget_range,audienceSize:Number(row.audience_size),status:row.status,createdAt:row.created_at}));
}

export async function createSponsorshipRequest(input: {
  organizationNameAr: string;
  organizationNameEn: string;
  category: OpportunityCategory;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  city: string;
  budgetRange: string;
  audienceSize: number;
  organizationId?: string;
}): Promise<SponsorshipRequest> {
  const request: SponsorshipRequest = {
    ...input,
    id: `req-${randomUUID()}`,
    status: "open",
    createdAt: new Date().toISOString()
  };
  if (await useDemo()) {
    demoState.sponsorshipRequests.unshift(request);
  } else {
    const result=await query<any>(`INSERT INTO sponsorship_requests (organization_id,organization_name_ar,organization_name_en,category,title_ar,title_en,description_ar,description_en,city,budget_range,audience_size) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,[input.organizationId ?? null,input.organizationNameAr,input.organizationNameEn,input.category,input.titleAr,input.titleEn,input.descriptionAr,input.descriptionEn,input.city,input.budgetRange,input.audienceSize]);
    const row=result.rows[0]; return {id:row.id,organizationNameAr:row.organization_name_ar,organizationNameEn:row.organization_name_en,category:row.category,titleAr:row.title_ar,titleEn:row.title_en,descriptionAr:row.description_ar,descriptionEn:row.description_en,city:row.city,budgetRange:row.budget_range,audienceSize:Number(row.audience_size),status:row.status,createdAt:row.created_at};
  }
  return request;
}

export async function register(input: { email: string; password: string; name: string; organizationName: string; role: SessionUser["role"] }): Promise<SessionUser> {
  if (await useDemo()) {
    return { id: `user-${randomUUID()}`, email: input.email, name: input.name, locale: "ar", role: input.role, organizationId: `org-${randomUUID()}`, organizationName: input.organizationName };
  }
  if (!pool) throw new Error("Database unavailable");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query<any>("INSERT INTO organizations (name_en,name_ar,org_type) VALUES ($1,$1,$2) RETURNING id,name_en", [input.organizationName, input.role === "owner" ? "rights_holder" : input.role === "agency" ? "agency" : "brand"]);
    const hash = await bcrypt.hash(input.password, 12);
    const user = await client.query<any>("INSERT INTO users (email,display_name,locale,password_hash) VALUES ($1,$2,'ar',$3) RETURNING id,email,display_name,locale", [input.email.toLowerCase(), input.name, hash]);
    await client.query("INSERT INTO memberships (organization_id,user_id,role) VALUES ($1,$2,$3)", [org.rows[0].id, user.rows[0].id, input.role]);
    await client.query("COMMIT");
    return { id: user.rows[0].id, email: user.rows[0].email, name: user.rows[0].display_name, locale: "ar", role: input.role, organizationId: org.rows[0].id, organizationName: org.rows[0].name_en };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

