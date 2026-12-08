import { query } from "./db";

export type ActivationResult =
  | { allowed: true }
  | { allowed: false; reason: string };

export async function canActivateCampaign(
  organizationId: string,
  campaignId: string,
  channel?: string,
): Promise<ActivationResult> {
  const { rows: campaigns } = await query<{
    campaign_type: string;
    organization_id: string;
  }>(
    "SELECT campaign_type, organization_id FROM campaigns WHERE id = $1",
    [campaignId],
  );

  if (campaigns.length === 0) {
    return { allowed: false, reason: "campaign_not_found" };
  }

  const campaign = campaigns[0];

  if (campaign.organization_id !== organizationId) {
    return { allowed: false, reason: "not_campaign_owner" };
  }

  if (campaign.campaign_type === "pilot") {
    return { allowed: true };
  }

  const targetChannel = channel ?? "other";

  const { rows: licences } = await query<{ id: string }>(
    `SELECT id FROM commercial_licences
     WHERE organization_id = $1
       AND channel = $2
       AND status = 'active'
       AND expires_at > now()
     LIMIT 1`,
    [organizationId, targetChannel],
  );

  if (licences.length === 0) {
    return { allowed: false, reason: "no_active_licence_for_channel" };
  }

  return { allowed: true };
}
