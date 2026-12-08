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

const pilotTransitions: Record<string, { next: DealStage; side: Side }[]> = {
  offer: [
    { next: "accepted", side: "seller" },
    { next: "cancelled", side: "seller" },
    { next: "cancelled", side: "buyer" },
  ],
  accepted: [
    { next: "awaiting_stream", side: "seller" },
    { next: "cancelled", side: "buyer" },
  ],
  awaiting_stream: [
    { next: "awaiting_evidence_approval", side: "seller" },
  ],
  awaiting_evidence_approval: [
    { next: "completed", side: "buyer" },
    { next: "awaiting_stream", side: "buyer" },
  ],
};

export function canAdvancePilotDeal(from: DealStage, to: DealStage, side: Side): boolean {
  const rules = pilotTransitions[from];
  if (!rules) return false;
  return rules.some(r => r.next === to && r.side === side);
}

export const PILOT_STAGES: DealStage[] = [
  "offer", "accepted", "awaiting_stream", "awaiting_evidence_approval", "completed"
];
