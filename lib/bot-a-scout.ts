import { query } from "./db";
import { AgentJob, completeJob, failJob, recordRun, incrementBudgetUsage } from "./agent-runtime";
import { shouldExecute } from "./orchestrator";

export type DiscoverySource = "brave_search" | "youtube_data" | "manual" | "csv_import" | "referral";

export type DiscoveredEntity = {
  name: string;
  entityType: "sponsor" | "creator" | "event" | "exhibition" | "podcast";
  source: DiscoverySource;
  sourceUrl: string | null;
  website: string | null;
  industry: string | null;
  country: string;
  city: string | null;
  description: string | null;
  commercialSignals: string[];
  opportunityScore: number;
  confidence: "high" | "medium" | "low";
};

export type QualificationResult = {
  prospectId: string;
  qualified: boolean;
  score: number;
  reasons: string[];
  disqualifyReason?: string;
};

async function discoverSponsors(params: {
  industries?: string[];
  regions?: string[];
  limit?: number;
}): Promise<{ discovered: number; qualified: number; skipped: number }> {
  const limit = params.limit ?? 20;
  const industries = params.industries ?? ["technology", "retail", "automotive", "fmcg", "telecom"];
  const regions = params.regions ?? ["SA", "AE", "KW", "BH", "QA"];

  let discovered = 0;
  let qualified = 0;
  let skipped = 0;

  for (const industry of industries) {
    for (const region of regions) {
      if (discovered >= limit) break;

      const { rows: existing } = await query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM prospect_crm
         WHERE industry = $1 AND country_code = $2 AND crm_status NOT IN ('rejected','opted_out','suspended')`,
        [industry, region],
      );
      if (Number(existing[0]?.cnt ?? 0) > 50) {
        skipped++;
        continue;
      }

      const searchResults = await executeSearch({
        query: `${industry} companies sponsors ${region} 2024 2025`,
        source: "brave_search",
        maxResults: 5,
      });

      for (const result of searchResults) {
        const dedupKey = result.website
          ? `web:${new URL(result.website).hostname.replace("www.", "")}`
          : `name:${result.name.toLowerCase().replace(/\s+/g, "_")}`;

        const { rows: dup } = await query<{ id: string }>(
          "SELECT id FROM prospect_crm WHERE dedup_key = $1 LIMIT 1",
          [dedupKey],
        );
        if (dup[0]) { skipped++; continue; }

        await query(
          `INSERT INTO prospect_crm (entity_name, entity_type, industry, website, country_code, city,
           description, commercial_signals, opportunity_score, information_confidence,
           source_url, crm_status, dedup_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'discovered', $12)`,
          [
            result.name, "sponsor", industry, result.website, region, result.city,
            result.description, JSON.stringify(result.commercialSignals),
            result.opportunityScore, result.confidence, result.sourceUrl, dedupKey,
          ],
        );
        discovered++;

        if (result.opportunityScore >= 60) {
          qualified++;
        }
      }
    }
  }

  return { discovered, qualified, skipped };
}

async function discoverCreators(params: {
  platforms?: string[];
  categories?: string[];
  limit?: number;
}): Promise<{ discovered: number; qualified: number; skipped: number }> {
  const limit = params.limit ?? 20;
  const categories = params.categories ?? ["technology", "lifestyle", "gaming", "sports", "food"];

  let discovered = 0;
  let qualified = 0;
  let skipped = 0;

  for (const category of categories) {
    if (discovered >= limit) break;

    const searchResults = await executeSearch({
      query: `top ${category} content creators Saudi Arabia influencers`,
      source: "brave_search",
      maxResults: 5,
    });

    for (const result of searchResults) {
      const dedupKey = result.website
        ? `web:${new URL(result.website).hostname.replace("www.", "")}`
        : `name:${result.name.toLowerCase().replace(/\s+/g, "_")}`;

      const { rows: dup } = await query<{ id: string }>(
        "SELECT id FROM prospect_crm WHERE dedup_key = $1 LIMIT 1",
        [dedupKey],
      );
      if (dup[0]) { skipped++; continue; }

      await query(
        `INSERT INTO prospect_crm (entity_name, entity_type, industry, website, country_code, city,
         description, commercial_signals, opportunity_score, information_confidence,
         source_url, crm_status, dedup_key)
         VALUES ($1, $2, $3, $4, 'SA', $5, $6, $7, $8, $9, $10, 'discovered', $11)`,
        [
          result.name, "creator", category, result.website, result.city,
          result.description, JSON.stringify(result.commercialSignals),
          result.opportunityScore, result.confidence, result.sourceUrl, dedupKey,
        ],
      );
      discovered++;

      if (result.opportunityScore >= 55) {
        qualified++;
      }
    }
  }

  return { discovered, qualified, skipped };
}

async function qualifyProspects(params: {
  batchSize?: number;
}): Promise<QualificationResult[]> {
  const batchSize = params.batchSize ?? 10;
  const results: QualificationResult[] = [];

  const { rows: prospects } = await query<Record<string, unknown>>(
    `SELECT * FROM prospect_crm
     WHERE crm_status = 'discovered' AND opportunity_score IS NOT NULL
     ORDER BY opportunity_score DESC
     LIMIT $1`,
    [batchSize],
  );

  for (const p of prospects) {
    const score = Number(p.opportunity_score ?? 0);
    const signals = (p.commercial_signals as string[]) ?? [];
    const reasons: string[] = [];

    if (score >= 70) reasons.push("High opportunity score");
    if (signals.length >= 2) reasons.push(`${signals.length} commercial signals detected`);
    if (p.website) reasons.push("Website presence verified");
    if (p.contact_email) reasons.push("Contact information available");

    const qualified = score >= 50 && reasons.length >= 2;

    if (qualified) {
      await query(
        "UPDATE prospect_crm SET crm_status = 'qualified', updated_at = now() WHERE id = $1",
        [p.id],
      );
    }

    results.push({
      prospectId: p.id as string,
      qualified,
      score,
      reasons,
      disqualifyReason: qualified ? undefined : "Insufficient signals or low score",
    });
  }

  return results;
}

async function executeSearch(params: {
  query: string;
  source: DiscoverySource;
  maxResults: number;
}): Promise<DiscoveredEntity[]> {
  const results: DiscoveredEntity[] = [];

  if (params.source === "brave_search") {
    const apiKey = process.env.BRAVE_SEARCH_API_KEY;
    if (!apiKey) return results;

    try {
      const url = new URL("https://api.search.brave.com/res/v1/web/search");
      url.searchParams.set("q", params.query);
      url.searchParams.set("count", String(params.maxResults));
      url.searchParams.set("safesearch", "strict");

      const resp = await fetch(url.toString(), {
        headers: { "X-Subscription-Token": apiKey, Accept: "application/json" },
      });
      if (!resp.ok) return results;

      const data = (await resp.json()) as {
        web?: { results?: Array<{ title: string; url: string; description: string }> };
      };

      for (const r of data.web?.results ?? []) {
        let hostname = "";
        try { hostname = new URL(r.url).hostname; } catch { continue; }

        const signals: string[] = [];
        const desc = (r.description ?? "").toLowerCase();
        if (desc.includes("sponsor")) signals.push("sponsorship_mention");
        if (desc.includes("partner")) signals.push("partnership_mention");
        if (desc.includes("advertis")) signals.push("advertising_mention");
        if (desc.includes("brand")) signals.push("brand_mention");

        results.push({
          name: r.title.replace(/ - .*$/, "").trim(),
          entityType: "sponsor",
          source: "brave_search",
          sourceUrl: r.url,
          website: `https://${hostname}`,
          industry: null,
          country: "SA",
          city: null,
          description: r.description,
          commercialSignals: signals,
          opportunityScore: Math.min(100, 40 + signals.length * 15),
          confidence: signals.length >= 2 ? "high" : signals.length === 1 ? "medium" : "low",
        });
      }
    } catch {
      // Search API unavailable — return empty results
    }
  }

  return results;
}

