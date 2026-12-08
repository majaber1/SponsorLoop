import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { listConsents, checkPublicationGate } = await import("@/lib/consent");
    const [consents, publicationGate] = await Promise.all([
      listConsents(session.organizationId),
      checkPublicationGate(session.organizationId),
    ]);
    return NextResponse.json({ consents, publicationGate });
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
    const consent = await import("@/lib/consent");

    switch (action) {
      case "grant": {
        if (!body.consentType) return NextResponse.json({ error: "consentType required" }, { status: 400 });
        const record = await consent.grantConsent({
          organizationId: session.organizationId,
          grantedBy: session.id,
          consentType: body.consentType,
          policyVersion: body.policyVersion ?? "1.0",
          scope: body.scope ?? "organization",
          evidence: body.evidence,
        });
        return NextResponse.json({ ok: true, record });
      }
      case "withdraw": {
        if (!body.consentType) return NextResponse.json({ error: "consentType required" }, { status: 400 });
        await consent.withdrawConsent(session.organizationId, body.consentType, session.id);
        return NextResponse.json({ ok: true });
      }
      case "approve_publication": {
        const approval = await consent.approvePublication({
          organizationId: session.organizationId,
          approvedBy: session.id,
          profileVersion: body.profileVersion ?? "1.0",
          brandAssetsApproved: body.brandAssetsApproved ?? false,
          logoApproved: body.logoApproved ?? false,
        });
        return NextResponse.json({ ok: true, approval });
      }
      case "revoke_publication": {
        if (!body.approvalId) return NextResponse.json({ error: "approvalId required" }, { status: 400 });
        await consent.revokePublication(body.approvalId, session.id, body.reason ?? "User requested");
        return NextResponse.json({ ok: true });
      }
      case "submit_verification": {
        const verification = await consent.submitCorporateVerification({
          organizationId: session.organizationId,
          verifiedEmail: body.verifiedEmail ?? true,
          registrationNumber: body.registrationNumber,
          representativeName: body.representativeName ?? session.name,
          representativeTitle: body.representativeTitle,
          documentUrls: body.documentUrls,
        });
        return NextResponse.json({ ok: true, verification });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
