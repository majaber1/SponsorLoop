-- Fix deals_stage_check on databases where migrations 004/008 failed.
-- The DROP succeeded but the ADD failed, leaving no constraint.
-- First coerce any non-conforming rows, then apply the full constraint.

UPDATE deals SET stage = 'inquiry'
WHERE stage IS NOT NULL
  AND stage NOT IN (
    'inquiry','offer_submitted','rights_holder_review','negotiation',
    'internal_approval','contract_draft','seller_approved','buyer_approved',
    'signature_pending','signed','funding_pending','funded',
    'activation_planning','creative_review','live','evidence_submitted',
    'milestone_approved','settlement_pending','settled','performance_reporting',
    'completed',
    'offer','accepted','awaiting_stream','awaiting_evidence_approval',
    'disputed','cancelled'
  );

ALTER TABLE deals DROP CONSTRAINT IF EXISTS deals_stage_check;
ALTER TABLE deals ADD CONSTRAINT deals_stage_check CHECK (
  stage IN (
    'inquiry','offer_submitted','rights_holder_review','negotiation',
    'internal_approval','contract_draft','seller_approved','buyer_approved',
    'signature_pending','signed','funding_pending','funded',
    'activation_planning','creative_review','live','evidence_submitted',
    'milestone_approved','settlement_pending','settled','performance_reporting',
    'completed',
    'offer','accepted','awaiting_stream','awaiting_evidence_approval',
    'disputed','cancelled'
  )
);
