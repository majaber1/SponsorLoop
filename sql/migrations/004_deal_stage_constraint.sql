ALTER TABLE deals DROP CONSTRAINT IF EXISTS deals_stage_check;
ALTER TABLE deals ADD CONSTRAINT deals_stage_check CHECK (stage IN ('inquiry','offer_submitted','rights_holder_review','negotiation','internal_approval','contract_draft','seller_approved','buyer_approved','signature_pending','signed','funding_pending','funded','activation_planning','creative_review','live','evidence_submitted','milestone_approved','settlement_pending','settled','performance_reporting','completed')) NOT VALID;
ALTER TABLE deals VALIDATE CONSTRAINT deals_stage_check;
