import type { ShowcaseEntity, ShowcasePackage } from "./showcase";
import { SHOWCASE_SPONSORS, SHOWCASE_SEEKERS } from "./showcase";
import { query } from "./db";

export type EnhancedMatchResult = {
  sponsorSlug: string;
  seekerSlug: string;
  sponsorName: string;
  seekerName: string;
  matchScore: number;
  scoreComponents: ScoreComponents;
  commercialRationale: string;
  audienceAlignment: string;
  proposedPackage: string;
  recommendedBudget: number;
  expectedDeliverables: string[];
  estimatedImpact: { reach: number; engagementRate: string; expectedROI: string };
  potentialRisks: string[];
  nextAction: string;
  isEstimate: boolean;
  dataSources: string[];
};

type ScoreComponents = {
  audienceOverlap: number;
  objectiveAlignment: number;
  budgetFit: number;
  geographicRelevance: number;
  industryAffinity: number;
  reachPotential: number;
  brandSafety: number;
  timingFit: number;
};

function clamp(v: number) {
  return Math.max(0, Math.min(100, v));
}

function overlapScore(a: readonly string[], b: readonly string[]): number {
  if (!a.length || !b.length) return 50;
  const setB = new Set(b.map(s => s.toLowerCase()));
  const hits = a.filter(s => setB.has(s.toLowerCase())).length;
  return clamp(40 + (hits / Math.max(a.length, 1)) * 60);
}

function audienceOverlap(sponsor: typeof SHOWCASE_SPONSORS[number], seeker: typeof SHOWCASE_SEEKERS[number]): number {
  const sponsorAudience = sponsor.target_audience;
  const seekerAudience = seeker.target_audience;
  const base = overlapScore(sponsorAudience, seekerAudience);

  const sDem = sponsor.audience_demographics as Record<string, unknown>;
  const kDem = seeker.audience_demographics as Record<string, unknown>;
  const interestBonus = overlapScore(
    (sDem.interests as string[] | undefined) ?? [],
    (kDem.interests as string[] | undefined) ?? [],
  );
  return clamp(Math.round(base * 0.6 + interestBonus * 0.4));
}

function objectiveAlignment(sponsor: typeof SHOWCASE_SPONSORS[number], seeker: typeof SHOWCASE_SEEKERS[number]): number {
  const sponsorObj = sponsor.objectives;
  const seekerObj = seeker.objectives;
  return overlapScore(sponsorObj, seekerObj);
}

function budgetFit(sponsor: typeof SHOWCASE_SPONSORS[number], pkg: ShowcasePackage | undefined): number {
  if (!pkg) return 50;
  const max = sponsor.budget_range_max;
  const min = sponsor.budget_range_min;
  if (pkg.price <= min * 0.5) return 95;
  if (pkg.price <= min) return 90;
  if (pkg.price <= (min + max) / 2) return 85;
  if (pkg.price <= max) return 70;
  if (pkg.price <= max * 1.15) return 45;
  return 20;
}

function geographicRelevance(sponsor: typeof SHOWCASE_SPONSORS[number], seeker: typeof SHOWCASE_SEEKERS[number]): number {
  if (sponsor.city === seeker.city) return 100;
  if (sponsor.country_code === seeker.country_code) return 80;
  return 55;
}

function industryAffinity(sponsor: typeof SHOWCASE_SPONSORS[number], seeker: typeof SHOWCASE_SEEKERS[number]): number {
  const affinityMap: Record<string, string[]> = {
    "cloud computing and technology": ["technology and digital media", "fashion and e-commerce"],
    "perfumes, beauty, lifestyle, and retail": ["fashion and e-commerce", "food, exhibitions, and commercial events"],
    "food and beverages": ["food, exhibitions, and commercial events", "technology and digital media"],
  };
  const related = affinityMap[sponsor.industry.toLowerCase()] ?? [];
  if (related.some(r => seeker.industry.toLowerCase().includes(r.toLowerCase()))) return 90;
  return 55;
}

