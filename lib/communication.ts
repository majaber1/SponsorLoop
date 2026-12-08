import { randomBytes } from "node:crypto";
import { query } from "./db";
import { hasConsent } from "./consent";

export type MessageChannel = "email" | "whatsapp" | "sms" | "in_app" | "website_form";

export type CommunicationMessage = {
  id: string;
  recipientId: string;
  recipientType: "organization" | "user" | "lead" | "prospect";
  channel: MessageChannel;
  subject: string | null;
  body: string;
  senderIdentity: string;
  approvalRef: string | null;
  consentRef: string | null;
  sentAt: string | null;
  deliveryStatus: "queued" | "sent" | "delivered" | "failed" | "blocked";
  blockReason: string | null;
  externalMessageId: string | null;
  createdAt: string;
};

export type DNCEntry = {
  id: string;
  entityId: string;
  channel: MessageChannel;
  reason: string;
  createdAt: string;
};

export type InvitationLink = {
  id: string;
  token: string;
  targetType: "sponsor" | "creator" | "prospect";
  targetEntityId: string | null;
  proposalData: Record<string, unknown>;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

function rowToMessage(r: Record<string, unknown>): CommunicationMessage {
  return {
    id: r.id as string,
    recipientId: r.recipient_id as string,
    recipientType: r.recipient_type as CommunicationMessage["recipientType"],
    channel: r.channel as MessageChannel,
    subject: r.subject as string | null,
    body: r.body as string,
    senderIdentity: r.sender_identity as string,
    approvalRef: r.approval_ref as string | null,
    consentRef: r.consent_ref as string | null,
    sentAt: r.sent_at ? String(r.sent_at) : null,
    deliveryStatus: r.status as CommunicationMessage["deliveryStatus"],
    blockReason: r.block_reason as string | null,
    externalMessageId: r.external_message_id as string | null,
    createdAt: String(r.created_at),
  };
}

export async function isDNC(entityId: string, channel: MessageChannel): Promise<boolean> {
  const { rows } = await query<{ exists: boolean }>(
    "SELECT EXISTS(SELECT 1 FROM do_not_contact WHERE entity_id = $1 AND channel = $2) AS exists",
    [entityId, channel],
  );
  return rows[0]?.exists ?? false;
}

export async function addToDNC(entityId: string, channel: MessageChannel, reason: string): Promise<void> {
  await query(
    `INSERT INTO do_not_contact (entity_type, entity_id, channel, reason)
     VALUES ('prospect', $1, $2, $3)
     ON CONFLICT (entity_type, entity_id, channel) DO NOTHING`,
    [entityId, channel, reason],
  );
}

export async function removeFromDNC(entityId: string, channel: MessageChannel): Promise<void> {
  await query("DELETE FROM do_not_contact WHERE entity_id = $1 AND channel = $2", [entityId, channel]);
}

export async function checkRateLimit(recipientId: string, channel: MessageChannel): Promise<boolean> {
  const { rows } = await query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM communication_messages
     WHERE recipient_id = $1 AND channel = $2
     AND created_at > now() - interval '24 hours'
     AND status != 'blocked'`,
    [recipientId, channel],
  );
  return Number(rows[0]?.cnt ?? 0) < 1;
}

export async function checkSendEligibility(
  recipientId: string,
  channel: MessageChannel,
): Promise<{ eligible: boolean; blocked?: string }> {
  if (await isDNC(recipientId, channel)) {
    return { eligible: false, blocked: "Recipient is on do-not-contact list" };
  }

  const consentType = channel === "email" ? "email" : channel === "whatsapp" ? "whatsapp" : "marketing";
  if (!(await hasConsent(recipientId, consentType))) {
    return { eligible: false, blocked: `Missing ${consentType} consent` };
  }

  if (!(await checkRateLimit(recipientId, channel))) {
    return { eligible: false, blocked: "Rate limit exceeded (max 1/day per channel)" };
  }

  const now = new Date();
  const riyadhHour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Riyadh" }).format(now),
  );
  if (riyadhHour < 8 || riyadhHour >= 21) {
    return { eligible: false, blocked: `Outside communication hours (${riyadhHour}:00 Riyadh)` };
  }

  return { eligible: true };
}

export async function sendMessage(params: {
  recipientId: string;
  recipientType: "organization" | "user" | "lead" | "prospect";
  channel: MessageChannel;
  subject?: string;
  body: string;
  senderIdentity: string;
  approvalRef?: string;
  skipEligibilityCheck?: boolean;
}): Promise<{ sent: boolean; blocked?: string; messageId?: string }> {
  if (!params.skipEligibilityCheck) {
    const eligibility = await checkSendEligibility(params.recipientId, params.channel);
    if (!eligibility.eligible) {
      await query(
        `INSERT INTO communication_messages (recipient_id, recipient_type, channel, subject, body,
         sender_identity, approval_ref, direction, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'outbound', 'blocked')`,
        [params.recipientId, params.recipientType, params.channel, params.subject ?? null,
         params.body, params.senderIdentity, params.approvalRef ?? null, eligibility.blocked],
      );
      return { sent: false, blocked: eligibility.blocked };
    }
  }

  const { rows } = await query<{ id: string }>(
    `INSERT INTO communication_messages (recipient_id, recipient_type, channel, subject, body,
     sender_identity, approval_ref, direction, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'outbound', 'queued')
     RETURNING id`,
    [params.recipientId, params.recipientType, params.channel, params.subject ?? null,
     params.body, params.senderIdentity, params.approvalRef ?? null],
  );
  return { sent: true, messageId: rows[0].id };
}

export async function createInvitation(params: {
  targetType: "sponsor" | "creator" | "prospect";
  targetEntityId?: string;
  proposalData: Record<string, unknown>;
  expiresInHours?: number;
}): Promise<InvitationLink> {
  const token = randomBytes(32).toString("hex");
  const hours = params.expiresInHours ?? 72;

  const { rows } = await query<Record<string, unknown>>(
    `INSERT INTO invitation_links (token, target_type, target_entity_id, proposal_data, expires_at)
     VALUES ($1, $2, $3, $4, now() + ($5 || ' hours')::interval)
     RETURNING *`,
    [token, params.targetType, params.targetEntityId ?? null, JSON.stringify(params.proposalData), String(hours)],
  );
  return {
    id: rows[0].id as string,
    token: rows[0].token as string,
    targetType: rows[0].target_type as InvitationLink["targetType"],
    targetEntityId: rows[0].target_entity_id as string | null,
    proposalData: (rows[0].proposal_data as Record<string, unknown>) ?? {},
    expiresAt: String(rows[0].expires_at),
    usedAt: null,
    revokedAt: null,
    createdAt: String(rows[0].created_at),
  };
}

export async function useInvitation(token: string): Promise<InvitationLink | null> {
  const { rows } = await query<Record<string, unknown>>(
    `UPDATE invitation_links SET used_at = now()
     WHERE token = $1 AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()
     RETURNING *`,
    [token],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id as string,
    token: rows[0].token as string,
    targetType: rows[0].target_type as InvitationLink["targetType"],
    targetEntityId: rows[0].target_entity_id as string | null,
    proposalData: (rows[0].proposal_data as Record<string, unknown>) ?? {},
    expiresAt: String(rows[0].expires_at),
    usedAt: rows[0].used_at ? String(rows[0].used_at) : null,
    revokedAt: null,
    createdAt: String(rows[0].created_at),
  };
}

export async function revokeInvitation(id: string): Promise<void> {
  await query("UPDATE invitation_links SET revoked_at = now() WHERE id = $1", [id]);
}

export async function getMessageHistory(recipientId: string): Promise<CommunicationMessage[]> {
  const { rows } = await query<Record<string, unknown>>(
    "SELECT * FROM communication_messages WHERE recipient_id = $1 ORDER BY created_at DESC",
    [recipientId],
  );
  return rows.map(rowToMessage);
}
