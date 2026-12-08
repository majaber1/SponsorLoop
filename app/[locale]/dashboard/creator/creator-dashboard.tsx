"use client";

import { useState, useEffect } from "react";

type Tab = "profile" | "packages" | "proposals" | "earnings";

type CreatorData = {
  pipelineSummary: Record<string, number>;
  agreements: Array<{ id: string; title: string; total_value: number; currency: string; status: string; start_date: string; end_date: string }>;
};

export function CreatorDashboardClient({
  locale,
  userName,
}: {
  locale: string;
  userName: string;
}) {
  const [tab, setTab] = useState<Tab>("profile");
  const [data, setData] = useState<CreatorData | null>(null);
  const [loading, setLoading] = useState(true);
  const ar = locale === "ar";

  useEffect(() => {
    async function load() {
      try {
        const [pipelineRes, agreementsRes] = await Promise.all([
          fetch("/api/pipeline?view=summary").then(r => r.ok ? r.json() : { summary: {} }),
          fetch("/api/agreements").then(r => r.ok ? r.json() : { agreements: [] }),
        ]);
        setData({
          pipelineSummary: pipelineRes.summary ?? {},
          agreements: agreementsRes.agreements ?? [],
        });
      } catch {
        setData({ pipelineSummary: {}, agreements: [] });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const tabs: { key: Tab; label: string; labelAr: string }[] = [
    { key: "profile", label: "Profile & Media Kit", labelAr: "الملف الشخصي وعدة الإعلام" },
    { key: "packages", label: "Sponsorship Packages", labelAr: "حزم الرعاية" },
    { key: "proposals", label: "Proposals", labelAr: "العروض" },
    { key: "earnings", label: "Earnings", labelAr: "الأرباح" },
  ];

  return (
    <section className="page-section dashboard-page">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <span className="eyebrow">{ar ? "لوحة صاحب الفرصة" : "Creator Dashboard"}</span>
            <h1>{ar ? `مرحبًا، ${userName}` : `Welcome, ${userName}`}</h1>
            <p>
              {ar
                ? "أدر ملفك الشخصي، حزم الرعاية، والعروض الواردة"
                : "Manage your profile, sponsorship packages, and incoming proposals"}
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
            {tab === "profile" && <ProfileSection ar={ar} userName={userName} />}
            {tab === "packages" && <PackagesSection ar={ar} />}
            {tab === "proposals" && <ProposalsSection ar={ar} data={data!} />}
            {tab === "earnings" && <EarningsSection ar={ar} data={data!} />}
          </>
        )}
      </div>
    </section>
  );
}

function ProfileSection({ ar, userName }: { ar: boolean; userName: string }) {
  return (
    <div className="sponsor-dashboard-section">
      <div className="panel" style={{ padding: 20 }}>
        <strong>{ar ? "الملف الشخصي" : "Public Profile"}</strong>
        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 16, marginTop: 16, alignItems: "start" }}>
          <div style={{ width: 72, height: 72, borderRadius: "50%", background: "var(--green-3)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.6rem", fontWeight: 700, color: "var(--green)" }}>
            {userName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 style={{ margin: "0 0 4px" }}>{userName}</h3>
            <p style={{ fontSize: ".88rem", color: "var(--muted)", margin: 0 }}>
              {ar ? "أكمل ملفك الشخصي لجذب المزيد من الرعاة" : "Complete your profile to attract more sponsors"}
            </p>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "عُدة الإعلام (Media Kit)" : "Media Kit"}</strong>
        <p style={{ color: "var(--muted)", marginTop: 8, fontSize: ".92rem" }}>
          {ar
            ? "عُدة الإعلام هي ملخص احترافي يعرض إحصاءات جمهورك وأعمالك السابقة للرعاة المحتملين."
            : "Your media kit is a professional summary showcasing your audience stats and past work to potential sponsors."}
        </p>
        <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
          <MediaKitField label={ar ? "نوع المحتوى" : "Content Type"} value={ar ? "لم يحدد بعد" : "Not set"} />
          <MediaKitField label={ar ? "المنصات" : "Platforms"} value={ar ? "لم تضف بعد" : "None added"} />
          <MediaKitField label={ar ? "حجم الجمهور" : "Audience Size"} value={ar ? "لم يحدد بعد" : "Not set"} />
          <MediaKitField label={ar ? "التركيبة السكانية" : "Demographics"} value={ar ? "لم تضف بعد" : "Not configured"} />
          <MediaKitField label={ar ? "أعمال سابقة" : "Past Collaborations"} value={ar ? "لم تضف بعد" : "None listed"} />
        </div>
      </div>
    </div>
  );
}

