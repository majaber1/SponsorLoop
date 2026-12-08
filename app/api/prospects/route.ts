import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const status = searchParams.get("status");
  const entityType = searchParams.get("type");
  const q = searchParams.get("q");

  try {
    const crm = await import("@/lib/prospect-crm");
    if (id) {
      const prospect = await crm.getProspect(id);
      return NextResponse.json({ prospect });
    }
    if (q) {
      const results = await crm.searchProspects(q);
      return NextResponse.json({ prospects: results });
    }
    type Filters = NonNullable<Parameters<typeof crm.listProspects>[0]>;
    const filters: Filters = {};
    if (status) filters.status = status as Filters["status"];
    if (entityType) filters.entityType = entityType as Filters["entityType"];
    const prospects = await crm.listProspects(filters);
    const summary = await crm.getProspectSummary();
    return NextResponse.json({ prospects, summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { action } = body;

  try {
    const crm = await import("@/lib/prospect-crm");

    switch (action) {
      case "advance": {
        if (!body.prospectId || !body.newStatus) {
          return NextResponse.json({ error: "prospectId and newStatus required" }, { status: 400 });
        }
        const updated = await crm.advanceStatus(body.prospectId, body.newStatus);
        return NextResponse.json({ ok: true, prospect: updated });
      }
      case "update": {
        if (!body.prospectId) return NextResponse.json({ error: "prospectId required" }, { status: 400 });
        const updated = await crm.updateProspect(body.prospectId, body.updates ?? {});
        return NextResponse.json({ ok: true, prospect: updated });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
