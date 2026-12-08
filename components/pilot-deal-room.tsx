"use client";
import { useState, useEffect, useCallback } from "react";
import type { Locale } from "@/lib/types";

type PilotDealData = {
  id: string;
  campaignTitle: string;
  campaignObjective: string;
  buyerName: string;
  buyerNameAr: string;
  sellerName: string;
  sellerNameAr: string;
  stage: string;
  payoutAmount: number;
  currency: string;
  streamScheduledAt: string;
  streamTimezone: string;
  deliverables: string[];
  logoUrl?: string;
  mentionScript?: string;
  disclosureInstructions?: string;
  recordingUrl?: string;
  recordingTimestamps?: string;
  correctionReason?: string;
  completedAt?: string;
  role: "sponsor" | "creator";
  isBuyer: boolean;
  isSeller: boolean;
};

const STAGES = ["offer", "accepted", "awaiting_stream", "awaiting_evidence_approval", "completed"];

export function PilotDealRoom({ dealId, locale }: { dealId: string; locale: Locale }) {
  const ar = locale === "ar";
  const [deal, setDeal] = useState<PilotDealData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/pilot/deals/${dealId}`);
    if (!res.ok) { setLoading(false); return; }
    setDeal((await res.json()).data);
    setLoading(false);
  }, [dealId]);

  useEffect(() => { load(); }, [load]);

  async function doAction(action: string, extra?: Record<string, string>) {
    setActionLoading(true);
    setError("");
    const res = await fetch(`/api/pilot/deals/${dealId}/actions`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    if (!res.ok) { const j = await res.json(); setError(j.error || "Action failed"); }
    else { await load(); }
    setActionLoading(false);
  }

  async function handleEvidence(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await doAction("submit_evidence", {
      recordingUrl: form.get("recordingUrl") as string,
      timestamps: (form.get("timestamps") as string) || "",
    });
  }

  async function handleCorrection(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await doAction("request_correction", { reason: form.get("reason") as string });
  }

  if (loading) return <div className="empty-state"><p>{ar ? "جارٍ التحميل..." : "Loading..."}</p></div>;
  if (!deal) return <div className="empty-state"><h3>{ar ? "الصفقة غير موجودة" : "Deal not found"}</h3></div>;

  const stageLabels: Record<string, { ar: string; en: string }> = {
    offer: { ar: "عرض", en: "Offer" },
    accepted: { ar: "مقبول", en: "Accepted" },
    awaiting_stream: { ar: "بانتظار البث", en: "Awaiting stream" },
    awaiting_evidence_approval: { ar: "بانتظار الاعتماد", en: "Awaiting approval" },
    completed: { ar: "مكتمل", en: "Completed" },
    disputed: { ar: "متنازع عليه", en: "Disputed" },
    cancelled: { ar: "ملغى", en: "Cancelled" },
  };

  const currentStageIndex = STAGES.indexOf(deal.stage);
  const streamDate = deal.streamScheduledAt ? new Date(deal.streamScheduledAt) : null;
  const counterparty = deal.role === "sponsor"
    ? (ar ? deal.sellerNameAr : deal.sellerName)
    : (ar ? deal.buyerNameAr : deal.buyerName);

  return (
    <div>
      <div className="panel" style={{ padding: 24, marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>{ar ? "غرفة الصفقة" : "Deal room"}</div>
            <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>{deal.campaignTitle}</h1>
            <p style={{ color: "var(--muted)", fontSize: 12, margin: 0 }}>
              {ar ? "مع" : "with"} {counterparty}
            </p>
          </div>
          <div style={{ textAlign: ar ? "left" : "right" }}>
            <small style={{ color: "var(--muted)", fontSize: 10 }}>{ar ? "المبلغ" : "Payout"}</small>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--green)" }}>{deal.payoutAmount.toLocaleString()} <span style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "ر.س" : "SAR"}</span></div>
          </div>
        </div>
      </div>

      {/* Stage tracker */}
      <div className="panel" style={{ padding: "20px 24px", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 0, position: "relative" }}>
          {STAGES.map((s, i) => {
            const isActive = i <= currentStageIndex && currentStageIndex >= 0;
            const isCurrent = s === deal.stage;
            return (
              <div key={s} style={{ flex: 1, textAlign: "center", position: "relative" }}>
                {i > 0 && <div style={{ position: "absolute", top: 14, right: "50%", left: ar ? "50%" : undefined, width: "100%", height: 3, background: isActive ? "var(--green)" : "var(--line)", zIndex: 0, transform: ar ? undefined : undefined }} />}
                <div style={{ width: 30, height: 30, borderRadius: "50%", margin: "0 auto 8px", display: "grid", placeItems: "center", fontSize: 10, fontWeight: 800, position: "relative", zIndex: 1, background: isCurrent ? "var(--green)" : isActive ? "var(--green-3)" : "var(--panel)", color: isCurrent ? "#fff" : isActive ? "var(--green)" : "var(--muted)", border: `2px solid ${isActive ? "var(--green)" : "var(--line)"}` }}>
                  {isActive && i < currentStageIndex ? "✓" : i + 1}
                </div>
                <small style={{ fontSize: 9, color: isCurrent ? "var(--ink)" : "var(--muted)", fontWeight: isCurrent ? 700 : 400 }}>
                  {ar ? stageLabels[s]?.ar : stageLabels[s]?.en}
                </small>
              </div>
            );
          })}
        </div>
      </div>

      {error && <div className="error-box" style={{ marginBottom: 16 }}>{error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16, alignItems: "start" }}>
        <div>
          {/* Next action panel */}
          <div className="panel" style={{ padding: 20, marginBottom: 16, borderColor: "var(--green)", borderWidth: 2 }}>
            <h3 style={{ fontSize: 14, marginBottom: 10, color: "var(--green)" }}>{ar ? "الخطوة التالية" : "Next action"}</h3>

            {deal.stage === "offer" && deal.role === "creator" && (
              <div>
                <p style={{ fontSize: 13, marginBottom: 12 }}>{ar ? "لديك عرض رعاية — راجع التفاصيل واقبل أو ارفض." : "You have a sponsorship offer — review details and accept or decline."}</p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="button button-primary" disabled={actionLoading} onClick={() => doAction("accept")}>
                    {ar ? "اقبل العرض" : "Accept offer"}
                  </button>
                  <button className="button button-secondary" disabled={actionLoading} onClick={() => doAction("decline")}>
                    {ar ? "ارفض" : "Decline"}
                  </button>
                </div>
              </div>
            )}

            {deal.stage === "offer" && deal.role === "sponsor" && (
              <p style={{ fontSize: 13 }}>{ar ? "بانتظار قبول صانع المحتوى للعرض." : "Waiting for the creator to accept the offer."}</p>
            )}

            {deal.stage === "accepted" && deal.role === "creator" && (
              <p style={{ fontSize: 13 }}>{ar ? "تم قبول العرض! جهّز البث وأرسل رابط التسجيل بعد الانتهاء." : "Offer accepted! Prepare your stream and submit the recording link after."}</p>
            )}

            {(deal.stage === "accepted" || deal.stage === "awaiting_stream") && deal.role === "creator" && (
              <div>
                {deal.correctionReason && (
                  <div style={{ background: "#3A2020", border: "1px solid #4A2525", borderRadius: 12, padding: 12, marginBottom: 12 }}>
                    <strong style={{ fontSize: 11, color: "var(--danger)" }}>{ar ? "طلب تعديل:" : "Correction requested:"}</strong>
                    <p style={{ fontSize: 12, margin: "4px 0 0" }}>{deal.correctionReason}</p>
                  </div>
                )}
                <form onSubmit={handleEvidence}>
                  <div className="field">
                    <span>{ar ? "رابط التسجيل" : "Recording URL"}</span>
                    <input name="recordingUrl" type="url" required placeholder="https://youtube.com/watch?v=..." defaultValue={deal.recordingUrl ?? ""} />
                  </div>
                  <div className="field">
                    <span>{ar ? "الأوقات المهمة (اختياري)" : "Key timestamps (optional)"}</span>
                    <input name="timestamps" placeholder={ar ? "مثال: 5:30 — إشارة الراعي" : "e.g. 5:30 — sponsor mention"} defaultValue={deal.recordingTimestamps ?? ""} />
                  </div>
                  <button type="submit" className="button button-primary" disabled={actionLoading}>
                    {ar ? "أرسل التسجيل" : "Submit recording"}
                  </button>
                </form>
              </div>
            )}

            {deal.stage === "awaiting_evidence_approval" && deal.role === "sponsor" && (
              <div>
                <p style={{ fontSize: 13, marginBottom: 10 }}>{ar ? "صانع المحتوى أرسل التسجيل — راجعه واعتمد أو اطلب تعديل." : "Creator submitted the recording — review and approve or request correction."}</p>
                {deal.recordingUrl && (
                  <div style={{ background: "var(--bg)", padding: 12, borderRadius: 12, marginBottom: 12 }}>
                    <small style={{ color: "var(--muted)" }}>{ar ? "رابط التسجيل:" : "Recording:"}</small>
                    <a href={deal.recordingUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block", color: "var(--green)", fontWeight: 700, fontSize: 13, wordBreak: "break-all" }}>{deal.recordingUrl}</a>
                    {deal.recordingTimestamps && <small style={{ color: "var(--muted)", display: "block", marginTop: 4 }}>{deal.recordingTimestamps}</small>}
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <button className="button button-primary" disabled={actionLoading} onClick={() => doAction("approve_evidence")}>
                    {ar ? "اعتمد" : "Approve"}
                  </button>
                </div>
                <details>
                  <summary style={{ cursor: "pointer", fontSize: 12, color: "var(--muted)" }}>{ar ? "اطلب تعديل..." : "Request correction..."}</summary>
                  <form onSubmit={handleCorrection} style={{ marginTop: 8 }}>
                    <div className="field">
                      <span>{ar ? "سبب التعديل" : "Correction reason"}</span>
                      <textarea name="reason" required minLength={1} maxLength={2000} rows={2} />
                    </div>
                    <button type="submit" className="button button-secondary" disabled={actionLoading}>{ar ? "أرسل طلب التعديل" : "Send correction request"}</button>
                  </form>
                </details>
              </div>
            )}

            {deal.stage === "awaiting_evidence_approval" && deal.role === "creator" && (
              <p style={{ fontSize: 13 }}>{ar ? "الراعي يراجع التسجيل." : "Sponsor is reviewing the recording."}</p>
            )}

            {deal.stage === "completed" && (
              <div style={{ textAlign: "center", padding: 20 }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>✓</div>
                <strong style={{ color: "var(--green)", fontSize: 16 }}>{ar ? "اكتملت الصفقة بنجاح!" : "Deal completed successfully!"}</strong>
                <p style={{ fontSize: 12, color: "var(--muted)", margin: "8px 0 0" }}>
                  {deal.completedAt ? new Date(deal.completedAt).toLocaleDateString(ar ? "ar-SA" : "en-US") : ""}
                </p>
              </div>
            )}

            {deal.stage === "cancelled" && (
              <p style={{ fontSize: 13, color: "var(--danger)" }}>{ar ? "تم إلغاء هذه الصفقة." : "This deal has been cancelled."}</p>
            )}
          </div>
        </div>

        {/* Deal details sidebar */}
        <div>
          <div className="panel" style={{ padding: 16 }}>
            <h3 style={{ fontSize: 13, margin: "0 0 12px" }}>{ar ? "تفاصيل الصفقة" : "Deal details"}</h3>
            <div className="booking-stat"><span>{ar ? "المبلغ" : "Payout"}</span><b style={{ color: "var(--green)" }}>{deal.payoutAmount.toLocaleString()} {ar ? "ر.س" : "SAR"}</b></div>
            {streamDate && (
              <>
                <div className="booking-stat"><span>{ar ? "التاريخ" : "Date"}</span><b>{streamDate.toLocaleDateString(ar ? "ar-SA" : "en-US", { weekday: "long", month: "long", day: "numeric", timeZone: deal.streamTimezone })}</b></div>
                <div className="booking-stat"><span>{ar ? "الوقت" : "Time"}</span><b>{streamDate.toLocaleTimeString(ar ? "ar-SA" : "en-US", { hour: "2-digit", minute: "2-digit", timeZone: deal.streamTimezone })}</b></div>
              </>
            )}
            <div className="booking-stat"><span>{ar ? "الحالة" : "Status"}</span>
              <span className={`stage-pill ${deal.stage === "completed" ? "stage-completed" : ""}`}>
                {ar ? stageLabels[deal.stage]?.ar : stageLabels[deal.stage]?.en}
              </span>
            </div>
          </div>

          {deal.deliverables.length > 0 && (
            <div className="panel" style={{ padding: 16, marginTop: 12 }}>
              <h3 style={{ fontSize: 13, margin: "0 0 10px" }}>{ar ? "المخرجات" : "Deliverables"}</h3>
              <ul style={{ margin: 0, paddingInlineStart: 16 }}>
                {deal.deliverables.map((d, i) => <li key={i} style={{ fontSize: 11, marginBottom: 4 }}>{d}</li>)}
              </ul>
            </div>
          )}

          {deal.mentionScript && (
            <div className="panel" style={{ padding: 16, marginTop: 12 }}>
              <h3 style={{ fontSize: 13, margin: "0 0 8px" }}>{ar ? "نص الإشارة" : "Mention script"}</h3>
              <div style={{ background: "var(--bg)", padding: 10, borderRadius: 10, fontSize: 11, lineHeight: 1.7 }}>{deal.mentionScript}</div>
            </div>
          )}

          {deal.disclosureInstructions && (
            <div className="panel" style={{ padding: 16, marginTop: 12 }}>
              <h3 style={{ fontSize: 13, margin: "0 0 8px" }}>{ar ? "تعليمات الإفصاح" : "Disclosure"}</h3>
              <p style={{ fontSize: 11, color: "var(--ink-2)", margin: 0 }}>{deal.disclosureInstructions}</p>
            </div>
          )}

          {deal.logoUrl && (
            <div className="panel" style={{ padding: 16, marginTop: 12, textAlign: "center" }}>
              <small style={{ color: "var(--muted)" }}>{ar ? "شعار الراعي" : "Sponsor logo"}</small>
              <img src={deal.logoUrl} alt="Logo" style={{ maxHeight: 50, maxWidth: "100%", marginTop: 8 }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