function selectBestPackage(
  sponsor: typeof SHOWCASE_SPONSORS[number],
  seeker: typeof SHOWCASE_SEEKERS[number],
): ShowcasePackage | undefined {
  if (!("packages" in seeker) || !(seeker as any).packages?.length) return undefined;
  const pkgs = (seeker as any).packages as ShowcasePackage[];
  const midBudget = (sponsor.budget_range_min + sponsor.budget_range_max) / 2;

  return pkgs.reduce((best, pkg) => {
    const bestDiff = best ? Math.abs(best.price - midBudget) : Infinity;
    const thisDiff = Math.abs(pkg.price - midBudget);
    return thisDiff < bestDiff ? pkg : best;
  }, undefined as ShowcasePackage | undefined);
}

export function matchShowcaseEntities(
  sponsorSlug: string,
  seekerSlug: string,
): EnhancedMatchResult | null {
  const sponsor = SHOWCASE_SPONSORS.find(s => s.slug === sponsorSlug);
  const seeker = SHOWCASE_SEEKERS.find(s => s.slug === seekerSlug);
  if (!sponsor || !seeker) return null;

  const pkg = selectBestPackage(sponsor, seeker);

  const components: ScoreComponents = {
    audienceOverlap: audienceOverlap(sponsor, seeker),
    objectiveAlignment: objectiveAlignment(sponsor, seeker),
    budgetFit: budgetFit(sponsor, pkg),
    geographicRelevance: geographicRelevance(sponsor, seeker),
    industryAffinity: industryAffinity(sponsor, seeker),
    reachPotential: clamp(Math.round(
      Math.min(seeker.estimated_reach / (sponsor.estimated_reach * 0.1), 1) * 100,
    )),
    brandSafety: 85,
    timingFit: 80,
  };

  const weights = {
    audienceOverlap: 0.25,
    objectiveAlignment: 0.18,
    budgetFit: 0.15,
    geographicRelevance: 0.10,
    industryAffinity: 0.10,
    reachPotential: 0.08,
    brandSafety: 0.07,
    timingFit: 0.07,
  };

  const matchScore = Math.round(
    Object.entries(weights).reduce(
      (sum, [key, weight]) => sum + components[key as keyof ScoreComponents] * weight,
      0,
    ),
  );

  const commercialRationale = buildRationale(sponsor, seeker, components, pkg);
  const audienceAlignmentText = buildAudienceAlignment(sponsor, seeker, components);

  return {
    sponsorSlug: sponsor.slug,
    seekerSlug: seeker.slug,
    sponsorName: sponsor.name_en,
    seekerName: seeker.name_en,
    matchScore,
    scoreComponents: components,
    commercialRationale,
    audienceAlignment: audienceAlignmentText,
    proposedPackage: pkg?.name ?? "Custom package recommended",
    recommendedBudget: pkg?.price ?? sponsor.budget_range_min,
    expectedDeliverables: pkg?.deliverables ?? [],
    estimatedImpact: {
      reach: pkg?.estimatedReach ?? seeker.estimated_reach,
      engagementRate: "Estimate: 2-5% based on category benchmarks",
      expectedROI: `Projected ${matchScore >= 80 ? "3-5x" : matchScore >= 60 ? "2-3x" : "1-2x"} return based on audience alignment`,
    },
    potentialRisks: buildRisks(components),
    nextAction: matchScore >= 75
      ? "Proceed to proposal — strong commercial fit"
      : matchScore >= 55
        ? "Schedule exploratory call — moderate alignment needs discussion"
        : "Review alternative matches — low alignment on key factors",
    isEstimate: true,
    dataSources: ["showcase_entity_profiles", "category_benchmarks", "platform_scoring_model"],
  };
}

