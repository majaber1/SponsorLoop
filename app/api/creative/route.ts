import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const agreementId = searchParams.get("agreementId");
  if (!agreementId) return NextResponse.json({ error: "agreementId required" }, { status: 400 });

  try {
    const { listSubmissions } = await import("@/lib/creative-approval");
    const { listBrandGuidelines } = await import("@/lib/creative-approval");
    const [submissions, guidelines] = await Promise.all([
      listSubmissions(agreementId),
      listBrandGuidelines(session.organizationId),
    ]);
    return NextResponse.json({ submissions, guidelines });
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
    const creative = await import("@/lib/creative-approval");

    switch (action) {
      case "submit": {
        const submission = await creative.submitCreative({
          agreementId: body.agreementId,
          deliverableId: body.deliverableId,
          submittedBy: session.id,
          contentType: body.contentType ?? body.assetType ?? "other",
          fileUrl: body.fileUrl ?? body.assetUrl,
          title: body.title,
          description: body.description,
        });
        return NextResponse.json({ ok: true, submission });
      }
      case "review": {
        if (!body.submissionId || !body.status) {
          return NextResponse.json({ error: "submissionId and status required" }, { status: 400 });
        }
        await creative.reviewCreative(body.submissionId, body.status, session.id, body.comments);
        return NextResponse.json({ ok: true });
      }
      case "upload_guideline": {
        const guideline = await creative.uploadBrandGuideline({
          organizationId: session.organizationId,
          guidelineType: body.guidelineType ?? "requirement",
          name: body.name ?? body.title,
          description: body.description ?? body.notes,
          fileUrl: body.fileUrl ?? body.documentUrl,
        });
        return NextResponse.json({ ok: true, guideline });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
