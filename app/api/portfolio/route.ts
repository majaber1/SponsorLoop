import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const portfolioId = searchParams.get("id");

  try {
    const { getPortfolio, listPortfolios, getPortfolioSummary } = await import("@/lib/portfolio");
    if (portfolioId) {
      const [portfolio, summary] = await Promise.all([
        getPortfolio(portfolioId),
        getPortfolioSummary(portfolioId),
      ]);
      return NextResponse.json({ portfolio, summary });
    }
    const portfolios = await listPortfolios(session.organizationId);
    return NextResponse.json({ portfolios });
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
    const portfolio = await import("@/lib/portfolio");

    switch (action) {
      case "create": {
        const result = await portfolio.createPortfolio({
          organizationId: session.organizationId,
          name: body.nameEn ?? body.name,
          totalBudget: body.totalBudget,
          currency: body.currency ?? "SAR",
          startDate: body.startDate,
          endDate: body.endDate,
          strategy: body.durationType ?? body.strategy ?? "single",
          preferences: {
            desiredOpportunities: body.desiredOpportunities,
            preferredIndustries: body.preferredIndustries ?? [],
            preferredPlatforms: body.preferredPlatforms ?? [],
            targetAudience: body.targetAudience ?? [],
            geographicPreferences: body.geographicPreferences ?? [],
            objectives: body.objectives ?? [],
            minPerOpportunity: body.minPerOpportunity,
            maxPerOpportunity: body.maxPerOpportunity,
            approvalPolicy: body.approvalPolicy ?? "manual",
          },
        });
        return NextResponse.json({ ok: true, portfolio: result });
      }
      case "allocate": {
        if (!body.portfolioId || !body.amount) {
          return NextResponse.json({ error: "portfolioId and amount required" }, { status: 400 });
        }
        const allocation = await portfolio.createAllocation({
          portfolioId: body.portfolioId,
          opportunityId: body.opportunityId,
          packageId: body.packageId,
          amount: body.amount,
          description: body.description,
        });
        return NextResponse.json({ ok: true, allocation });
      }
      case "cancel_allocation": {
        if (!body.allocationId) return NextResponse.json({ error: "allocationId required" }, { status: 400 });
        await portfolio.cancelAllocation(body.allocationId);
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
