"use client";

import { useEffect, useState } from "react";

type AgreementStatus = "draft" | "pending_sponsor" | "pending_creator" | "active" | "completed" | "cancelled" | "disputed";

type Agreement = {
  id: string;
  dealId: string | null;
  title: string;
  totalValue: string;
  currency: string;
  status: AgreementStatus;
  sponsorAcceptedAt: string | null;
  creatorAcceptedAt: string | null;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
};

type Deliverable = {
  id: string;
  agreementId: string;
  title: string;
  description: string | null;
  responsibleParty: "sponsor" | "creator";
  quantity: number;
  deadline: string | null;
  status: string;
};

const statusColors: Record<AgreementStatus, string> = {
  draft: "var(--ink-muted, #8a9a94)",
  pending_sponsor: "var(--gold, #b69248)",
  pending_creator: "var(--gold, #b69248)",
  active: "var(--green, #09685d)",
  completed: "#2d8a4e",
  cancelled: "#777",
  disputed: "#c74a4a",
};

export function AgreementsCenter({ locale }: { locale: string }) {
  const isAr = locale === "ar";
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "active" | "draft" | "completed">("all");

  useEffect(() => {
    fetch("/api/agreements")
      .then((r) => r.json())
      .then((d) => {
        setAgreements(d.agreements ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) { setDeliverables([]); return; }
    fetch(`/api/agreements?id=${selectedId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.agreement?.deliverables) setDeliverables(d.agreement.deliverables);
      })
      .catch(() => {});
  }, [selectedId]);

  const statusLabel = (s: AgreementStatus) => {
    const labels: Record<string, Record<AgreementStatus, string>> = {
      ar: { draft: "مسودة", pending_sponsor: "بانتظار الراعي", pending_creator: "بانتظار صانع المحتوى", active: "نشطة", completed: "مكتملة", cancelled: "ملغاة", disputed: "متنازع عليها" },
      en: { draft: "Draft", pending_sponsor: "Pending Sponsor", pending_creator: "Pending Creator", active: "Active", completed: "Completed", cancelled: "Cancelled", disputed: "Disputed" },
    };
    return labels[isAr ? "ar" : "en"][s];
  };

  const filtered = agreements.filter((a) => {
    if (tab === "all") return true;
    if (tab === "active") return a.status === "active";
    if (tab === "draft") return a.status === "draft" || a.status === "pending_sponsor" || a.status === "pending_creator";
    if (tab === "completed") return a.status === "completed";
    return true;
  });

  const formatSAR = (v: string) => {
    const n = parseFloat(v);
    if (isNaN(n)) return v;
    return `${isAr ? "ر.س" : "SAR"} ${n.toLocaleString()}`;
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <p className="eyebrow">{isAr ? "العقود" : "Contracts"}</p>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>{isAr ? "الاتفاقيات" : "Agreements"}</h1>
      </div>

      <div className="showcase-tabs" style={{ marginBottom: 20 }}>
        {(["all", "active", "draft", "completed"] as const).map((t) => (
          <button key={t} className={`showcase-tab${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
            {t === "all" ? (isAr ? "الكل" : "All") :
             t === "active" ? (isAr ? "نشطة" : "Active") :
             t === "draft" ? (isAr ? "مسودة" : "Drafts") :
             (isAr ? "مكتملة" : "Completed")}
            <span className="badge" style={{ marginInlineStart: 6, fontSize: 11 }}>
              {agreements.filter((a) => t === "all" ? true : t === "active" ? a.status === "active" : t === "draft" ? ["draft", "pending_sponsor", "pending_creator"].includes(a.status) : a.status === "completed").length}
            </span>
          </button>
        ))}
      </div>

      {loading && <p style={{ textAlign: "center", padding: 40, opacity: 0.6 }}>{isAr ? "جارٍ التحميل..." : "Loading..."}</p>}

      {!loading && filtered.length === 0 && (
        <div className="panel" style={{ textAlign: "center", padding: 48 }}>
          <p style={{ fontSize: "1.1rem", fontWeight: 600, marginBottom: 8 }}>{isAr ? "لا توجد اتفاقيات" : "No agreements yet"}</p>
          <p style={{ opacity: 0.6 }}>{isAr ? "ستظهر الاتفاقيات عند إنشاء صفقات" : "Agreements will appear as deals progress"}</p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="agreement-list">
          {filtered.map((a) => (
            <div
              key={a.id}
              className="panel"
              style={{ padding: 16, marginBottom: 12, cursor: "pointer", borderLeft: selectedId === a.id ? "3px solid var(--green)" : "3px solid transparent" }}
              onClick={() => setSelectedId(selectedId === a.id ? null : a.id)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: "0 0 4px" }}>{a.title}</h3>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 13, opacity: 0.6 }}>
                    {a.startDate && <span>{isAr ? "بداية" : "Start"}: {new Date(a.startDate).toLocaleDateString(isAr ? "ar-SA" : "en-US")}</span>}
                    {a.endDate && <span>{isAr ? "نهاية" : "End"}: {new Date(a.endDate).toLocaleDateString(isAr ? "ar-SA" : "en-US")}</span>}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span style={{ fontWeight: 700, fontSize: "1.1rem" }}>{formatSAR(a.totalValue)}</span>
                  <div style={{ marginTop: 4 }}>
                    <span className="badge" style={{ background: statusColors[a.status], color: "#fff", fontSize: 11 }}>
                      {statusLabel(a.status)}
                    </span>
                  </div>
                </div>
              </div>

              {selectedId === a.id && deliverables.length > 0 && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                  <strong style={{ fontSize: 13 }}>{isAr ? "المخرجات" : "Deliverables"}</strong>
                  <div style={{ marginTop: 8 }}>
                    {deliverables.map((d) => (
                      <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>
                        <div>
                          <span style={{ fontWeight: 500, fontSize: 14 }}>{d.title}</span>
                          {d.description && <span style={{ fontSize: 12, opacity: 0.5, marginInlineStart: 8 }}>{d.description}</span>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 12, opacity: 0.6 }}>
                            {d.responsibleParty === "creator" ? (isAr ? "صانع المحتوى" : "Creator") : (isAr ? "الراعي" : "Sponsor")}
                          </span>
                          <span className="badge" style={{ fontSize: 11 }}>{d.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedId === a.id && (
                <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
                  <a href={`/api/milestones?agreementId=${a.id}`} style={{ display: "none" }} />
                  <button className="button button-primary" style={{ fontSize: 13 }} onClick={(e) => { e.stopPropagation(); window.location.href = `/${locale}/milestones?agreement=${a.id}`; }}>
                    {isAr ? "عرض مراحل الدفع" : "View Milestones"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
