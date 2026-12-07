"use client";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";

type PilotDeal = {
  id: string;
  campaignTitle: string;
  stage: string;
  payoutAmount: number;
  buyerName: string;
  buyerNameAr: string;
  sellerName: string;
  sellerNameAr: string;
  role: "sponsor" | "creator";
  updatedAt: string;
};

const stageLabels: Record<string, { ar: string; en: string }> = {
  offer: { ar: "عرض", en: "Offer" },
  accepted: { ar: "مقبول", en: "Accepted" },
  awaiting_stream: { ar: "بانتظار البث", en: "Awaiting stream" },
  awaiting_evidence_approval: { ar: "بانتظار الاعتماد", en: "Awaiting approval" },
  completed: { ar: "مكتمل", en: "Completed" },
  disputed: { ar: "متنازع عليه", en: "Disputed" },
  cancelled: { ar: "ملغى", en: "Cancelled" },
};

export default function PilotDealsPage() {
  const { locale } = useParams<{ locale: string }>();
  const ar = locale === "ar";
  const [deals, setDeals] = useState<PilotDeal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/pilot/deals")
      .then(r => r.json())
      .then(j => { setDeals(j.data ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-section"><div className="container"><p>{ar ? "جارٍ التحميل..." : "Loading..."}</p></div></div>;

  return (
    <div className="page-section">
      <div className="container">
        <div className="page-title">
          <div className="eyebrow">{ar ? "صفقات الرعاية" : "Sponsorship deals"}</div>
          <h1>{ar ? "صفقاتي" : "My deals"}</h1>
        </div>

        {deals.length === 0 ? (
          <div className="empty-state">
            <h3>{ar ? "لا توجد صفقات بعد" : "No deals yet"}</h3>
            <p>{ar ? "ستظهر صفقاتك هنا بعد قبول العروض" : "Your deals will appear here after accepting offers"}</p>
          </div>
        ) : (
          <div className="deal-list">
            {deals.map(d => {
              const counterparty = d.role === "sponsor"
                ? (ar ? d.sellerNameAr : d.sellerName)
                : (ar ? d.buyerNameAr : d.buyerName);
              const label = stageLabels[d.stage];
              return (
                <a key={d.id} href={`/${locale}/pilot/deals/${d.id}`} className="deal-row" style={{ textDecoration: "none", color: "inherit" }}>
                  <div>
                    <strong>{d.campaignTitle}</strong>
                    <small>{ar ? "مع" : "with"} {counterparty}</small>
                  </div>
                  <div>
                    <small>{d.payoutAmount.toLocaleString()} {ar ? "ر.س" : "SAR"}</small>
                  </div>
                  <div>
                    <span className={`stage-pill ${d.stage === "completed" ? "stage-completed" : ""}`}>
                      {ar ? label?.ar : label?.en}
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