function buildRationale(
  sponsor: typeof SHOWCASE_SPONSORS[number],
  seeker: typeof SHOWCASE_SEEKERS[number],
  c: ScoreComponents,
  pkg: ShowcasePackage | undefined,
): string {
  const parts: string[] = [];
  if (c.audienceOverlap >= 75) {
    parts.push(`${sponsor.name_en}'s target audience aligns well with ${seeker.name_en}'s followers`);
  } else {
    parts.push(`${seeker.name_en} provides complementary audience reach for ${sponsor.name_en}`);
  }
  if (c.geographicRelevance >= 90) parts.push("both operate in the same city");
  if (c.industryAffinity >= 80) parts.push("strong industry crossover");
  if (pkg) parts.push(`the ${pkg.name} package fits the mid-range budget`);
  return parts.join("; ") + ".";
}

function buildAudienceAlignment(
  sponsor: typeof SHOWCASE_SPONSORS[number],
  seeker: typeof SHOWCASE_SEEKERS[number],
  c: ScoreComponents,
): string {
  const sDem = sponsor.audience_demographics as Record<string, unknown>;
  const kDem = seeker.audience_demographics as Record<string, unknown>;
  return `Sponsor targets ${(sDem.primaryAge as string) ?? "broad"} age range; ` +
    `seeker's audience is ${(kDem.primaryAge as string) ?? "broad"}. ` +
    `Overlap score: ${c.audienceOverlap}/100.`;
}

function buildRisks(c: ScoreComponents): string[] {
  const risks: string[] = [];
  if (c.budgetFit < 60) risks.push("Budget gap — package price may exceed sponsor's range");
  if (c.audienceOverlap < 55) risks.push("Low audience overlap — impact may be diluted");
  if (c.geographicRelevance < 70) risks.push("Geographic mismatch — different markets");
  if (c.industryAffinity < 60) risks.push("Industry distance — brand association may feel forced");
  if (!risks.length) risks.push("No significant risks identified at this stage");
  return risks;
}

export function runShowcaseMatching(): EnhancedMatchResult[] {
  const scenarios: [string, string][] = [
    ["aws-saudi", "tech-pulse-podcast"],
    ["saudia-ice-cream", "bakers-forum"],
    ["deraah-perfumes", "shein-campaign"],
  ];

  return scenarios
    .map(([sponsor, seeker]) => matchShowcaseEntities(sponsor, seeker))
    .filter((r): r is EnhancedMatchResult => r !== null);
}

export async function persistMatchResults(results: EnhancedMatchResult[]): Promise<number> {
  let persisted = 0;
  for (const r of results) {
    const existing = await query<{ id: string }>(
      `SELECT mr.id FROM match_results mr
       JOIN showcase_entities s1 ON mr.sponsor_entity_id = s1.id
       JOIN showcase_entities s2 ON mr.seeker_entity_id = s2.id
       WHERE s1.slug = $1 AND s2.slug = $2`,
      [r.sponsorSlug, r.seekerSlug],
    );
    if (existing.rows.length > 0) continue;

    const sponsorRow = await query<{ id: string }>("SELECT id FROM showcase_entities WHERE slug = $1", [r.sponsorSlug]);
    const seekerRow = await query<{ id: string }>("SELECT id FROM showcase_entities WHERE slug = $1", [r.seekerSlug]);
    if (!sponsorRow.rows[0] || !seekerRow.rows[0]) continue;

    await query(
      `INSERT INTO match_results (
        sponsor_entity_id, seeker_entity_id, match_score, score_components,
        commercial_rationale, audience_alignment, proposed_package,
        recommended_budget, expected_deliverables, estimated_impact,
        potential_risks, next_action, is_estimate, data_sources
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        sponsorRow.rows[0].id,
        seekerRow.rows[0].id,
        r.matchScore,
        JSON.stringify(r.scoreComponents),
        r.commercialRationale,
        r.audienceAlignment,
        r.proposedPackage,
        r.recommendedBudget,
        JSON.stringify(r.expectedDeliverables),
        JSON.stringify(r.estimatedImpact),
        JSON.stringify(r.potentialRisks),
        r.nextAction,
        true,
        JSON.stringify(r.dataSources),
      ],
    );
    persisted++;
  }
  return persisted;
}
