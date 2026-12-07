import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { query } from "@/lib/db";
import { assertDealAccess, contractHash } from "@/lib/operations";
import { generateStructured } from "@/lib/openai";
export async function GET(_: Request, { params }: {
    params: Promise<{
        id: string;
    }>;
}) { const u = await getSession(); if (!u)
    return NextResponse.json({ error: "Authentication required" }, { status: 401 }); const { id } = await params; const d = await assertDealAccess(id, u.organizationId, u.role === "admin"); if (!d)
    return NextResponse.json({ error: "Not authorized" }, { status: 404 }); const [p, c, a, pay, docs, outbox, disputes, policy] = await Promise.all([query("SELECT * FROM deal_proposals WHERE deal_id=$1 ORDER BY version DESC", [id]), query("SELECT * FROM deal_contracts WHERE deal_id=$1", [id]), query("SELECT * FROM deal_approvals WHERE deal_id=$1 ORDER BY created_at DESC", [id]), query("SELECT * FROM deal_payments WHERE deal_id=$1 ORDER BY created_at DESC", [id]), query("SELECT id,category,file_name,content_type,size_bytes,status,created_at FROM deal_documents WHERE deal_id=$1 ORDER BY created_at DESC", [id]), query("SELECT id,to_email,subject,status,error,created_at,sent_at FROM email_outbox WHERE deal_id=$1 ORDER BY created_at DESC", [id]), query("SELECT * FROM deal_disputes WHERE deal_id=$1 ORDER BY created_at DESC", [id]), query("SELECT * FROM workflow_policies WHERE policy_key='sponsorship_deal_v1'")]); return NextResponse.json({ data: { deal: d, proposals: p.rows, contract: c.rows[0] || null, approvals: a.rows, payments: pay.rows, documents: docs.rows, outbox: outbox.rows, disputes: disputes.rows, policy: policy.rows[0], aiConfigured: Boolean(process.env.OPENAI_API_KEY), storageConfigured: ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].every(k => process.env[k]), emailConfigured: false, paymentConfigured: Boolean(process.env.PSP_PROVIDER), signatureConfigured: Boolean(process.env.E_SIGNATURE_PROVIDER) } }); }