export async function executeBotA(job: AgentJob): Promise<void> {
  const startTime = Date.now();
  const runId = await recordRun({
    jobId: job.id,
    agentType: "scout_a",
    status: "running",
  });

  try {
    const decision = await shouldExecute("scout_a");
    if (!decision.allowed) {
      await completeJob(job.id, { skipped: true, reason: decision.reason });
      await recordRun({
        jobId: job.id,
        agentType: "scout_a",
        status: "completed",
        metrics: { durationMs: Date.now() - startTime },
        logEntries: [{ event: "skipped", reason: decision.reason }],
      });
      return;
    }

    let result: { discovered: number; qualified: number; skipped: number };
    const jobType = job.jobType;

    switch (jobType) {
      case "discover_sponsors":
        result = await discoverSponsors(job.inputData as Parameters<typeof discoverSponsors>[0]);
        break;
      case "discover_creators":
        result = await discoverCreators(job.inputData as Parameters<typeof discoverCreators>[0]);
        break;
      case "qualify_leads": {
        const qualResults = await qualifyProspects(job.inputData as Parameters<typeof qualifyProspects>[0]);
        result = {
          discovered: 0,
          qualified: qualResults.filter(r => r.qualified).length,
          skipped: qualResults.filter(r => !r.qualified).length,
        };
        break;
      }
      default:
        throw new Error(`Unknown job type for Bot A: ${jobType}`);
    }

    await incrementBudgetUsage("scout_a", 1);

    await completeJob(job.id, {
      ...result,
      executedAt: new Date().toISOString(),
      jobType,
    });

    await recordRun({
      jobId: job.id,
      agentType: "scout_a",
      status: "completed",
      metrics: {
        entitiesDiscovered: result.discovered,
        entitiesQualified: result.qualified,
        entitiesSkipped: result.skipped,
        durationMs: Date.now() - startTime,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await failJob(job.id, message);
    await recordRun({
      jobId: job.id,
      agentType: "scout_a",
      status: "failed",
      metrics: { errorsEncountered: 1, durationMs: Date.now() - startTime },
      logEntries: [{ event: "error", message }],
    });
  }
}
