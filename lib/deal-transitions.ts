import { type DealStage } from "./types";

type Side = "buyer" | "seller" | "admin";

const transitions: Partial<Record<DealStage, { next: DealStage; side: Side }>> = {
  inquiry: { next: "offer_submitted", side: "buyer" },
  offer_submitted: { next: "rights_holder_review", side: "seller" },
  rights_holder_review: { next: "negotiation", side: "seller" },
  negotiation: { next: "internal_approval", side: "buyer" },
  funded: { next: "activation_planning", side: "seller" },
  activation_planning: { next: "creative_review", side: "seller" },
  creative_review: { next: "live", side: "seller" },
  live: { next: "evidence_submitted", side: "seller" },
  evidence_submitted: { next: "milestone_approved", side: "buyer" },
  settled: { next: "performance_reporting", side: "seller" },
  performance_reporting: { next: "completed", side: "buyer" },
};

export function canAdvanceDeal(from: DealStage, to: DealStage, side: Side) {
  const rule = transitions[from];
  return rule?.next === to && rule.side === side;
}