export async function POST(req: Request, { params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const u = await getSession();
    if (!u)
        return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    const { id } = await params;
    const d = await assertDealAccess(id, u.organizationId, u.role === "admin");
    if (!d)
        return NextResponse.json({ error: "Not authorized" }, { status: 404 });
    const b = await req.json(), action = String(b.action || "");
    if (action === "createProposal") {
        const v = await query<any>("SELECT COALESCE(MAX(version),0)+1 version FROM deal_proposals WHERE deal_id=$1", [id]);
        const r = await query<any>("INSERT INTO deal_proposals(deal_id,version,amount,currency,deliverables,timeline,exclusivity,notes,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *", [id, v.rows[0].version, b.amount, b.currency || "SAR", JSON.stringify(b.deliverables || []), JSON.stringify(b.timeline || []), b.exclusivity || null, b.notes || null, u.id]);
        await query("UPDATE deals SET stage='offer_submitted',agreed_amount=$2,updated_at=now() WHERE id=$1", [id, b.amount]);
        return NextResponse.json({ data: r.rows[0] }, { status: 201 });
    }
    if (action === "draftProposalWithAi") {
        if (!process.env.OPENAI_API_KEY)
            return NextResponse.json({ error: "openai_not_configured", required: ["OPENAI_API_KEY"] }, { status: 503 });
        const amount = Number(b.amount || d.agreed_amount || 10000);
        const ai = await generateStructured<{
            deliverables: string[];
            timeline: string[];
            exclusivity: string;
            notes: string;
        }>({ name: "sponsorship_proposal_draft", instructions: "You draft practical sponsorship proposals for review in Saudi Arabia. Use only the supplied deal facts. Never claim audience reach, performance, approvals, rights, dates, or inventory that were not supplied. Do not provide legal advice. State assumptions explicitly in notes. Return concise Arabic wording suitable for a bilingual marketplace workflow.", input: { dealId: id, title: d.title, stage: d.stage, amount, currency: d.currency || "SAR", request: b.brief || "Create a conservative sponsorship proposal draft for human review." }, schema: { type: "object", additionalProperties: false, properties: { deliverables: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 8 }, timeline: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 8 }, exclusivity: { type: "string" }, notes: { type: "string" } }, required: ["deliverables", "timeline", "exclusivity", "notes"] } });
        if (!ai)
            return NextResponse.json({ error: "openai_generation_failed" }, { status: 502 });
        const v = await query<any>("SELECT COALESCE(MAX(version),0)+1 version FROM deal_proposals WHERE deal_id=$1", [id]);
        const notes = `${ai.data.notes}\n\nAI-assisted draft (${ai.model}); requires human review.`;
        const r = await query<any>("INSERT INTO deal_proposals(deal_id,version,amount,currency,deliverables,timeline,exclusivity,notes,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *", [id, v.rows[0].version, amount, d.currency || "SAR", JSON.stringify(ai.data.deliverables), JSON.stringify(ai.data.timeline), ai.data.exclusivity, notes, u.id]);
        await query("UPDATE deals SET stage='offer_submitted',agreed_amount=$2,updated_at=now() WHERE id=$1", [id, amount]);
        return NextResponse.json({ data: r.rows[0], ai: { model: ai.model, responseId: ai.responseId }, notice: "ai_draft_requires_human_review" }, { status: 201 });
    }
    if (action === "createContract") {
        const terms = { governingLaw: "Kingdom of Saudi Arabia", platformFeePercent: 5, scope: b.scope || "Sponsorship rights and agreed deliverables", deliverables: b.deliverables || [], paymentSchedule: b.paymentSchedule || [{ percent: 50, event: "signature" }, { percent: 50, event: "evidence_approved" }], creativeApproval: "Written approval required before publication", measurement: b.measurement || ["reach", "engagement", "deliverable evidence"], cancellation: b.cancellation || "As agreed in proposal; material breach permits termination", disputeProcess: ["direct_negotiation", "platform_mediation", "competent_saudi_authority_or_agreed_arbitration"], dataAndIP: "Usage rights limited to the term, channels and territory stated in the proposal" };
        const r = await query<any>("INSERT INTO deal_contracts(deal_id,template_key,terms,signature_hash) VALUES($1,'sponsorloop_sponsorship_v1',$2,$3) ON CONFLICT(deal_id) DO UPDATE SET terms=EXCLUDED.terms,signature_hash=EXCLUDED.signature_hash,version=deal_contracts.version+1,status='draft',seller_approved_at=NULL,buyer_approved_at=NULL RETURNING *", [id, JSON.stringify(terms), contractHash(id, terms)]);
        await query("UPDATE deals SET stage='contract_draft',updated_at=now() WHERE id=$1", [id]);
        return NextResponse.json({ data: r.rows[0], notice: "draft_not_legal_advice" }, { status: 201 });
    }
    if (action === "approve") {
        const type = String(b.approvalType || "commercial"), decision = String(b.decision || "approved");
        await query("INSERT INTO deal_approvals(deal_id,organization_id,approval_type,decision,notes,actor_user_id) VALUES($1,$2,$3,$4,$5,$6)", [id, u.organizationId, type, decision, b.notes || null, u.id]);
        const side = d.seller_org_id === u.organizationId ? "seller" : "buyer";
        if (type === "contract" && decision === "approved") {
            const field = side === "seller" ? "seller_approved_at" : "buyer_approved_at";
            await query(`UPDATE deal_contracts SET ${field}=now(),status=CASE WHEN ${field} IS NULL THEN status ELSE status END WHERE deal_id=$1`, [id]);
            const both = await query<any>("SELECT * FROM deal_contracts WHERE deal_id=$1", [id]);
            const c = both.rows[0];
            if (c?.seller_approved_at && c?.buyer_approved_at)
                await query("UPDATE deal_contracts SET status='approved' WHERE deal_id=$1", [id]);
            await query("UPDATE deals SET stage=$2,updated_at=now() WHERE id=$1", [id, side === "seller" ? "seller_approved" : "buyer_approved"]);
        }
        return NextResponse.json({ ok: true, approvedBy: side });
    }
    if (action === "requestSignature") {
        if (!process.env.E_SIGNATURE_PROVIDER)
            return NextResponse.json({ error: "electronic_signature_provider_not_configured", required: ["E_SIGNATURE_PROVIDER", "E_SIGNATURE_API_KEY"] }, { status: 409 });
        await query("UPDATE deal_contracts SET status='signature_pending',signature_provider=$2 WHERE deal_id=$1", [id, process.env.E_SIGNATURE_PROVIDER]);
        await query("UPDATE deals SET stage='signature_pending',updated_at=now() WHERE id=$1", [id]);
        return NextResponse.json({ ok: true });
    }
    if (action === "recordPayment") {
        const r = await query<any>("INSERT INTO deal_payments(deal_id,milestone,amount,currency,provider,external_reference,proof_object_key) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *", [id, b.milestone || "sponsorship", b.amount, b.currency || "SAR", b.provider || "bank_transfer", b.externalReference || null, b.proofObjectKey || null]);
        return NextResponse.json({ data: r.rows[0], notice: "record_only_no_funds_held" }, { status: 201 });
    }
    if (action === "notify")
        return NextResponse.json({ error: "verified_email_delivery_unavailable" }, { status: 503 });
    if (action === "openDispute") {
        const r = await query<any>("INSERT INTO deal_disputes(deal_id,opened_by_org_id,reason,description,evidence) VALUES($1,$2,$3,$4,$5) RETURNING *", [id, u.organizationId, b.reason, b.description, JSON.stringify(b.evidence || [])]);
        return NextResponse.json({ data: r.rows[0] }, { status: 201 });
    }
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
