"use client";

import { useState } from "react";

type Tab = "financial" | "campaigns" | "ai" | "reporting";

export function SponsorDashboardClient({
  locale,
  userName,
}: {
  locale: string;
  userName: string;
}) {
  const [tab, setTab] = useState<Tab>("financial");
  const ar = locale === "ar";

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

        {tab === "financial" && <FinancialOverview ar={ar} />}
        {tab === "campaigns" && <CampaignPerformance ar={ar} />}
        {tab === "ai" && <AIRecommendations ar={ar} />}
        {tab === "reporting" && <Reporting ar={ar} />}
      </div>
    </section>
  );
}

function FinancialOverview({ ar }: { ar: boolean }) {
  return (
    <div className="sponsor-dashboard-section">
      <div className="kpi-grid">
        <KpiCard
          label={ar ? "إجمالي الاستثمار" : "Total Investment"}
          value="—"
          sublabel={ar ? "لا توجد حملات بعد" : "No campaigns yet"}
        />
        <KpiCard
          label={ar ? "الميزانية المتبقية" : "Remaining Budget"}
          value="—"
          sublabel={ar ? "بناءً على الحملات النشطة" : "Based on active campaigns"}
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

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "تكلفة الاكتساب (CPA) وتكلفة العميل المحتمل (CPL)" : "Cost Per Acquisition (CPA) & Cost Per Lead (CPL)"}</strong>
        <p className="sponsor-empty-state">
          {ar
            ? "يتم حساب CPA/CPL عند ربط بيانات التحويل من الحملات النشطة."
            : "CPA/CPL are computed when conversion data is linked from active campaigns."}
        </p>
      </div>
    </div>
  );
}

function CampaignPerformance({ ar }: { ar: boolean }) {
  return (
    <div className="sponsor-dashboard-section">
      <div className="kpi-grid">
        <KpiCard label={ar ? "حملات نشطة" : "Active Campaigns"} value="0" sublabel={ar ? "جارية الآن" : "Currently running"} />
        <KpiCard label={ar ? "حملات مكتملة" : "Completed Campaigns"} value="0" sublabel={ar ? "مع تقارير الأداء" : "With performance reports"} />
        <KpiCard label={ar ? "إجمالي الانطباعات" : "Total Impressions"} value="—" sublabel={ar ? "عبر جميع الحملات" : "Across all campaigns"} />
        <KpiCard label={ar ? "معدل التفاعل" : "Engagement Rate"} value="—" sublabel={ar ? "متوسط الحملات" : "Campaign average"} />
      </div>

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "أداء الحملات بالتفصيل" : "Campaign-Level Performance"}</strong>
        <p className="sponsor-empty-state">
          {ar
            ? "أنشئ حملتك الأولى لتتبع الأداء هنا. يتضمن: الانطباعات، الوصول، التفاعل، النقرات، التحويلات."
            : "Create your first campaign to track performance here. Includes: impressions, reach, engagement, clicks, conversions."}
        </p>
      </div>
    </div>
  );
}

function AIRecommendations({ ar }: { ar: boolean }) {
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
            {ar
              ? "أنشئ حملة لتلقي توصيات مخصصة"
              : "Create a campaign to receive personalized recommendations"}
          </p>
          <p style={{ fontSize: ".88rem", color: "var(--muted)" }}>
            {ar
              ? "يقوم Bot A باستكشاف فرص جديدة بشكل مستمر، ويقترح Bot B صفقات مناسبة لميزانيتك."
              : "Bot A continuously discovers new opportunities, and Bot B proposes deals that fit your budget."}
          </p>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "فرص مقترحة من الذكاء الاصطناعي" : "AI-Suggested Opportunities"}</strong>
        <p className="sponsor-empty-state">
          {ar
            ? "لم يتم العثور على فرص مقترحة بعد. ابدأ بتحديد أهداف حملتك."
            : "No suggested opportunities yet. Start by defining your campaign objectives."}
        </p>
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
      <span style={{ fontSize: ".75rem", padding: "3px 10px", borderRadius: 10, background: status === "ready" ? "var(--green-3)" : "#f5f5f5", color: status === "ready" ? "var(--green)" : "var(--muted)", fontWeight: 600 }}>
        {status === "ready" ? "Ready" : "Awaiting data"}
      </span>
    </div>
  );
}
