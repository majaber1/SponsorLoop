import { query } from "./db";
import { writeAuditLog } from "./audit";
import { limitRequest } from "./request-rate-limit";
import type { SessionUser } from "./types";
import crypto from "node:crypto";

const EMAIL_PROVIDER = process.env.EMAIL_PROVIDER;
const EMAIL_API_KEY = process.env.EMAIL_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM ?? "noreply@sponsorloop.sa";

export function emailConfigured(): boolean {
  return Boolean(EMAIL_PROVIDER && EMAIL_API_KEY);
}

export async function isVerifiedRecipient(userId: string, email: string): Promise<boolean> {
  const { rows } = await query<{ verified_at: string | null }>(
    "SELECT verified_at FROM verified_emails WHERE user_id=$1 AND email=$2 AND verified_at IS NOT NULL",
    [userId, email],
  );
  return rows.length > 0;
}

export async function isOrganizationMemberEmail(email: string, orgId: string): Promise<boolean> {
  const { rows } = await query<{ id: string }>(
    `SELECT u.id FROM users u
     JOIN memberships m ON m.user_id = u.id
     WHERE u.email = $1 AND m.organization_id = $2`,
    [email, orgId],
  );
  return rows.length > 0;
}

export async function requestEmailVerification(user: SessionUser, email: string): Promise<{ token: string } | null> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO verified_emails (user_id, email, verification_token, token_expires_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, email) DO UPDATE
     SET verification_token = $3, token_expires_at = $4, verified_at = NULL`,
    [user.id, email.toLowerCase(), token, expiresAt],
  );

  await writeAuditLog(user, "email_verification_requested", "user", user.id, null, { email: email.toLowerCase() });
  return { token };
}

export async function confirmEmailVerification(token: string): Promise<{ userId: string; email: string } | null> {
  const { rows } = await query<{ user_id: string; email: string }>(
    `UPDATE verified_emails SET verified_at = now(), verification_token = NULL, token_expires_at = NULL
     WHERE verification_token = $1 AND token_expires_at > now()
     RETURNING user_id, email`,
    [token],
  );
  return rows[0] ? { userId: rows[0].user_id, email: rows[0].email } : null;
}

const TEMPLATES: Record<string, { ar: { subject: string; body: (vars: Record<string, string>) => string }; en: { subject: string; body: (vars: Record<string, string>) => string } }> = {
  deal_notification: {
    ar: {
      subject: "تحديث على صفقة الرعاية",
      body: (v) => `مرحباً ${v.name || ""},\n\nلديك تحديث جديد على صفقة الرعاية "${v.dealTitle || ""}".\n\nيرجى مراجعة التفاصيل في لوحة التحكم.\n\nفريق SponsorLoop`,
    },
    en: {
      subject: "Sponsorship Deal Update",
      body: (v) => `Hello ${v.name || ""},\n\nYou have a new update on the sponsorship deal "${v.dealTitle || ""}".\n\nPlease review the details in your dashboard.\n\nSponsorLoop Team`,
    },
  },
  offer_received: {
    ar: {
      subject: "عرض رعاية جديد",
      body: (v) => `مرحباً ${v.name || ""},\n\nتم استلام عرض رعاية جديد بقيمة ${v.amount || "0"} ${v.currency || "SAR"} للفرصة "${v.opportunityTitle || ""}".\n\nيرجى مراجعة العرض في لوحة التحكم.\n\nفريق SponsorLoop`,
    },
    en: {
      subject: "New Sponsorship Offer",
      body: (v) => `Hello ${v.name || ""},\n\nA new sponsorship offer of ${v.amount || "0"} ${v.currency || "SAR"} has been received for "${v.opportunityTitle || ""}".\n\nPlease review the offer in your dashboard.\n\nSponsorLoop Team`,
    },
  },
  offer_reply: {
    ar: {
      subject: "رد على عرض الرعاية",
      body: (v) => `مرحباً ${v.name || ""},\n\nتم الرد على عرض الرعاية الخاص بك: ${v.decision || ""}.\n\nيرجى مراجعة التفاصيل في لوحة التحكم.\n\nفريق SponsorLoop`,
    },
    en: {
      subject: "Sponsorship Offer Reply",
      body: (v) => `Hello ${v.name || ""},\n\nYour sponsorship offer has been responded to: ${v.decision || ""}.\n\nPlease review the details in your dashboard.\n\nSponsorLoop Team`,
    },
  },
  verification: {
    ar: {
      subject: "تأكيد عنوان البريد الإلكتروني",
      body: (v) => `مرحباً،\n\nلتأكيد عنوان بريدك الإلكتروني، استخدم الرمز التالي:\n${v.token || ""}\n\nينتهي هذا الرمز خلال 24 ساعة.\n\nفريق SponsorLoop`,
    },
    en: {
      subject: "Email Address Verification",
      body: (v) => `Hello,\n\nTo verify your email address, use the following code:\n${v.token || ""}\n\nThis code expires in 24 hours.\n\nSponsorLoop Team`,
    },
  },
};

export interface SendEmailParams {
  actor: SessionUser;
  dealId: string;
  toEmail: string;
  toUserId: string;
  templateKey: string;
  locale?: "ar" | "en";
  vars: Record<string, string>;
}

export async function sendDealEmail(params: SendEmailParams): Promise<
  { status: "sent"; outboxId: string } |
  { status: "queued"; outboxId: string } |
  { status: "error"; reason: string }
> {
  if (!emailConfigured()) {
    return { status: "error", reason: "email_provider_not_configured" };
  }

  const userLimit = await limitRequest("email:user", params.actor.id, 10, 3600);
  if (userLimit) return { status: "error", reason: "user_email_rate_limit" };

  const dealLimit = await limitRequest("email:deal", params.dealId, 20, 86400);
  if (dealLimit) return { status: "error", reason: "deal_email_rate_limit" };

  const verified = await isVerifiedRecipient(params.toUserId, params.toEmail);
  if (!verified) {
    const isMember = await isOrganizationMemberEmail(params.toEmail, params.actor.organizationId);
    if (!isMember) {
      return { status: "error", reason: "recipient_not_verified" };
    }
  }

  const template = TEMPLATES[params.templateKey];
  if (!template) return { status: "error", reason: "unknown_template" };

  const locale = params.locale ?? "ar";
  const t = template[locale] ?? template.ar;
  const subject = t.subject;
  const bodyText = t.body(params.vars);

  const { rows } = await query<{ id: string }>(
    `INSERT INTO email_outbox (deal_id, to_email, subject, body_text, status, user_id, template_key, locale)
     VALUES ($1, $2, $3, $4, 'queued', $5, $6, $7) RETURNING id`,
    [params.dealId, params.toEmail, subject, bodyText, params.actor.id, params.templateKey, locale],
  );
  const outboxId = rows[0].id;

  await writeAuditLog(params.actor, "email_queued", "deal", params.dealId, null, {
    outboxId,
    to: params.toEmail,
    template: params.templateKey,
  });

  return { status: "queued", outboxId };
}
