"use client";

import { useEffect, useState } from "react";

type Tab = "overview" | "allocations" | "create";
type PortfolioData = {
  id: string;
  name: string;
  totalBudget: number;
  spentAmount: number;
  currency: string;
};
type Allocation = {
  id: string;
  portfolioId: string;
  amount: number;
  spentAmount: number;
  status: string;
};

export function PortfolioDashboard({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [tab, setTab] = useState<Tab>("overview");
  const [portfolios, setPortfolios] = useState<PortfolioData[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/portfolio").then((r) => r.json()),
      fetch("/api/portfolio?allocations=true").then((r) => r.json()),
    ])
      .then(([pData, aData]) => {
        setPortfolios(pData.portfolios ?? []);
        setAllocations(aData.allocations ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const tabs: { key: Tab; label: string; labelAr: string }[] = [
    { key: "overview", label: "Budget Overview", labelAr: "نظرة عامة على الميزانية" },
    { key: "allocations", label: "Allocations", labelAr: "التخصيصات" },
    { key: "create", label: "New Portfolio", labelAr: "محفظة جديدة" },
  ];

  const totalBudget = portfolios.reduce((s, p) => s + p.totalBudget, 0);
  const totalSpent = portfolios.reduce((s, p) => s + p.spentAmount, 0);
  const remaining = totalBudget - totalSpent;

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-title">
          <span className="eyebrow">
            {ar ? "محفظة الرعاية" : "Sponsorship Portfolio"}
          </span>
          <h1>
            {ar ? "إدارة ميزانيات الرعاية" : "Manage Sponsorship Budgets"}
          </h1>
          <p>
            {ar
              ? "خصص الميزانيات وتتبع الإنفاق عبر حملات متعددة."
              : "Allocate budgets and track spending across multiple campaigns."}
          </p>
        </div>

        <div
          className="showcase-tabs"
          style={{ justifyContent: "flex-start", marginBottom: 24 }}
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              className={`showcase-tab ${tab === t.key ? "active" : ""}`}
              onClick={() => setTab(t.key)}
              type="button"
            >
              {ar ? t.labelAr : t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ textAlign: "center", color: "var(--muted)" }}>
            {ar ? "جارٍ التحميل..." : "Loading..."}
          </p>
        ) : tab === "overview" ? (
          <div>
            <div className="kpi-grid">
              <div className="kpi-card">
                <small>{ar ? "إجمالي الميزانية" : "Total Budget"}</small>
                <strong>
                  {totalBudget > 0 ? `${totalBudget.toLocaleString()} SAR` : "—"}
                </strong>
                <b>{ar ? "عبر جميع المحافظ" : "Across all portfolios"}</b>
              </div>
              <div className="kpi-card">
                <small>{ar ? "المُنفق" : "Spent"}</small>
                <strong>
                  {totalSpent > 0 ? `${totalSpent.toLocaleString()} SAR` : "—"}
                </strong>
                <b>{ar ? "حتى الآن" : "To date"}</b>
              </div>
              <div className="kpi-card">
                <small>{ar ? "المتبقي" : "Remaining"}</small>
                <strong>
                  {remaining > 0 ? `${remaining.toLocaleString()} SAR` : "—"}
                </strong>
                <b>{ar ? "متاح للتخصيص" : "Available to allocate"}</b>
              </div>
              <div className="kpi-card">
                <small>{ar ? "المحافظ النشطة" : "Active Portfolios"}</small>
                <strong>{portfolios.length}</strong>
                <b>{ar ? "قيد التشغيل" : "In operation"}</b>
              </div>
            </div>

            {portfolios.length === 0 ? (
              <div className="empty-state">
                <h3>{ar ? "لا توجد محافظ" : "No portfolios yet"}</h3>
                <p>
                  {ar
                    ? "أنشئ محفظة رعاية لبدء تخصيص ميزانياتك."
                    : "Create a sponsorship portfolio to start allocating your budgets."}
                </p>
              </div>
            ) : (
              <div className="allocation-list" style={{ marginTop: 20 }}>
                {portfolios.map((p) => (
                  <div key={p.id} className="allocation-item">
                    <div>
                      <strong>{p.name}</strong>
                      <small>{p.currency}</small>
                    </div>
                    <div style={{ textAlign: "end" }}>
                      <strong>
                        {p.spentAmount.toLocaleString()} / {p.totalBudget.toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <div className="allocation-progress">
                        <div
                          className="allocation-fill"
                          style={{
                            width: `${p.totalBudget > 0 ? (p.spentAmount / p.totalBudget) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : tab === "allocations" ? (
          <div>
            {allocations.length === 0 ? (
              <div className="empty-state">
                <h3>{ar ? "لا توجد تخصيصات" : "No allocations yet"}</h3>
                <p>
                  {ar
                    ? "خصص أموالاً من محافظك لحملات محددة."
                    : "Allocate funds from your portfolios to specific campaigns."}
                </p>
              </div>
            ) : (
              <div className="allocation-list">
                {allocations.map((a) => (
                  <div key={a.id} className="allocation-item">
                    <div>
                      <strong>
                        {ar ? "تخصيص" : "Allocation"} #{a.id.slice(0, 8)}
                      </strong>
                      <small>{a.status}</small>
                    </div>
                    <div style={{ textAlign: "end" }}>
                      <strong>{a.amount.toLocaleString()} SAR</strong>
                    </div>
                    <div>
                      <div className="allocation-progress">
                        <div
                          className="allocation-fill"
                          style={{
                            width: `${a.amount > 0 ? (a.spentAmount / a.amount) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="panel" style={{ padding: 24 }}>
            <strong style={{ fontSize: "1.1rem" }}>
              {ar ? "إنشاء محفظة جديدة" : "Create New Portfolio"}
            </strong>
            <p style={{ color: "var(--muted)", marginTop: 8 }}>
              {ar
                ? "سيتوفر إنشاء المحافظ عند ربط نظام الدفع. يمكنك إدارة المحافظ المنشأة بواسطة فريق العمليات."
                : "Portfolio creation will be available once the payment system is integrated. You can manage portfolios created by the operations team."}
            </p>
            <p
              style={{
                fontSize: ".82rem",
                color: "var(--muted)",
                marginTop: 12,
                fontStyle: "italic",
              }}
            >
              {ar
                ? "ملاحظة: نظام الدفع قيد التطوير. لم يتم ربط أي بوابة دفع بعد."
                : "Note: Payment system is under development. No payment gateway has been integrated yet."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
