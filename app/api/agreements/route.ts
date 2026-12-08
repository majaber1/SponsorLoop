import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const agreementId = searchParams.get("id");

  try {
    const { getAgreement, listAgreements } = await import("@/lib/agreements");
    if (agreementId) {
      const agreement = await getAgreement(agreementId);
      return NextResponse.json({ agreement });
    }
    const agreements = await listAgreements(session.organizationId);
    return NextResponse.json({ agreements });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  try {
    const agreements = await import("@/lib/agreements");

    switch (action) {
      case "create": {
        const agreement = await agreements.createAgreement({
          dealId: body.dealId,
          allocationId: body.allocationId,
          sponsorOrgId: body.sponsorOrgId ?? session.organizationId,
          creatorOrgId: body.creatorOrgId,
          title: body.title,
          totalValue: body.totalValue,
          currency: body.currency ?? "SAR",
          startDate: body.startDate,
          endDate: body.endDate,
          terms: body.termsSummary,
        });
        return NextResponse.json({ ok: true, agreement });
      }
      case "accept": {
        if (!body.agreementId) return NextResponse.json({ error: "agreementId required" }, { status: 400 });
        const role = body.role ?? (session.role === "advertiser" ? "sponsor" : "creator");
        await agreements.acceptAgreement(body.agreementId, role, session.id);
        return NextResponse.json({ ok: true });
      }
      case "add_deliverable": {
        if (!body.agreementId) return NextResponse.json({ error: "agreementId required" }, { status: 400 });
        const deliverable = await agreements.addDeliverable({
          agreementId: body.agreementId,
          title: body.titleEn ?? body.title,
          description: body.titleAr ?? body.description,
          responsibleParty: body.responsibleParty ?? "creator",
          quantity: body.quantity ?? 1,
          deadline: body.deadline,
          financialValue: body.financialValue,
          acceptanceCriteria: body.acceptanceCriteria,
          requiredEvidence: body.requiredEvidenceTypes ?? [],
          relatedMilestoneId: body.relatedMilestoneId,
        });
        return NextResponse.json({ ok: true, deliverable });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
