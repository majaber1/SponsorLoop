"use client";
import { useState, useEffect, useCallback } from "react";
import type { Locale } from "@/lib/types";

type Campaign = {
  id: string;
  organizationNameAr: string;
  organizationNameEn: string;
  organizationVerified: boolean;
  title: string;
  objective: string;
  payoutAmount: number;
  currency: string;
  visibility: string;
  maxSlots: number;
  slotsRemaining: number;
  streamDate: string;
  streamTimezone: string;
  language: string;
  deliverables: string[];
  logoUrl?: string;
  mentionScript?: string;
  disclosureInstructions?: string;
  status: string;
  isOwner: boolean;
};

type Application = {
  id: string;
  creatorName: string;
  creatorOrgName: string;
  channelLink: string;
  proposedStreamTime?: string;
  note?: string;
  status: string;
  createdAt: string;
};

export function PilotCampaignDetail({ campaignId, locale }: { campaignId: string; locale: Locale }) {
  const ar = locale === "ar";
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [applySuccess, setApplySuccess] = useState(false);
  const [sendingOffer, setSendingOffer] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteSuccess, setInviteSuccess] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/pilot/campaigns/${campaignId}`);
    if (!res.ok) return;
    const json = await res.json();
    setCampaign(json.data);
    if (json.data.isOwner) {
      const appRes = await fetch(`/api/pilot/campaigns/${campaignId}/applications`);
      if (appRes.ok) setApplications((await appRes.json()).data);
    }
    setLoading(false);
  }, [campaignId]);

  useEffect(() => { load(); }, [load]);

  async function handleApply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setApplying(true);
    setApplyError("");
    const form = new FormData(e.currentTarget);
    const body = {
      channelLink: form.get("channelLink") as string,
      proposedStreamTime: (form.get("proposedStreamTime") as string) || undefined,
      note: (form.get("note") as string) || undefined,
    };
    const res = await fetch(`/api/pilot/campaigns/${campaignId}/applications`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!res.ok) { const j = await res.json(); setApplyError(j.error || "Failed"); setApplying(false); return; }
    setApplySuccess(true);
    setApplying(false);
  }

  async function handleSendOffer(applicationId: string) {
    setSendingOffer(applicationId);
    const res = await fetch(`/api/pilot/campaigns/${campaignId}/invite`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId }),
    });
    if (res.ok) { await load(); }
    setSendingOffer(null);
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail) return;
    const res = await fetch(`/api/pilot/campaigns/${campaignId}/invite`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creatorEmail: inviteEmail }),
    });
    if (res.ok) { setInviteSuccess(true); setInviteEmail(""); }
  }

  if (loading) return <div className="empty-state"><p>{ar ? "جارٍ التحميل..." : "Loading..."}</p></div>;
  if (!campaign) return <div className="empty-state"><h3>{ar ? "الحملة غير موجودة" : "Campaign not found"}</h3></div>;

  const streamDate = new Date(campaign.streamDate);
  const formattedDate = streamDate.toLocaleDateString(ar ? "ar-SA" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: campaign.streamTimezone });
  const formattedTime = streamDate.toLocaleTimeString(ar ? "ar-SA" : "en-US", { hour: "2-digit", minute: "2-digit", timeZone: campaign.streamTimezone });

  return (
    <div>
      <div className="panel" style={{ padding: 24, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              {campaign.visibility === "invite_only" ? (ar ? "بدعوة فقط" : "Invite only") : (ar ? "عامة" : "Public")}
            </div>
            <h1 style={{ fontSize: 28, margin: "0 0 8px", lineHeight: 1.3 }}>{campaign.title}</h1>
            <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>
              {ar ? campaign.organizationNameAr : campaign.organizationNameEn}
              {campaign.organizationVerified && <span className="verified-inline" style={{ marginInlineStart: 6 }}>✓ {ar ? "موثّق" : "Verified"}</span>}
            </p>
          </div>
          <div style={{ textAlign: ar ? "left" : "right" }}>
            <div style={{ fontSize: 10, color: "var(--muted)" }}>{ar ? "المبلغ المتفق عليه" : "Creator payout"}</div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{campaign.payoutAmount.toLocaleString()} <span style={{ fontSize: 12, color: "var(--muted)" }}>{ar ? "ر.س" : "SAR"}</span></div>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: campaign.isOwner ? "1fr 320px" : "1fr 320px", gap: 16, alignItems: "start" }}>
        <div>
          <div className="panel" style={{ padding: 20, marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginBottom: 12 }}>{ar ? "الهدف" : "Objective"}</h2>
            <p style={{ color: "var(--ink-2)", fontSize: 13, lineHeight: 1.8, margin: 0 }}>{campaign.objective}</p>
          </div>

          <div className="panel" style={{ padding: 20, marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginBottom: 12 }}>{ar ? "المخرجات المطلوبة" : "Deliverables"}</h2>
            <ul style={{ margin: 0, paddingInlineStart: 18 }}>
              {campaign.deliverables.map((d, i) => <li key={i} style={{ fontSize: 13, color: "var(--ink-2)", marginBottom: 6 }}>{d}</li>)}
            </ul>
          </div>

          {campaign.mentionScript && (
            <div className="panel" style={{ padding: 20, marginBottom: 16 }}>
              <h2 style={{ fontSize: 16, marginBottom: 12 }}>{ar ? "نص الإشارة" : "Mention script"}</h2>
              <div style={{ background: "var(--bg)", padding: 14, borderRadius: 12, fontSize: 13, lineHeight: 1.8, whiteSpace: "pre-wrap" }}>{campaign.mentionScript}</div>
            </div>
          )}

          {campaign.disclosureInstructions && (
            <div className="panel" style={{ padding: 20, marginBottom: 16 }}>
              <h2 style={{ fontSize: 16, marginBottom: 12 }}>{ar ? "تعليمات الإفصاح" : "Disclosure instructions"}</h2>
              <p style={{ fontSize: 13, color: "var(--ink-2)", margin: 0 }}>{campaign.disclosureInstructions}</p>
            </div>
          )}

          {!campaign.isOwner && !applySuccess && campaign.slotsRemaining > 0 && (
            <div className="panel" style={{ padding: 20 }}>
              <h2 style={{ fontSize: 16, marginBottom: 12 }}>{ar ? "تقدّم لهذه الحملة" : "Apply to this campaign"}</h2>
              {applyError && <div className="error-box">{applyError}</div>}
              <form onSubmit={handleApply}>
                <div className="field">
                  <span>{ar ? "رابط القناة" : "Channel link"}</span>
                  <input name="channelLink" type="url" required placeholder="https://youtube.com/@channel" />
                </div>
                <div className="field">
                  <span>{ar ? "وقت البث المقترح (اختياري)" : "Proposed stream time (optional)"}</span>
                  <input name="proposedStreamTime" type="datetime-local" />
                </div>
                <div className="field">
                  <span>{ar ? "ملاحظة (اختياري)" : "Note (optional)"}</span>
                  <textarea name="note" rows={2} maxLength={1000} />
                </div>
                <button type="submit" className="button button-primary" disabled={applying}>
                  {applying ? (ar ? "جارٍ الإرسال..." : "Submitting...") : (ar ? "تقدّم" : "Apply")}
                </button>
              </form>
            </div>
          )}
          {applySuccess && (
            <div className="panel" style={{ padding: 20, background: "var(--green-3)", borderColor: "var(--line)" }}>
              <strong style={{ color: "var(--green)" }}>{ar ? "تم إرسال طلبك بنجاح!" : "Application submitted successfully!"}</strong>
              <p style={{ fontSize: 12, color: "var(--ink-2)", margin: "8px 0 0" }}>{ar ? "سيراجع الراعي طلبك ويرسل لك العرض." : "The sponsor will review your application and send an offer."}</p>
            </div>
          )}
        </div>

        <div>
          <div className="panel booking-card">
            <div className="booking-price">
              <small>{ar ? "المبلغ المتفق عليه" : "Creator payout"}</small>
              <strong>{campaign.payoutAmount.toLocaleString()} <span>{ar ? "ر.س" : "SAR"}</span></strong>
            </div>
            <div className="booking-stat"><span>{ar ? "التاريخ" : "Date"}</span><b>{formattedDate}</b></div>
            <div className="booking-stat"><span>{ar ? "الوقت" : "Time"}</span><b>{formattedTime}</b></div>
            <div className="booking-stat"><span>{ar ? "المنطقة الزمنية" : "Timezone"}</span><b>{campaign.streamTimezone}</b></div>
            <div className="booking-stat"><span>{ar ? "اللغة" : "Language"}</span><b>{campaign.language === "ar" ? (ar ? "عربي" : "Arabic") : (ar ? "إنجليزي" : "English")}</b></div>
            <div className="booking-stat"><span>{ar ? "المقاعد المتبقية" : "Slots remaining"}</span><b className="status-good">{campaign.slotsRemaining} / {campaign.maxSlots}</b></div>
            {campaign.logoUrl && (
              <div style={{ marginTop: 12, textAlign: "center" }}>
                <img src={campaign.logoUrl} alt="Logo" style={{ maxHeight: 60, maxWidth: "100%" }} />
              </div>
            )}
          </div>

          {campaign.isOwner && (
            <div className="panel" style={{ padding: 16, marginTop: 16 }}>
              <h3 style={{ fontSize: 14, margin: "0 0 12px" }}>{ar ? "دعوة صانع محتوى" : "Invite a creator"}</h3>
              <form onSubmit={handleInvite} style={{ display: "flex", gap: 8 }}>
                <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder={ar ? "البريد الإلكتروني" : "Email"} style={{ flex: 1, border: "1px solid var(--line)", borderRadius: 11, padding: "9px 11px", background: "var(--panel)" }} />
                <button type="submit" className="button button-primary compact">{ar ? "أرسل" : "Invite"}</button>
              </form>
              {inviteSuccess && <small style={{ color: "var(--green)", display: "block", marginTop: 8 }}>{ar ? "تم إرسال الدعوة" : "Invitation sent"}</small>}
            </div>
          )}
        </div>
      </div>

      {campaign.isOwner && applications.length > 0 && (
        <div className="panel" style={{ marginTop: 16, padding: 8 }}>
          <div className="panel-head">
            <strong>{ar ? "الطلبات" : "Applications"} ({applications.length})</strong>
          </div>
          <div className="deal-list">
            {applications.map(app => (
              <div key={app.id} className="deal-row" style={{ gridTemplateColumns: "1fr 1fr auto" }}>
                <div>
                  <strong>{app.creatorName}</strong>
                  <small>{app.creatorOrgName}</small>
                </div>
                <div>
                  <small><a href={app.channelLink} target="_blank" rel="noopener noreferrer" style={{ color: "var(--green)" }}>{ar ? "رابط القناة" : "Channel link"} ↗</a></small>
                  {app.note && <small>{app.note}</small>}
                </div>
                <div>
                  {app.status === "pending" && (
                    <button className="button button-primary compact" disabled={sendingOffer === app.id}
                      onClick={() => handleSendOffer(app.id)}>
                      {sendingOffer === app.id ? "..." : (ar ? "أرسل العرض" : "Send offer")}
                    </button>
                  )}
                  {app.status === "accepted" && <span className="stage-pill stage-completed">{ar ? "تم إرسال العرض" : "Offer sent"}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
