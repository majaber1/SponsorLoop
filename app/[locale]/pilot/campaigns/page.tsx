"use client";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";

type Campaign = {
  id: string;
  title: string;
  payoutAmount: number;
  visibility: string;
  maxSlots: number;
  streamDate: string;
  status: string;
  applicationCount: number;
  activeDeals: number;
  createdAt: string;
};

export default function PilotCampaignsPage() {
  const { locale } = useParams<{ locale: string }>();
  const ar = locale === "ar";
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/pilot/campaigns")
      .then(r => r.json())
      .then(j => { setCampaigns(j.data ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-section"><div className="container"><p>{ar ? "جارٍ التحميل..." : "Loading..."}</p></div></div>;

  return (
    <div className="page-section">
      <div className="container">
        <div className="page-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div className="eyebrow">{ar ? "حملات الرعاية" : "Sponsorship campaigns"}</div>
            <h1>{ar ? "حملاتي" : "My campaigns"}</h1>
          </div>
          <a href={`/${locale}/pilot/campaigns/new`} className="button button-primary">
            {ar ? "+ حملة جديدة" : "+ New campaign"}
          </a>
        </div>

        {campaigns.length === 0 ? (
          <div className="empty-state">
            <h3>{ar ? "لا توجد حملات بعد" : "No campaigns yet"}</h3>
            <p>{ar ? "أنشئ أول حملة رعاية للبث المباشر" : "Create your first livestream sponsorship campaign"}</p>
          </div>
        ) : (
          <div className="deal-list">
            {campaigns.map(c => {
              const date = new Date(c.streamDate);
              return (
                <a key={c.id} href={`/${locale}/pilot/campaigns/${c.id}`} className="deal-row" style={{ textDecoration: "none", color: "inherit" }}>
                  <div>
                    <strong>{c.title}</strong>
                    <small>{date.toLocaleDateString(ar ? "ar-SA" : "en-US", { month: "short", day: "numeric" })}</small>
                  </div>
                  <div>
                    <small>{c.payoutAmount.toLocaleString()} {ar ? "ر.س" : "SAR"}</small>
                  </div>
                  <div>
                    <small>{c.applicationCount} {ar ? "طلب" : "applications"}</small>
                  </div>
                  <div>
                    <span className={`stage-pill ${c.status === "active" ? "stage-completed" : ""}`}>
                      {c.status === "active" ? (ar ? "نشطة" : "Active") : c.status}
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
