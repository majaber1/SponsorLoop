"use client";

import { useState, useEffect } from "react";

type Tab = "financial" | "campaigns" | "ai" | "reporting";

type DashboardData = {
  portfolios: Array<{ id: string; name: string; total_budget: number; currency: string; status: string }>;
  pipelineSummary: Record<string, number>;
  agreements: Array<{ id: string; title: string; total_value: number; currency: string; status: string; start_date: string; end_date: string }>;
  prospects: Array<{ id: string; entity_name: string; entity_type: string; country_code: string; crm_status: string; discovery_method: string }>;
};

export function SponsorDashboardClient({
  locale,
  userName,
}: {
  locale: string;
  userName: string;
}) {
  const [tab, setTab] = useState<Tab>("financial");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const ar = locale === "ar";

  useEffect(() => {
    async function load() {
      try {
        const [portfolioRes, pipelineRes, agreementsRes, prospectsRes] = await Promise.all([
          fetch("/api/portfolio").then(r => r.ok ? r.json() : { portfolios: [] }),
          fetch("/api/pipeline?view=summary").then(r => r.ok ? r.json() : { summary: {} }),
          fetch("/api/agreements").then(r => r.ok ? r.json() : { agreements: [] }),
          fetch("/api/prospects?limit=5").then(r => r.ok ? r.json() : { prospects: [] }),
        ]);
        setData({
          portfolios: portfolioRes.portfolios ?? [],
          pipelineSummary: pipelineRes.summary ?? {},
          agreements: agreementsRes.agreements ?? [],
          prospects: prospectsRes.prospects ?? [],
        });
      } catch {
        setData({ portfolios: [], pipelineSummary: {}, agreements: [], prospects: [] });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const tabs: { key: Tab; label: string; labelAr: string }[] = [
    { key: "financial", label: "Financial Overview", labelAr: "النظرة المالية" },
    { key: "campaigns", label: "Campaign Performance", labelAr: "أداء الحملات" },
    { key: "ai", label: "AI Recommendations", labelAr: "توصيات الذكاء الاصطناعي" },
    { key: "reporting", label: "Reports", labelAr: "التقارير" },
  ];

  return (
    <section className="page-section dashboard-page">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <span className="eyebrow">{ar ? "لوحة الراعي" : "Sponsor Dashboard"}</span>
            <h1>{ar ? `مرحبًا، ${userName}` : `Welcome, ${userName}`}</h1>
            <p>
              {ar
                ? "تابع استثماراتك وأداء حملاتك الإعلانية"
                : "Track your sponsorship investments and campaign performance"}
            </p>
          </div>
        </div>

        <div className="showcase-tabs" style={{ justifyContent: "flex-start", marginBottom: 24 }}>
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
          <div className="sponsor-empty-state">{ar ? "جارِ التحميل..." : "Loading..."}</div>
        ) : (
          <>
            {tab === "financial" && <FinancialOverview ar={ar} data={data!} />}
            {tab === "campaigns" && <CampaignPerformance ar={ar} data={data!} />}
            {tab === "ai" && <AIRecommendations ar={ar} data={data!} />}
            {tab === "reporting" && <Reporting ar={ar} />}
          </>
        )}
      </div>
    </section>
  );
}

function FinancialOverview({ ar, data }: { ar: boolean; data: DashboardData }) {
  const totalBudget = data.portfolios.reduce((s, p) => s + (p.total_budget || 0), 0);
  const totalAgreementValue = data.agreements.reduce((s, a) => s + (a.total_value || 0), 0);
  const remaining = totalBudget - totalAgreementValue;
  const hasData = data.portfolios.length > 0;

  return (
    <div className="sponsor-dashboard-section">
      <div className="kpi-grid">
        <KpiCard
          label={ar ? "إجمالي الاستثمار" : "Total Investment"}
          value={hasData ? `${totalAgreementValue.toLocaleString()} SAR` : "—"}
          sublabel={hasData ? (ar ? `${data.agreements.length} اتفاقيات` : `${data.agreements.length} agreements`) : (ar ? "لا توجد حملات بعد" : "No campaigns yet")}
        />
        <KpiCard
          label={ar ? "الميزانية المتبقية" : "Remaining Budget"}
          value={hasData ? `${remaining.toLocaleString()} SAR` : "—"}
          sublabel={hasData ? (ar ? `من ${totalBudget.toLocaleString()} ريال` : `of ${totalBudget.toLocaleString()} SAR`) : (ar ? "بناءً على الحملات النشطة" : "Based on active campaigns")}
        />
        <KpiCard
          label={ar ? "الإيرادات المرتبطة" : "Attributed Revenue"}
          value="—"
          sublabel={ar ? "يتطلب ربط التحويلات" : "Requires conversion tracking"}
        />
        <KpiCard
          label={ar ? "رسوم المنصة" : "Platform Fees"}
          value="—"
          sublabel={ar ? "العمولة وخدمات القيمة" : "Commission and value services"}
        />
      </div>

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "العائد على الاستثمار (ROAS)" : "Return on Ad Spend (ROAS)"}</strong>
        <p className="sponsor-empty-state">
          {ar
            ? "يتم حساب ROAS تلقائيًا عند توفر بيانات الإيرادات والإنفاق. لا توجد بيانات كافية بعد."
            : "ROAS is computed automatically when revenue and spend data are available. Insufficient data at this time."}
        </p>
      </div>

      {data.portfolios.length > 0 && (
        <div className="panel" style={{ marginTop: 20, padding: 20 }}>
          <strong>{ar ? "المحافظ الاستثمارية" : "Portfolios"}</strong>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            {data.portfolios.map(p => (
              <div key={p.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 12px", borderRadius: 10, background: "var(--bg)" }}>
                <span style={{ fontWeight: 600, fontSize: ".92rem" }}>{p.name}</span>
                <span style={{ fontWeight: 700, color: "var(--green)" }}>{(p.total_budget || 0).toLocaleString()} {p.currency || "SAR"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CampaignPerformance({ ar, data }: { ar: boolean; data: DashboardData }) {
  const summary = data.pipelineSummary;
  const active = (summary.campaign_active || 0) + (summary.negotiating || 0) + (summary.agreement_signed || 0);
  const completed = summary.campaign_completed || 0;

  return (
    <div className="sponsor-dashboard-section">
      <div className="kpi-grid">
        <KpiCard label={ar ? "حملات نشطة" : "Active Campaigns"} value={String(active)} sublabel={ar ? "جارية الآن" : "Currently running"} />
        <KpiCard label={ar ? "حملات مكتملة" : "Completed Campaigns"} value={String(completed)} sublabel={ar ? "مع تقارير الأداء" : "With performance reports"} />
        <KpiCard label={ar ? "إجمالي الانطباعات" : "Total Impressions"} value="—" sublabel={ar ? "عبر جميع الحملات" : "Across all campaigns"} />
        <KpiCard label={ar ? "معدل التفاعل" : "Engagement Rate"} value="—" sublabel={ar ? "متوسط الحملات" : "Campaign average"} />
      </div>

      {data.agreements.length > 0 ? (
        <div className="panel" style={{ marginTop: 20, padding: 20 }}>
          <strong>{ar ? "الاتفاقيات النشطة" : "Active Agreements"}</strong>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            {data.agreements.map(a => (
              <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <strong style={{ fontSize: ".92rem" }}>{a.title}</strong>
                  <small style={{ color: "var(--muted)", fontSize: ".82rem" }}>{a.start_date?.slice(0, 10) ?? ""} — {a.end_date?.slice(0, 10) ?? ""}</small>
                </div>
                <div style={{ textAlign: "end" }}>
                  <strong style={{ color: "var(--green)" }}>{(a.total_value || 0).toLocaleString()} {a.currency || "SAR"}</strong>
                  <span className="stage-pill" style={{ display: "block", marginTop: 4 }}>{a.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel" style={{ marginTop: 20, padding: 20 }}>
          <strong>{ar ? "أداء الحملات بالتفصيل" : "Campaign-Level Performance"}</strong>
          <p className="sponsor-empty-state">
            {ar
              ? "أنشئ حملتك الأولى لتتبع الأداء هنا. يتضمن: الانطباعات، الوصول، التفاعل، النقرات، التحويلات."
              : "Create your first campaign to track performance here. Includes: impressions, reach, engagement, clicks, conversions."}
          </p>
        </div>
      )}
    </div>
  );
}

function AIRecommendations({ ar, data }: { ar: boolean; data: DashboardData }) {
  const prospects = data.prospects;

  return (
    <div className="sponsor-dashboard-section">
      <div className="panel" style={{ padding: 20 }}>
        <strong>{ar ? "توصيات المطابقة الذكية" : "Smart Match Recommendations"}</strong>
        <p style={{ color: "var(--muted)", marginTop: 8 }}>
          {ar
            ? "يحلل محرك المطابقة أهدافك وميزانيتك وجمهورك المستهدف لاقتراح أفضل الفرص الإعلانية."
            : "The matching engine analyzes your objectives, budget, and target audience to suggest the best sponsorship opportunities."}
        </p>
        <div className="ai-rec-placeholder" style={{ marginTop: 16, padding: 24, background: "var(--green-3)", borderRadius: 14, textAlign: "center" }}>
          <p style={{ fontWeight: 600, color: "var(--green)" }}>
            {prospects.length > 0
              ? (ar ? `تم اكتشاف ${prospects.length} فرص جديدة بواسطة Bot A` : `Bot A discovered ${prospects.length} new prospects`)
              : (ar ? "أنشئ حملة لتلقي توصيات مخصصة" : "Create a campaign to receive personalized recommendations")}
          </p>
          {prospects.length === 0 && (
            <p style={{ fontSize: ".88rem", color: "var(--muted)" }}>
              {ar
                ? "يقوم Bot A باستكشاف فرص جديدة بشكل مستمر، ويقترح Bot B صفقات مناسبة لميزانيتك."
                : "Bot A continuously discovers new opportunities, and Bot B proposes deals that fit your budget."}
            </p>
          )}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "فرص مقترحة من الذكاء الاصطناعي" : "AI-Suggested Opportunities"}</strong>
        {prospects.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            {prospects.map(p => (
              <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", borderRadius: 12, border: "1px solid var(--line)" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <strong style={{ fontSize: ".92rem" }}>{p.entity_name}</strong>
                  <small style={{ color: "var(--muted)", fontSize: ".82rem" }}>{p.entity_type} · {p.country_code || "SA"}</small>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="stage-pill" style={{ background: "var(--green-3)", color: "var(--green)" }}>{p.crm_status}</span>
                  <small style={{ color: "var(--muted)", fontSize: ".78rem" }}>{p.discovery_method}</small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="sponsor-empty-state">
            {ar
              ? "لم يتم العثور على فرص مقترحة بعد. ابدأ بتحديد أهداف حملتك."
              : "No suggested opportunities yet. Start by defining your campaign objectives."}
          </p>
        )}
      </div>
    </div>
  );
}

function Reporting({ ar }: { ar: boolean }) {
  return (
    <div className="sponsor-dashboard-section">
      <div className="panel" style={{ padding: 20 }}>
        <strong>{ar ? "التقارير المتاحة" : "Available Reports"}</strong>
        <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
          <ReportRow
            title={ar ? "تقرير الأداء الشهري" : "Monthly Performance Report"}
            desc={ar ? "ملخص شامل للإنفاق والأداء والعائد" : "Comprehensive summary of spend, performance, and ROI"}
            status="pending"
          />
          <ReportRow
            title={ar ? "تقرير مقارنة الحملات" : "Campaign Comparison Report"}
            desc={ar ? "مقارنة أداء الحملات المختلفة" : "Compare performance across different campaigns"}
            status="pending"
          />
          <ReportRow
            title={ar ? "تقرير تحليل الجمهور" : "Audience Analysis Report"}
            desc={ar ? "تفصيل ديموغرافي وسلوكي للجمهور المستهدف" : "Demographic and behavioral breakdown of target audience"}
            status="pending"
          />
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sublabel }: { label: string; value: string; sublabel: string }) {
  return (
    <div className="kpi-card">
      <small>{label}</small>
      <strong>{value}</strong>
      <b>{sublabel}</b>
    </div>
  );
}

function ReportRow({ title, desc, status }: { title: string; desc: string; status: string }) {
  return (
    <div style={{ padding: 14, borderRadius: 12, border: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <div>
        <strong style={{ fontSize: ".92rem" }}>{title}</strong>
        <p style={{ fontSize: ".82rem", color: "var(--muted)", margin: "2px 0 0" }}>{desc}</p>
      </div>
      <span style={{ fontSize: ".75rem", padding: "3px 10px", borderRadius: 10, background: status === "ready" ? "var(--green-3)" : "var(--panel)", color: status === "ready" ? "var(--green)" : "var(--muted)", fontWeight: 600 }}>
        {status === "ready" ? "Ready" : "Awaiting data"}
      </span>
    </div>
  );
}
