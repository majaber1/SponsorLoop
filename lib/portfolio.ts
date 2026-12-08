import { query, pool } from "./db";

export type AllocationStatus = "proposed" | "reserved" | "committed" | "spent" | "cancelled" | "reallocated";

export type SponsorshipPortfolio = {
  id: string;
  organizationId: string;
  name: string;
  totalBudget: string;
  currency: string;
  startDate: string;
  endDate: string;
  strategy: "single" | "multi" | "annual" | "quarterly" | "monthly" | "recurring";
  preferences: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type PortfolioAllocation = {
  id: string;
  portfolioId: string;
  opportunityId: string | null;
  packageId: string | null;
  amount: string;
  status: AllocationStatus;
  description: string | null;
  agreementId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PortfolioSummary = {
  total: string;
  allocated: string;
  reserved: string;
  committed: string;
  spent: string;
  available: string;
  cancelled: string;
  fees: string;
};

function rowToPortfolio(r: Record<string, unknown>): SponsorshipPortfolio {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string,
    name: r.name as string,
    totalBudget: String(r.total_budget),
    currency: r.currency as string,
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    strategy: r.strategy as SponsorshipPortfolio["strategy"],
    preferences: (r.preferences as Record<string, unknown>) ?? {},
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function rowToAllocation(r: Record<string, unknown>): PortfolioAllocation {
  return {
    id: r.id as string,
    portfolioId: r.portfolio_id as string,
    opportunityId: r.opportunity_id as string | null,
    packageId: r.package_id as string | null,
    amount: String(r.amount),
    status: r.status as AllocationStatus,
    description: r.description as string | null,
    agreementId: r.agreement_id as string | null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function createPortfolio(params: {
  organizationId: string;
  name: string;
  totalBudget: string;
  currency?: string;
  startDate: string;
  endDate: string;
  strategy?: SponsorshipPortfolio["strategy"];
  preferences?: Record<string, unknown>;
}): Promise<SponsorshipPortfolio> {
  if (Number(params.totalBudget) <= 0) throw new Error("Budget must be positive");
  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO sponsorship_portfolios (organization_id, name, total_budget, currency, start_date, end_date, strategy, preferences)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      params.organizationId, params.name, params.totalBudget,
      params.currency ?? "SAR", params.startDate, params.endDate,
      params.strategy ?? "single", JSON.stringify(params.preferences ?? {}),
    ],
  );
  return rowToPortfolio(rows[0]);
}

export async function getPortfolio(id: string): Promise<SponsorshipPortfolio | null> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM sponsorship_portfolios WHERE id = $1",
    [id],
  );
  return rows[0] ? rowToPortfolio(rows[0]) : null;
}

export async function listPortfolios(organizationId: string): Promise<SponsorshipPortfolio[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM sponsorship_portfolios WHERE organization_id = $1 ORDER BY created_at DESC",
    [organizationId],
  );
  return rows.map(rowToPortfolio);
}

export async function getPortfolioSummary(portfolioId: string): Promise<PortfolioSummary> {
  const { rows: pRows } = await query<{ total_budget: string }>(
    "SELECT total_budget FROM sponsorship_portfolios WHERE id = $1",
    [portfolioId],
  );
  const total = pRows[0]?.total_budget ?? "0";

  const { rows: agg } = await query<Record<string, string>>(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE status != 'cancelled' AND status != 'reallocated'), 0)::text AS allocated,
       COALESCE(SUM(amount) FILTER (WHERE status = 'reserved'), 0)::text AS reserved,
       COALESCE(SUM(amount) FILTER (WHERE status = 'committed'), 0)::text AS committed,
       COALESCE(SUM(amount) FILTER (WHERE status = 'spent'), 0)::text AS spent,
       COALESCE(SUM(amount) FILTER (WHERE status = 'cancelled'), 0)::text AS cancelled
     FROM portfolio_allocations WHERE portfolio_id = $1`,
    [portfolioId],
  );
  const r = agg[0];
  const allocated = r?.allocated ?? "0";
  const available = String(Number(total) - Number(allocated));
  return {
    total,
    allocated,
    reserved: r?.reserved ?? "0",
    committed: r?.committed ?? "0",
    spent: r?.spent ?? "0",
    available,
    cancelled: r?.cancelled ?? "0",
    fees: "0",
  };
}

export async function checkBudgetAvailable(portfolioId: string, amount: string): Promise<boolean> {
  const summary = await getPortfolioSummary(portfolioId);
  return Number(summary.available) >= Number(amount);
}

export async function createAllocation(params: {
  portfolioId: string;
  opportunityId?: string;
  packageId?: string;
  amount: string;
  description?: string;
}): Promise<PortfolioAllocation> {
  if (!pool) throw new Error("Database not configured");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: pRows } = await client.query(
      "SELECT total_budget FROM sponsorship_portfolios WHERE id = $1 FOR UPDATE",
      [params.portfolioId],
    );
    if (!pRows[0]) throw new Error("Portfolio not found");

    const { rows: agg } = await client.query(
      `SELECT COALESCE(SUM(amount), 0)::text AS allocated
       FROM portfolio_allocations
       WHERE portfolio_id = $1 AND status NOT IN ('cancelled', 'reallocated')`,
      [params.portfolioId],
    );
    const allocated = Number(agg[0].allocated);
    const total = Number(pRows[0].total_budget);
    const requested = Number(params.amount);

    if (allocated + requested > total) {
      await client.query("ROLLBACK");
      throw new Error(`Insufficient budget: ${total - allocated} available, ${requested} requested`);
    }

    const { rows } = await client.query(
      `INSERT INTO portfolio_allocations (portfolio_id, opportunity_id, package_id, amount, description, status)
       VALUES ($1, $2, $3, $4, $5, 'reserved')
       RETURNING *`,
      [params.portfolioId, params.opportunityId ?? null, params.packageId ?? null, params.amount, params.description ?? null],
    );

    await client.query("COMMIT");
    return rowToAllocation(rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function updateAllocationStatus(id: string, status: AllocationStatus): Promise<void> {
  await query(
    "UPDATE portfolio_allocations SET status = $2, updated_at = now() WHERE id = $1",
    [id, status],
  );
}

export async function cancelAllocation(id: string): Promise<void> {
  await query(
    "UPDATE portfolio_allocations SET status = 'cancelled', updated_at = now() WHERE id = $1",
    [id],
  );
}

export async function reallocate(
  fromId: string,
  toParams: { portfolioId: string; opportunityId?: string; packageId?: string; amount: string; description?: string },
): Promise<PortfolioAllocation> {
  if (!pool) throw new Error("Database not configured");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "UPDATE portfolio_allocations SET status = 'reallocated', updated_at = now() WHERE id = $1",
      [fromId],
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  return createAllocation(toParams);
}
