"use client";

import { useEffect, useState, useCallback } from "react";

type MilestoneStatus = "pending" | "eligible" | "approved" | "paid" | "disputed" | "cancelled";

type Milestone = {
  id: string;
  agreementId: string;
  title: string;
  description: string | null;
  amount: string;
  currency: string;
  percentage: number;
  sequenceOrder: number;
  status: MilestoneStatus;
  triggerCondition: string;
  eligibleAt: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  createdAt: string;
};

type Summary = {
  total: string;
  pending: string;
  eligible: string;
  approved: string;
  paid: string;
  disputed: string;
  cancelled: string;
};

type AgreementOption = { id: string; title: string };

const statusColors: Record<MilestoneStatus, string> = {
  pending: "var(--ink-muted, #8a9a94)",
  eligible: "var(--gold, #b69248)",
  approved: "var(--green, #09685d)",
  paid: "#2d8a4e",
  disputed: "#c74a4a",
  cancelled: "#777",
};

export function MilestonesCenter({ locale }: { locale: string }) {
  const isAr = locale === "ar";
  const [agreements, setAgreements] = useState<AgreementOption[]>([]);
  const [selectedAgreement, setSelectedAgreement] = useState("");
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"overview" | "timeline">("overview");

  useEffect(() => {
    fetch("/api/agreements")
      .then((r) => r.json())
      .then((d) => {
        if (d.agreements) {
          setAgreements(d.agreements.map((a: { id: string; title: string }) => ({ id: a.id, title: a.title })));
          if (d.agreements.length > 0) setSelectedAgreement(d.agreements[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const loadMilestones = useCallback(async (agId: string) => {
    if (!agId) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/milestones?agreementId=${agId}`);
      const d = await r.json();
      setMilestones(d.milestones ?? []);
      setSummary(d.summary ?? null);
    } catch {
      setMilestones([]);
      setSummary(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (selectedAgreement) loadMilestones(selectedAgreement);
  }, [selectedAgreement, loadMilestones]);

  const formatSAR = (v: string) => {
    const n = parseFloat(v);
    if (isNaN(n)) return v;
    return `${isAr ? "ر.س" : "SAR"} ${n.toLocaleString()}`;
  };

  const statusLabel = (s: MilestoneStatus) => {
    const labels: Record<string, Record<MilestoneStatus, string>> = {
      ar: { pending: "معلّق", eligible: "مؤهل", approved: "معتمد", paid: "مدفوع", disputed: "متنازع", cancelled: "ملغى" },
      en: { pending: "Pending", eligible: "Eligible", approved: "Approved", paid: "Paid", disputed: "Disputed", cancelled: "Cancelled" },
    };
    return labels[isAr ? "ar" : "en"][s];
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
        <div>
          <p className="eyebrow">{isAr ? "المدفوعات" : "Payments"}</p>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>{isAr ? "مراحل الدفع" : "Payment Milestones"}</h1>
        </div>
        {agreements.length > 0 && (
          <div className="field" style={{ minWidth: 220 }}>
            <select value={selectedAgreement} onChange={(e) => setSelectedAgreement(e.target.value)}>
              {agreements.map((a) => (
                <option key={a.id} value={a.id}>{a.title}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="showcase-tabs" style={{ marginBottom: 20 }}>
        <button className={`showcase-tab${tab === "overview" ? " active" : ""}`} onClick={() => setTab("overview")}>
          {isAr ? "نظرة عامة" : "Overview"}
        </button>
        <button className={`showcase-tab${tab === "timeline" ? " active" : ""}`} onClick={() => setTab("timeline")}>
          {isAr ? "الجدول الزمني" : "Timeline"}
        </button>
      </div>

      {loading && <p style={{ textAlign: "center", padding: 40, opacity: 0.6 }}>{isAr ? "جارٍ التحميل..." : "Loading..."}</p>}

      {!loading && tab === "overview" && (
        <>
          {summary && (
            <div className="kpi-grid" style={{ marginBottom: 24 }}>
              <div className="kpi-card"><span className="kpi-label">{isAr ? "الإجمالي" : "Total"}</span><span className="kpi-value">{formatSAR(summary.total)}</span></div>
              <div className="kpi-card"><span className="kpi-label">{isAr ? "مدفوع" : "Paid"}</span><span className="kpi-value" style={{ color: "var(--green)" }}>{formatSAR(summary.paid)}</span></div>
              <div className="kpi-card"><span className="kpi-label">{isAr ? "معتمد" : "Approved"}</span><span className="kpi-value" style={{ color: "var(--green)" }}>{formatSAR(summary.approved)}</span></div>
              <div className="kpi-card"><span className="kpi-label">{isAr ? "معلّق" : "Pending"}</span><span className="kpi-value">{formatSAR(summary.pending)}</span></div>
            </div>
          )}

          {milestones.length === 0 && !loading && (
            <div className="panel" style={{ textAlign: "center", padding: 48 }}>
              <p style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: 8 }}>{isAr ? "لا توجد مراحل دفع" : "No milestones yet"}</p>
              <p style={{ opacity: 0.6 }}>{isAr ? "ستظهر مراحل الدفع عند إنشاء اتفاقية" : "Milestones will appear when an agreement is created"}</p>
            </div>
          )}

          <div className="milestone-list">
            {milestones.map((m) => (
              <div key={m.id} className="panel" style={{ padding: 16, marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, fontSize: 14, opacity: 0.5 }}>#{m.sequenceOrder}</span>
                      <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: 0 }}>{m.title}</h3>
                    </div>
                    {m.description && <p style={{ fontSize: 13, opacity: 0.7, margin: "4px 0 0" }}>{m.description}</p>}
                    <p style={{ fontSize: 13, opacity: 0.5, margin: "6px 0 0" }}>{m.triggerCondition}</p>
                  </div>
                  <div style={{ textAlign: "right", minWidth: 120 }}>
                    <span style={{ fontWeight: 700, fontSize: "1.1rem" }}>{formatSAR(m.amount)}</span>
                    <span style={{ display: "block", fontSize: 12, opacity: 0.5 }}>{m.percentage}%</span>
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
                  <span className="badge" style={{ background: statusColors[m.status], color: "#fff", fontSize: 12 }}>
                    {statusLabel(m.status)}
                  </span>
                  <span style={{ fontSize: 12, opacity: 0.5 }}>
                    {m.paidAt ? `${isAr ? "دُفع" : "Paid"} ${new Date(m.paidAt).toLocaleDateString(isAr ? "ar-SA" : "en-US")}` :
                     m.approvedAt ? `${isAr ? "اُعتمد" : "Approved"} ${new Date(m.approvedAt).toLocaleDateString(isAr ? "ar-SA" : "en-US")}` :
                     m.eligibleAt ? `${isAr ? "أُهّل" : "Eligible"} ${new Date(m.eligibleAt).toLocaleDateString(isAr ? "ar-SA" : "en-US")}` :
                     ""}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {!loading && tab === "timeline" && (
        <div className="panel" style={{ padding: 24 }}>
          {milestones.length === 0 ? (
            <p style={{ textAlign: "center", opacity: 0.6 }}>{isAr ? "لا توجد مراحل لعرضها" : "No milestones to display"}</p>
          ) : (
            <div className="milestone-timeline">
              {milestones.sort((a, b) => a.sequenceOrder - b.sequenceOrder).map((m, i) => (
                <div key={m.id} style={{ display: "flex", gap: 16, marginBottom: i < milestones.length - 1 ? 24 : 0 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: "50%",
                      background: m.status === "paid" ? "var(--green)" : m.status === "approved" ? "var(--green)" : "var(--ink-muted, #8a9a94)",
                      color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 13, fontWeight: 700
                    }}>
                      {m.status === "paid" ? "✓" : m.sequenceOrder}
                    </div>
                    {i < milestones.length - 1 && (
                      <div style={{ width: 2, flex: 1, background: "var(--line)", marginTop: 4 }} />
                    )}
                  </div>
                  <div style={{ flex: 1, paddingBottom: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: 14 }}>{m.title}</strong>
                      <span style={{ fontWeight: 600 }}>{formatSAR(m.amount)}</span>
                    </div>
                    <span className="badge" style={{ background: statusColors[m.status], color: "#fff", fontSize: 11, marginTop: 4 }}>
                      {statusLabel(m.status)}
                    </span>
                    <p style={{ fontSize: 12, opacity: 0.5, margin: "4px 0 0" }}>{m.triggerCondition}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
