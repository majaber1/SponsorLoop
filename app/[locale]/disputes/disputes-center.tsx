"use client";

import { useState, useEffect } from "react";

type Dispute = {
  id: string;
  agreement_id: string;
  dispute_type: string;
  description: string;
  status: string;
  raised_by: string;
  assigned_to: string | null;
  resolution: string | null;
  created_at: string;
  updated_at: string;
};

type StatusFilter = "all" | "open" | "investigating" | "resolved" | "escalated";

export function DisputesCenter({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/disputes");
        if (res.ok) {
          const data = await res.json();
          setDisputes(data.disputes ?? []);
        }
      } catch { /* ignore */ }
      setLoading(false);
    }
    load();
  }, []);

  const filtered = filter === "all" ? disputes : disputes.filter(d => d.status === filter);

  const statusFilters: { key: StatusFilter; label: string; labelAr: string }[] = [
    { key: "all", label: "All", labelAr: "الكل" },
    { key: "open", label: "Open", labelAr: "مفتوحة" },
    { key: "investigating", label: "Investigating", labelAr: "قيد التحقيق" },
    { key: "escalated", label: "Escalated", labelAr: "متصاعدة" },
    { key: "resolved", label: "Resolved", labelAr: "محلولة" },
  ];

  const statusColor: Record<string, { bg: string; color: string }> = {
    open: { bg: "#3A2020", color: "var(--danger)" },
    investigating: { bg: "var(--gold-soft)", color: "var(--gold)" },
    escalated: { bg: "#1E1E38", color: "#9B8FC0" },
    resolved: { bg: "var(--green-3)", color: "var(--green)" },
  };

  const typeLabel: Record<string, { en: string; ar: string }> = {
    deliverable_quality: { en: "Deliverable Quality", ar: "جودة التسليمات" },
    payment_dispute: { en: "Payment Dispute", ar: "نزاع مالي" },
    timeline_breach: { en: "Timeline Breach", ar: "تجاوز الموعد" },
    scope_change: { en: "Scope Change", ar: "تغيير النطاق" },
    contract_violation: { en: "Contract Violation", ar: "مخالفة عقدية" },
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-title">
          <span className="eyebrow">{ar ? "إدارة النزاعات" : "Dispute Management"}</span>
          <h1>{ar ? "مركز حل النزاعات" : "Dispute Resolution Center"}</h1>
          <p>
            {ar
              ? "تتبع وإدارة النزاعات بين الأطراف. كل نزاع يمر بعملية تحقيق عادلة وشفافة."
              : "Track and manage disputes between parties. Every dispute goes through a fair and transparent investigation process."}
          </p>
        </div>

        <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", marginBottom: 24 }}>
          <div className="kpi-card">
            <small>{ar ? "إجمالي النزاعات" : "Total Disputes"}</small>
            <strong>{disputes.length}</strong>
            <b>{ar ? "جميع الحالات" : "All cases"}</b>
          </div>
          <div className="kpi-card">
            <small>{ar ? "مفتوحة" : "Open"}</small>
            <strong>{disputes.filter(d => d.status === "open").length}</strong>
            <b>{ar ? "بانتظار المراجعة" : "Awaiting review"}</b>
          </div>
          <div className="kpi-card">
            <small>{ar ? "قيد التحقيق" : "Investigating"}</small>
            <strong>{disputes.filter(d => d.status === "investigating").length}</strong>
            <b>{ar ? "جاري العمل عليها" : "In progress"}</b>
          </div>
          <div className="kpi-card">
            <small>{ar ? "محلولة" : "Resolved"}</small>
            <strong>{disputes.filter(d => d.status === "resolved").length}</strong>
            <b>{ar ? "تم الحل" : "Closed"}</b>
          </div>
        </div>

        <div className="showcase-tabs" style={{ justifyContent: "flex-start", marginBottom: 20 }}>
          {statusFilters.map(f => (
            <button
              key={f.key}
              className={`showcase-tab ${filter === f.key ? "active" : ""}`}
              onClick={() => setFilter(f.key)}
              type="button"
            >
              {ar ? f.labelAr : f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="sponsor-empty-state">{ar ? "جارِ التحميل..." : "Loading..."}</div>
        ) : filtered.length === 0 ? (
          <div className="panel" style={{ padding: 40, textAlign: "center" }}>
            <p className="sponsor-empty-state">
              {ar
                ? "لا توجد نزاعات مسجلة. ستظهر هنا عند رفع أي نزاع."
                : "No disputes on record. They will appear here when a dispute is raised."}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map(d => {
              const colors = statusColor[d.status] ?? { bg: "#edf2f0", color: "#647971" };
              const tl = typeLabel[d.dispute_type];
              return (
                <div key={d.id} className="panel" style={{ padding: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span style={{ fontSize: ".78rem", fontWeight: 800, padding: "4px 10px", borderRadius: 999, background: colors.bg, color: colors.color, textTransform: "capitalize" }}>
                          {d.status}
                        </span>
                        <span style={{ fontSize: ".82rem", fontWeight: 600, color: "var(--ink-2)" }}>
                          {tl ? (ar ? tl.ar : tl.en) : d.dispute_type}
                        </span>
                      </div>
                      <p style={{ fontSize: ".92rem", color: "var(--ink-2)", lineHeight: 1.6, margin: "0 0 8px" }}>
                        {d.description}
                      </p>
                      <div style={{ display: "flex", gap: 16, fontSize: ".82rem", color: "var(--muted)" }}>
                        <span>{ar ? "الاتفاقية" : "Agreement"}: {d.agreement_id.slice(0, 8)}...</span>
                        <span>{ar ? "رفع بواسطة" : "Raised by"}: {d.raised_by.slice(0, 8)}...</span>
                        {d.assigned_to && <span>{ar ? "معيّن إلى" : "Assigned to"}: {d.assigned_to.slice(0, 8)}...</span>}
                      </div>
                    </div>
                    <div style={{ textAlign: "end", flexShrink: 0 }}>
                      <small style={{ color: "var(--muted)", fontSize: ".78rem" }}>
                        {new Date(d.created_at).toLocaleDateString(ar ? "ar-SA" : "en-US")}
                      </small>
                    </div>
                  </div>
                  {d.resolution && (
                    <div style={{ marginTop: 12, padding: 12, background: "var(--green-3)", borderRadius: 10 }}>
                      <strong style={{ fontSize: ".82rem", color: "var(--green)" }}>{ar ? "القرار" : "Resolution"}</strong>
                      <p style={{ fontSize: ".88rem", color: "var(--ink-2)", margin: "4px 0 0" }}>{d.resolution}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
