import { matchShowcaseEntities, runShowcaseMatching } from "../lib/enhanced-matching";

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`FAIL: ${msg}`);
  console.log(`  PASS: ${msg}`);
}

console.log("\n=== Enhanced Matching Engine Tests ===\n");

console.log("Scenario 1: AWS + Tech Pulse Podcast");
const awsPodcast = matchShowcaseEntities("aws-saudi", "tech-pulse-podcast");
assert(awsPodcast !== null, "Match produced a result");
assert(awsPodcast!.matchScore >= 65, `Score ${awsPodcast!.matchScore} >= 65 (strong tech alignment)`);
assert(awsPodcast!.scoreComponents.audienceOverlap >= 60, `Audience overlap ${awsPodcast!.scoreComponents.audienceOverlap} >= 60`);
assert(awsPodcast!.scoreComponents.industryAffinity >= 80, `Industry affinity ${awsPodcast!.scoreComponents.industryAffinity} >= 80`);
assert(awsPodcast!.commercialRationale.length > 20, "Commercial rationale is substantive");
assert(awsPodcast!.expectedDeliverables.length > 0, "Deliverables listed");
assert(awsPodcast!.isEstimate === true, "Marked as estimate");
assert(awsPodcast!.dataSources.length > 0, "Data sources provided");
console.log(`  Score: ${awsPodcast!.matchScore} | Package: ${awsPodcast!.proposedPackage} | Budget: ${awsPodcast!.recommendedBudget}`);

console.log("\nScenario 2: Saudia Ice Cream + Bakers Forum");
const saudiaForum = matchShowcaseEntities("saudia-ice-cream", "bakers-forum");
assert(saudiaForum !== null, "Match produced a result");
assert(saudiaForum!.matchScore >= 60, `Score ${saudiaForum!.matchScore} >= 60 (food industry match)`);
assert(saudiaForum!.scoreComponents.geographicRelevance >= 90, `Geographic relevance ${saudiaForum!.scoreComponents.geographicRelevance} >= 90 (both Riyadh)`);
assert(saudiaForum!.scoreComponents.industryAffinity >= 80, `Industry affinity ${saudiaForum!.scoreComponents.industryAffinity} >= 80`);
assert(saudiaForum!.proposedPackage !== "Custom package recommended", "Specific package selected");
assert(saudiaForum!.potentialRisks.length > 0, "Risks assessed");
console.log(`  Score: ${saudiaForum!.matchScore} | Package: ${saudiaForum!.proposedPackage} | Budget: ${saudiaForum!.recommendedBudget}`);

console.log("\nScenario 3: Deraah Perfumes + SHEIN");
const deraahShein = matchShowcaseEntities("deraah-perfumes", "shein-campaign");
assert(deraahShein !== null, "Match produced a result");
assert(deraahShein!.matchScore >= 55, `Score ${deraahShein!.matchScore} >= 55 (lifestyle crossover)`);
assert(deraahShein!.scoreComponents.geographicRelevance >= 90, `Geographic relevance ${deraahShein!.scoreComponents.geographicRelevance} >= 90 (both Riyadh)`);
assert(deraahShein!.audienceAlignment.length > 20, "Audience alignment description present");
assert(deraahShein!.nextAction.length > 10, "Next action recommended");
console.log(`  Score: ${deraahShein!.matchScore} | Package: ${deraahShein!.proposedPackage} | Budget: ${deraahShein!.recommendedBudget}`);

console.log("\nScenario 4: Batch run all 3 required matches");
const allResults = runShowcaseMatching();
assert(allResults.length === 3, `Got ${allResults.length} results (expected 3)`);
for (const r of allResults) {
  assert(r.matchScore >= 0 && r.matchScore <= 100, `Score ${r.matchScore} in valid range for ${r.sponsorName} + ${r.seekerName}`);
  assert(typeof r.commercialRationale === "string" && r.commercialRationale.length > 0, "Has rationale");
  assert(typeof r.audienceAlignment === "string", "Has audience alignment");
  assert(typeof r.proposedPackage === "string", "Has proposed package");
  assert(typeof r.recommendedBudget === "number" && r.recommendedBudget > 0, "Has budget");
  assert(Array.isArray(r.expectedDeliverables), "Has deliverables array");
  assert(typeof r.estimatedImpact === "object", "Has impact estimate");
  assert(Array.isArray(r.potentialRisks), "Has risks array");
  assert(typeof r.nextAction === "string", "Has next action");
}

console.log("\nScenario 5: Invalid slugs return null");
assert(matchShowcaseEntities("nonexistent", "tech-pulse-podcast") === null, "Unknown sponsor returns null");
assert(matchShowcaseEntities("aws-saudi", "nonexistent") === null, "Unknown seeker returns null");

console.log("\n=== All Enhanced Matching Tests Passed ===\n");
