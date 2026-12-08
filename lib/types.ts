export type Locale = "ar" | "en";
export type OpportunityCategory =
  | "events"
  | "creators"
  | "podcasts"
  | "sports"
  | "digital"
  | "ooh"
  | "community"
  | "gaming"
  | "athletes"
  | "hackathons"
  | "clubs";

export type Opportunity = {
  id: string;
  organizationId: string;
  organizationNameAr: string;
  organizationNameEn: string;
  category: OpportunityCategory;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  city: string;
  startingPrice: number;
  currency: "SAR";
  estimatedReach: number;
  audience: string[];
  formats: string[];
  verified: boolean;
  featured?: boolean;
  trustScore: number;
  availabilityScore: number;
  performanceScore: number;
};

export type CampaignInput = {
  title: string;
  objective: string;
  startsOn?: string;
  endsOn?: string;
  budget: number;
  city?: string;
  categories?: OpportunityCategory[];
  audience?: string[];
};

export type MatchResult = {
  opportunity: Opportunity;
  score: number;
  components: {
    audience: number;
    objective: number;
    budget: number;
    geography: number;
    trust: number;
    performance: number;
    availability: number;
    brandSafety: number;
  };
  reasonsAr: string[];
  reasonsEn: string[];
};

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  locale: Locale;
  role: "advertiser" | "owner" | "agency" | "admin";
  organizationId: string;
  organizationName: string;
};

export type Notification = {
  id: string;
  type: "deal_update" | "new_match" | "verification" | "system";
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  read: boolean;
  createdAt: string;
  link?: string;
};

export type DealMessage = {
  id: string;
  dealId: string;
  senderName: string;
  senderRole: "buyer" | "seller" | "system";
  message: string;
  createdAt: string;
};

export type Review = {
  id: string;
  dealId: string;
  rating: number;
  comment: string;
  reviewerName: string;
  createdAt: string;
};

export type PackageTier = {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  reach: number;
  perks: string[];
};

export type SponsorshipRequest = {
  id: string;
  organizationNameAr: string;
  organizationNameEn: string;
  category: OpportunityCategory;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  city: string;
  budgetRange: string;
  audienceSize: number;
  status: "open" | "matched" | "closed";
  createdAt: string;
};

export type SuccessStory = {
  id: string;
  brandNameAr: string;
  brandNameEn: string;
  partnerNameAr: string;
  partnerNameEn: string;
  category: OpportunityCategory;
  quoteAr: string;
  quoteEn: string;
  metric: string;
  metricLabel: string;
};

export type DealStage =
  | "inquiry"
  | "offer_submitted"
  | "rights_holder_review"
  | "negotiation"
  | "internal_approval"
  | "contract_draft"
  | "seller_approved"
  | "buyer_approved"
  | "signature_pending"
  | "signed"
  | "funding_pending"
  | "funded"
  | "activation_planning"
  | "creative_review"
  | "live"
  | "evidence_submitted"
  | "milestone_approved"
  | "settlement_pending"
  | "settled"
  | "performance_reporting"
  | "completed"
  | "offer"
  | "accepted"
  | "awaiting_stream"
  | "awaiting_evidence_approval"
  | "disputed"
  | "cancelled";

export type PilotDealStage =
  | "offer"
  | "accepted"
  | "awaiting_stream"
  | "awaiting_evidence_approval"
  | "completed"
  | "disputed"
  | "cancelled";

export type Deal = {
  id: string;
  opportunityId: string;
  campaignId?: string;
  buyerOrgId: string;
  sellerOrgId: string;
  title: string;
  counterparty: string;
  amount: number;
  currency: "SAR";
  stage: DealStage;
  updatedAt: string;
  dealType?: "standard" | "pilot";
  payoutAmount?: number;
  streamScheduledAt?: string;
  deliverables?: string[];
  logoUrl?: string;
  mentionScript?: string;
  disclosureInstructions?: string;
  recordingUrl?: string;
  recordingTimestamps?: string;
  correctionReason?: string;
  completedAt?: string;
};

export const sponsorshipOfferReplies = ["accepted", "declined", "changes_requested"] as const;
export type SponsorshipOfferReply = (typeof sponsorshipOfferReplies)[number];

export type PilotStage = "offer" | "accepted" | "awaiting_stream" | "awaiting_evidence_approval" | "completed" | "disputed" | "cancelled";

export type PilotCampaign = {
  id: string;
  organizationId: string;
  organizationNameAr: string;
  organizationNameEn: string;
  ownerUserId?: string;
  title: string;
  objective: string;
  budget: number;
  payoutAmount: number;
  currency: "SAR";
  streamDate: string;
  inviteCode?: string;
  maxSlots: number;
  deliverables: string[];
  eligibility: { minFollowers?: number; categories?: string[]; note?: string };
  logoUrl?: string;
  mentionScript?: string;
  disclosureText?: string;
  status: string;
  createdAt: string;
};

export type Application = {
  id: string;
  campaignId: string;
  applicantUserId: string;
  applicantOrgId: string;
  applicantName: string;
  channelUrl: string;
  proposedStreamTime?: string;
  note?: string;
  status: "pending" | "offered" | "accepted" | "rejected" | "withdrawn";
  createdAt: string;
};

export type PilotDeal = Deal & {
  pilotStage: PilotStage;
  applicationId?: string;
  evidenceUrl?: string;
  evidenceTimestamps?: string;
  evidenceSubmittedAt?: string;
  evidenceReviewedAt?: string;
  evidenceReviewNote?: string;
  streamDeadline?: string;
};
