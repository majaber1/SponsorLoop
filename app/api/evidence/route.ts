import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const agreementId = searchParams.get("agreementId");
  const deliverableId = searchParams.get("deliverableId");

  try {
    const evidence = await import("@/lib/evidence");
    if (deliverableId) {
      const items = await evidence.getEvidence(deliverableId);
      return NextResponse.json({ evidence: items });
    }
    if (agreementId) {
      const [items, summary] = await Promise.all([
        evidence.listEvidenceByAgreement(agreementId),
        evidence.getEvidenceSummary(agreementId),
      ]);
      return NextResponse.json({ evidence: items, summary });
    }
    return NextResponse.json({ error: "agreementId or deliverableId required" }, { status: 400 });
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
    const evidence = await import("@/lib/evidence");

    switch (action) {
      case "submit": {
        if (!body.deliverableId) return NextResponse.json({ error: "deliverableId required" }, { status: 400 });
        const item = await evidence.submitEvidence({
          agreementId: body.agreementId,
          deliverableId: body.deliverableId,
          evidenceType: body.evidenceType ?? "document",
          collectionMethod: body.source ?? body.collectionMethod ?? "self_reported",
          description: body.description ?? body.title,
          fileUrl: body.fileUrl,
          sourceUrl: body.sourceUrl,
          submittedBy: session.id,
          integrityHash: body.integrityHash,
        });
        return NextResponse.json({ ok: true, evidence: item });
      }
      case "verify": {
        if (!body.evidenceId || !body.result) {
          return NextResponse.json({ error: "evidenceId and result required" }, { status: 400 });
        }
        await evidence.verifyEvidence(body.evidenceId, body.result, session.id, body.notes, body.confidence);
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