function PackagesSection({ ar }: { ar: boolean }) {
  return (
    <div className="sponsor-dashboard-section">
      <div className="panel" style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <strong>{ar ? "حزم الرعاية الخاصة بك" : "Your Sponsorship Packages"}</strong>
          <button className="button button-primary" type="button" style={{ fontSize: ".85rem", padding: "8px 16px" }}>
            {ar ? "إنشاء حزمة" : "Create Package"}
          </button>
        </div>
        <p className="sponsor-empty-state">
          {ar
            ? "لم تنشئ أي حزم رعاية بعد. أنشئ حزمتك الأولى لبدء استقبال العروض من الرعاة."
            : "You haven't created any sponsorship packages yet. Create your first package to start receiving proposals from sponsors."}
        </p>
        <div style={{ marginTop: 16, padding: 20, background: "var(--green-3)", borderRadius: 14 }}>
          <p style={{ fontWeight: 600, color: "var(--green)", margin: "0 0 8px" }}>
            {ar ? "نصائح لإنشاء حزم جذابة" : "Tips for creating attractive packages"}
          </p>
          <ul style={{ fontSize: ".88rem", color: "var(--ink-2)", paddingInlineStart: "1.4rem", margin: 0 }}>
            <li>{ar ? "حدد تسليمات واضحة وقابلة للقياس" : "Define clear, measurable deliverables"}</li>
            <li>{ar ? "أضف تقديرات الوصول المتوقعة" : "Include expected reach estimates"}</li>
            <li>{ar ? "قدم مستويات متعددة (أساسي، متقدم، حصري)" : "Offer multiple tiers (basic, premium, exclusive)"}</li>
            <li>{ar ? "حدد مدة الحملة وشروط الحصرية" : "Specify campaign duration and exclusivity terms"}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function ProposalsSection({ ar, data }: { ar: boolean; data: CreatorData }) {
  const summary = data.pipelineSummary;
  const incoming = (summary.proposal_prepared || 0) + (summary.contacted || 0);
  const accepted = (summary.negotiating || 0) + (summary.agreement_signed || 0) + (summary.campaign_active || 0);
  const completed = summary.campaign_completed || 0;

  return (
    <div className="sponsor-dashboard-section">
      <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div className="kpi-card">
          <small>{ar ? "عروض واردة" : "Incoming Proposals"}</small>
          <strong>{incoming}</strong>
          <b>{ar ? "بانتظار المراجعة" : "Awaiting review"}</b>
        </div>
        <div className="kpi-card">
          <small>{ar ? "عروض مقبولة" : "Accepted Proposals"}</small>
          <strong>{accepted}</strong>
          <b>{ar ? "قيد التنفيذ" : "In progress"}</b>
        </div>
        <div className="kpi-card">
          <small>{ar ? "حملات مكتملة" : "Completed Campaigns"}</small>
          <strong>{completed}</strong>
          <b>{ar ? "مع تقارير الأداء" : "With performance reports"}</b>
        </div>
      </div>

      {data.agreements.length > 0 ? (
        <div className="panel" style={{ marginTop: 20, padding: 20 }}>
          <strong>{ar ? "العروض الأخيرة" : "Recent Proposals"}</strong>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            {data.agreements.map(a => (
              <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--line)" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <strong style={{ fontSize: ".92rem" }}>{a.title}</strong>
                  <small style={{ color: "var(--muted)", fontSize: ".82rem" }}>{a.start_date?.slice(0, 10)} — {a.end_date?.slice(0, 10)}</small>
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
          <strong>{ar ? "العروض الأخيرة" : "Recent Proposals"}</strong>
          <p className="sponsor-empty-state">
            {ar
              ? "لا توجد عروض واردة بعد. ستظهر هنا عند وصول عروض من الرعاة."
              : "No incoming proposals yet. They will appear here when sponsors send proposals."}
          </p>
        </div>
      )}
    </div>
  );
}

function EarningsSection({ ar, data }: { ar: boolean; data: CreatorData }) {
  const totalEarnings = data.agreements
    .filter(a => a.status === "completed" || a.status === "active")
    .reduce((s, a) => s + (a.total_value || 0), 0);
  const hasEarnings = totalEarnings > 0;

  return (
    <div className="sponsor-dashboard-section">
      <div className="kpi-grid">
        <div className="kpi-card">
          <small>{ar ? "إجمالي الأرباح" : "Total Earnings"}</small>
          <strong>{hasEarnings ? `${totalEarnings.toLocaleString()} SAR` : "—"}</strong>
          <b>{ar ? "منذ البداية" : "All time"}</b>
        </div>
        <div className="kpi-card">
          <small>{ar ? "أرباح هذا الشهر" : "This Month"}</small>
          <strong>—</strong>
          <b>{ar ? "الفترة الحالية" : "Current period"}</b>
        </div>
        <div className="kpi-card">
          <small>{ar ? "معلقة" : "Pending"}</small>
          <strong>—</strong>
          <b>{ar ? "بانتظار التسوية" : "Awaiting settlement"}</b>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20, padding: 20 }}>
        <strong>{ar ? "سجل المدفوعات" : "Payment History"}</strong>
        <p className="sponsor-empty-state">
          {ar
            ? "لا توجد مدفوعات مسجلة بعد. ستظهر هنا عند اكتمال الصفقات."
            : "No payment records yet. They will appear here as deals complete."}
        </p>
        <p style={{ fontSize: ".82rem", color: "var(--muted)", marginTop: 8, fontStyle: "italic" }}>
          {ar
            ? "ملاحظة: نظام الدفع قيد التطوير. لم يتم ربط أي بوابة دفع بعد."
            : "Note: Payment system is under development. No payment gateway has been integrated yet."}
        </p>
      </div>
    </div>
  );
}

function MediaKitField({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", borderRadius: 10, background: "var(--bg)" }}>
      <span style={{ fontSize: ".88rem", fontWeight: 600, color: "var(--ink-2)" }}>{label}</span>
      <span style={{ fontSize: ".88rem", color: "var(--muted)" }}>{value}</span>
    </div>
  );
}
