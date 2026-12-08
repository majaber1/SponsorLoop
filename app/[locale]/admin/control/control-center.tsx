"use client";
import { useState, useEffect, useCallback } from "react";

type Tab = "overview" | "agents" | "prospects" | "pipeline" | "targets" | "config";

const TAB_LABELS: Record<string, Record<Tab, string>> = {
  en: { overview: "Overview", agents: "AI Workforce", prospects: "Prospect CRM", pipeline: "Pipeline", targets: "Targets", config: "Configuration" },
  ar: { overview: "نظرة عامة", agents: "القوى العاملة الذكية", prospects: "إدارة العملاء المحتملين", pipeline: "خط الأنابيب", targets: "الأهداف", config: "الإعدادات" },
};

export function ControlCenter({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [tab, setTab] = useState<Tab>("overview");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [orchRes, pipeRes, prospectsRes] = await Promise.all([
        fetch("/api/orchestrator").then(r => r.json()).catch(() => null),
        fetch("/api/pipeline?summary=true").then(r => r.json()).catch(() => null),
        fetch("/api/prospects").then(r => r.json()).catch(() => null),
      ]);
      setData({ orchestrator: orchRes, pipeline: pipeRes, prospects: prospectsRes });
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const emergencyStop = async (stop: boolean) => {
    await fetch("/api/orchestrator", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: stop ? "emergency_stop" : "resume", reason: "Admin action" }),
    });
    fetchData();
  };

  const orch = data?.orchestrator as Record<string, unknown> | null;
  const pipeData = data?.pipeline as Record<string, unknown> | null;
  const prospectData = data?.prospects as Record<string, unknown> | null;
  const isStopped = Boolean(orch?.emergencyStopped);

  return (
    <div>
      <div className="dashboard-header">
        <div>
          <div className="eyebrow">{ar ? "مركز التحكم" : "BUSINESS CONTROL CENTER"}</div>
          <h1>{ar ? "لوحة إدارة SponsorLoop" : "SponsorLoop Management"}</h1>
          <p>{ar ? "إدارة القوى العاملة الذكية والعمليات التجارية" : "AI workforce, commercial operations & business intelligence"}</p>
        </div>
        <div className="dashboard-actions">
          <button
            className={`button ${isStopped ? "button-primary" : "button-secondary"}`}
            style={isStopped ? {} : { borderColor: "var(--danger)", color: "var(--danger)" }}
            onClick={() => emergencyStop(!isStopped)}
          >
            {isStopped ? (ar ? "استئناف العمليات" : "Resume Operations") : (ar ? "إيقاف طارئ" : "Emergency Stop")}
          </button>
          <button className="button button-secondary" onClick={fetchData}>{ar ? "تحديث" : "Refresh"}</button>
        </div>
      </div>

      {isStopped && (
        <div style={{ background: "#3A2020", border: "1px solid #4A2525", borderRadius: 14, padding: "14px 18px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>⚠</span>
          <div>
            <strong style={{ color: "var(--danger)", fontSize: 13 }}>{ar ? "الإيقاف الطارئ مفعّل" : "Emergency Stop Active"}</strong>
            <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--muted)" }}>{ar ? "جميع وكلاء الذكاء الاصطناعي متوقفون" : "All AI agents are paused. No automated operations are running."}</p>
          </div>
        </div>
      )}

      <div className="category-tabs" style={{ marginBottom: 24 }}>
        {(Object.keys(TAB_LABELS.en) as Tab[]).map(t => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {TAB_LABELS[ar ? "ar" : "en"][t]}
          </button>
        ))}
      </div>

      {loading ? <div className="empty-state"><p>{ar ? "جارٍ التحميل..." : "Loading..."}</p></div> : (
        <>
          {tab === "overview" && <OverviewTab ar={ar} orch={orch} pipeData={pipeData} prospectData={prospectData} />}
          {tab === "agents" && <AgentsTab ar={ar} orch={orch} />}
          {tab === "prospects" && <ProspectsTab ar={ar} prospectData={prospectData} />}
          {tab === "pipeline" && <PipelineTab ar={ar} pipeData={pipeData} />}
          {tab === "targets" && <TargetsTab ar={ar} orch={orch} />}
          {tab === "config" && <ConfigTab ar={ar} />}
        </>
      )}
    </div>
  );
}

function KPI({ label, value, sublabel }: { label: string; value: string | number; sublabel?: string }) {
  return (
    <div className="kpi-card">
      <small>{label}</small>
      <strong>{value}</strong>
      {sublabel && <b>{sublabel}</b>}
    </div>
  );
}

function OverviewTab({ ar, orch, pipeData, prospectData }: { ar: boolean; orch: unknown; pipeData: unknown; prospectData: unknown }) {
  const agents = (orch as Record<string, unknown>)?.agentStatus as Record<string, unknown> | undefined;
  const summary = (prospectData as Record<string, unknown>)?.summary as Record<string, number> | undefined;
  const pipeSummary = (pipeData as Record<string, unknown>)?.summary as Record<string, number> | undefined;

  const totalProspects = summary ? Object.values(summary).reduce((a, b) => a + (typeof b === "number" ? b : 0), 0) : 0;
  const totalPipeline = pipeSummary ? Object.values(pipeSummary).reduce((a, b) => a + (typeof b === "number" ? b : 0), 0) : 0;
  const jobsPending = typeof agents === "object" && agents ? Object.values(agents).reduce((acc: number, v) => {
    const val = v as Record<string, number> | undefined;
    return acc + (val?.pending ?? 0);
  }, 0) : 0;

  return (
    <>
      <div className="kpi-grid">
        <KPI label={ar ? "العملاء المحتملون" : "Total Prospects"} value={totalProspects} />
        <KPI label={ar ? "خط الأنابيب" : "Pipeline Entries"} value={totalPipeline} />
        <KPI label={ar ? "المهام المعلقة" : "Pending Jobs"} value={jobsPending} />
        <KPI label={ar ? "حالة النظام" : "System Status"} value={ar ? "يعمل" : "Operational"} sublabel={ar ? "جميع الأنظمة تعمل" : "All systems running"} />
      </div>

      <div className="dashboard-grid">
        <div className="panel table-panel">
          <div className="panel-head">
            <div>
              <strong>{ar ? "أداء الوكلاء" : "Agent Performance"}</strong>
              <small>{ar ? "ملخص القوى العاملة الذكية" : "AI workforce summary"}</small>
            </div>
          </div>
          <div className="deal-list">
            {["scout_a", "dealmaker_b", "assurance_c"].map(agent => {
              const labels: Record<string, Record<string, string>> = {
                scout_a: { en: "Bot A — Business Development", ar: "بوت أ — تطوير الأعمال" },
                dealmaker_b: { en: "Bot B — Acquisition & Sales", ar: "بوت ب — الاستحواذ والمبيعات" },
                assurance_c: { en: "Bot C — Campaign Assurance", ar: "بوت ج — ضمان الحملات" },
              };
              return (
                <div key={agent} className="deal-row">
                  <div>
                    <strong>{labels[agent]?.[ar ? "ar" : "en"] ?? agent}</strong>
                    <small>{ar ? "نشط" : "Active"}</small>
                  </div>
                  <span className="stage-pill stage-delivery">{ar ? "يعمل" : "Running"}</span>
                  <b style={{ fontSize: 10 }}>0 {ar ? "مهام اليوم" : "tasks today"}</b>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel action-panel">
          <div className="panel-head">
            <div>
              <strong>{ar ? "إجراءات سريعة" : "Quick Actions"}</strong>
              <small>{ar ? "إدارة العمليات" : "Manage operations"}</small>
            </div>
          </div>
          <div className="action-list">
            <a href="#" onClick={e => e.preventDefault()}>
              <div>
                <strong>{ar ? "تشغيل دورة اكتشاف" : "Run Discovery Cycle"}</strong>
                <small>{ar ? "بوت أ — اكتشاف فوري" : "Bot A — immediate discovery"}</small>
              </div>
            </a>
            <a href="#" onClick={e => e.preventDefault()}>
              <div>
                <strong>{ar ? "معالجة خط المبيعات" : "Process Sales Pipeline"}</strong>
                <small>{ar ? "بوت ب — معالجة فورية" : "Bot B — immediate processing"}</small>
              </div>
            </a>
            <a href="#" onClick={e => e.preventDefault()}>
              <div>
                <strong>{ar ? "تدقيق الحملات" : "Audit Campaigns"}</strong>
                <small>{ar ? "بوت ج — تدقيق فوري" : "Bot C — immediate audit"}</small>
              </div>
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

function AgentsTab({ ar, orch }: { ar: boolean; orch: unknown }) {
  const agents = (orch as Record<string, unknown>)?.agentStatus as Record<string, unknown> | undefined;

  return (
    <div>
      <h2 style={{ fontSize: 22, marginBottom: 16 }}>{ar ? "القوى العاملة الذكية" : "AI Workforce Status"}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 15 }}>
        {[
          { key: "scout_a", name: ar ? "بوت أ — الاكتشاف" : "Bot A — Discovery", desc: ar ? "اكتشاف الرعاة والمبدعين" : "Discovers sponsors, creators, events" },
          { key: "dealmaker_b", name: ar ? "بوت ب — المبيعات" : "Bot B — Sales", desc: ar ? "استحواذ العملاء والتفاوض" : "Customer acquisition & negotiation" },
          { key: "assurance_c", name: ar ? "بوت ج — الضمان" : "Bot C — Assurance", desc: ar ? "تحقق من التسليم والأدلة" : "Delivery verification & evidence" },
        ].map(agent => (
          <div key={agent.key} className="panel" style={{ padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <strong style={{ fontSize: 14 }}>{agent.name}</strong>
              <span className="stage-pill stage-delivery">{ar ? "نشط" : "Active"}</span>
            </div>
            <p style={{ fontSize: 11, color: "var(--muted)", margin: "0 0 16px" }}>{agent.desc}</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div style={{ background: "var(--green-3)", borderRadius: 10, padding: "10px 12px" }}>
                <small style={{ fontSize: 8, color: "var(--muted)" }}>{ar ? "مكتمل" : "Completed"}</small>
                <strong style={{ display: "block", fontSize: 18, color: "var(--green)" }}>0</strong>
              </div>
              <div style={{ background: "var(--panel)", borderRadius: 10, padding: "10px 12px" }}>
                <small style={{ fontSize: 8, color: "var(--muted)" }}>{ar ? "معلق" : "Pending"}</small>
                <strong style={{ display: "block", fontSize: 18 }}>0</strong>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProspectsTab({ ar, prospectData }: { ar: boolean; prospectData: unknown }) {
  const summary = (prospectData as Record<string, unknown>)?.summary as Record<string, number> | undefined;
  const prospects = ((prospectData as Record<string, unknown>)?.prospects ?? []) as Array<Record<string, unknown>>;
  const statusLabels: Record<string, Record<string, string>> = {
    discovered: { en: "Discovered", ar: "مكتشف" },
    qualified: { en: "Qualified", ar: "مؤهل" },
    contact_eligible: { en: "Contact Eligible", ar: "مؤهل للتواصل" },
    invited: { en: "Invited", ar: "مدعو" },
    interested: { en: "Interested", ar: "مهتم" },
    registered: { en: "Registered", ar: "مسجل" },
  };

  return (
    <div>
      <h2 style={{ fontSize: 22, marginBottom: 16 }}>{ar ? "إدارة العملاء المحتملين" : "Private Prospect CRM"}</h2>
      {summary && (
        <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(6, 1fr)", marginBottom: 20 }}>
          {Object.entries(statusLabels).map(([key, labels]) => (
            <KPI key={key} label={labels[ar ? "ar" : "en"]} value={summary[key] ?? 0} />
          ))}
        </div>
      )}
      <div className="panel table-panel">
        <div className="panel-head">
          <div>
            <strong>{ar ? "العملاء المحتملون الأخيرون" : "Recent Prospects"}</strong>
            <small>{ar ? "آخر الاكتشافات" : "Latest discoveries"}</small>
          </div>
        </div>
        <div className="deal-list">
          {prospects.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 12 }}>
              {ar ? "لا يوجد عملاء محتملون بعد. سيبدأ بوت أ بالاكتشاف عند التشغيل." : "No prospects yet. Bot A will begin discovery when activated with API credentials."}
            </div>
          )}
          {prospects.slice(0, 20).map((p, i) => (
            <div key={i} className="deal-row">
              <div>
                <strong>{String(p.entity_name ?? p.entityName ?? "—")}</strong>
                <small>{String(p.entity_type ?? p.entityType ?? "—")} • {String(p.industry ?? "—")}</small>
              </div>
              <span className="stage-pill">{String(p.crm_status ?? p.crmStatus ?? "discovered")}</span>
              <b style={{ fontSize: 10 }}>{String(p.opportunity_score ?? p.opportunityScore ?? "—")}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PipelineTab({ ar, pipeData }: { ar: boolean; pipeData: unknown }) {
  const summary = (pipeData as Record<string, unknown>)?.summary as Record<string, number> | undefined;
  const stages = [
    "discovered", "qualified", "matched", "proposal_prepared",
    "contacted", "interested", "negotiating", "approval_pending",
    "agreement_signed", "campaign_active", "campaign_completed", "renewal",
  ];
  const stageLabelsEn: Record<string, string> = {
    discovered: "Discovered", qualified: "Qualified", matched: "Matched",
    proposal_prepared: "Proposal", contacted: "Contacted", interested: "Interested",
    negotiating: "Negotiating", approval_pending: "Approval", agreement_signed: "Signed",
    campaign_active: "Active", campaign_completed: "Completed", renewal: "Renewal",
  };

  return (
    <div>
      <h2 style={{ fontSize: 22, marginBottom: 16 }}>{ar ? "خط الأنابيب التجاري" : "Commercial Pipeline"}</h2>
      <div className="panel" style={{ padding: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${stages.length}, 1fr)`, gap: 8 }}>
          {stages.map(stage => {
            const count = summary?.[stage] ?? 0;
            return (
              <div key={stage} style={{ textAlign: "center" }}>
                <div style={{ background: "var(--green-3)", borderRadius: 12, padding: "16px 8px", marginBottom: 6 }}>
                  <strong style={{ fontSize: 20, color: "var(--green)" }}>{count}</strong>
                </div>
                <small style={{ fontSize: 7.5, color: "var(--muted)", fontWeight: 700 }}>{stageLabelsEn[stage]}</small>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TargetsTab({ ar, orch }: { ar: boolean; orch: unknown }) {
  const targets = (orch as Record<string, unknown>)?.targets as Record<string, unknown> | undefined;

  const defaultTargets = [
    { agent: "Bot A", label: ar ? "بوت أ — الاكتشاف" : "Bot A — Discovery", targets: [
      { name: ar ? "اكتشاف رعاة محتملين" : "Discover potential sponsors", weekly: 100 },
      { name: ar ? "اكتشاف مالكي فرص" : "Discover opportunity owners", weekly: 100 },
      { name: ar ? "تأهيل عملاء محتملين" : "Qualify relevant leads", weekly: 30 },
      { name: ar ? "توليد تطابقات" : "Generate commercial matches", weekly: 20 },
    ]},
    { agent: "Bot B", label: ar ? "بوت ب — المبيعات" : "Bot B — Sales", targets: [
      { name: ar ? "إعداد عروض مؤهلة" : "Prepare qualified proposals", weekly: 20 },
      { name: ar ? "بدء محادثات تجارية" : "Initiate commercial conversations", weekly: 15 },
      { name: ar ? "تطوير مفاوضات" : "Develop negotiations", weekly: 5 },
      { name: ar ? "إغلاق صفقات" : "Close deals", weekly: 2 },
    ]},
    { agent: "Bot C", label: ar ? "بوت ج — الضمان" : "Bot C — Assurance", targets: [
      { name: ar ? "تسليمات بانتظار التحقق" : "Deliverables awaiting verification", weekly: 0 },
      { name: ar ? "تسليمات تم التحقق منها" : "Deliverables verified", weekly: 0 },
      { name: ar ? "معدل الامتثال" : "Compliance rate", weekly: 95 },
    ]},
  ];

  return (
    <div>
      <h2 style={{ fontSize: 22, marginBottom: 16 }}>{ar ? "أهداف القوى العاملة" : "AI Workforce Targets"}</h2>
      <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 20 }}>
        {ar ? "الأهداف هي أهداف تجارية قابلة للتعديل، وليست نتائج مضمونة." : "Targets are configurable commercial objectives, not guaranteed outcomes."}
      </p>
      {defaultTargets.map(group => (
        <div key={group.agent} className="panel" style={{ padding: 20, marginBottom: 15 }}>
          <strong style={{ fontSize: 14, marginBottom: 12, display: "block" }}>{group.label}</strong>
          <div style={{ display: "grid", gap: 8 }}>
            {group.targets.map((t, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 100px 100px", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <span style={{ fontSize: 11 }}>{t.name}</span>
                <span style={{ fontSize: 11, color: "var(--muted)", textAlign: "end" }}>{ar ? "أسبوعي" : "Weekly"}: {t.weekly}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--green)", textAlign: "end" }}>{ar ? "فعلي" : "Actual"}: 0</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ConfigTab({ ar }: { ar: boolean }) {
  return (
    <div>
      <h2 style={{ fontSize: 22, marginBottom: 16 }}>{ar ? "إعدادات النظام" : "System Configuration"}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 15 }}>
        <div className="panel" style={{ padding: 20 }}>
          <strong style={{ fontSize: 14, marginBottom: 12, display: "block" }}>{ar ? "ساعات العمل" : "Business Hours"}</strong>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "المنطقة الزمنية: آسيا/الرياض" : "Timezone: Asia/Riyadh"}</p>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "09:00 - 18:00 | الأحد - الخميس" : "09:00 - 18:00 | Sun - Thu"}</p>
        </div>
        <div className="panel" style={{ padding: 20 }}>
          <strong style={{ fontSize: 14, marginBottom: 12, display: "block" }}>{ar ? "حدود الصلاحية" : "Authority Limits"}</strong>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "الحد الأقصى للمبلغ: 50,000 ر.س" : "Max sponsorship amount: SAR 50,000"}</p>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "الحد الأقصى للخصم: 15%" : "Max discount: 15%"}</p>
        </div>
        <div className="panel" style={{ padding: 20 }}>
          <strong style={{ fontSize: 14, marginBottom: 12, display: "block" }}>{ar ? "مصادر البيانات" : "Data Sources"}</strong>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "Brave Search: يتطلب مفتاح API" : "Brave Search: Requires API key"}</p>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "YouTube Data: يتطلب مفتاح API" : "YouTube Data: Requires API key"}</p>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "مواقع الشركات: نشط" : "Corporate websites: Active"}</p>
        </div>
        <div className="panel" style={{ padding: 20 }}>
          <strong style={{ fontSize: 14, marginBottom: 12, display: "block" }}>{ar ? "قنوات الاتصال" : "Communication Channels"}</strong>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "البريد الإلكتروني: يتطلب إعداد" : "Email: Requires configuration"}</p>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "واتساب للأعمال: يتطلب إعداد" : "WhatsApp Business: Requires setup"}</p>
          <p style={{ fontSize: 11, color: "var(--muted)" }}>{ar ? "نماذج الموقع: نشط" : "Website forms: Active"}</p>
        </div>
      </div>
    </div>
  );
}
