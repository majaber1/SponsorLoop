"use client";

import { useEffect, useState, useCallback } from "react";

type PipelineStage = string;

type PipelineEntry = {
  id: string;
  stage: string;
  leadId: string | null;
  showcaseEntityId: string | null;
  counterpartyId: string | null;
  counterpartyType: string | null;
  assignedAgent: string | null;
  nextAction: string | null;
  createdAt: string;
  updatedAt: string;
};

type StageSummary = { stage: string; count: number };

const stageLabels: Record<string, { en: string; ar: string }> = {
  discovered: { en: "Discovered", ar: "مكتشف" },
  qualified: { en: "Qualified", ar: "مؤهل" },
  matched: { en: "Matched", ar: "مطابق" },
  proposal_prepared: { en: "Proposal Prepared", ar: "عرض جاهز" },
  contacted: { en: "Contacted", ar: "تم التواصل" },
  interested: { en: "Interested", ar: "مهتم" },
  negotiating: { en: "Negotiating", ar: "قيد التفاوض" },
  approval_pending: { en: "Approval Pending", ar: "بانتظار الموافقة" },
  agreement_signed: { en: "Agreement Signed", ar: "تم التوقيع" },
  campaign_active: { en: "Campaign Active", ar: "حملة نشطة" },
  campaign_completed: { en: "Campaign Completed", ar: "حملة مكتملة" },
  renewal: { en: "Renewal", ar: "تجديد" },
};

const stageColors: Record<string, string> = {
  discovered: "#94a3b8",
  qualified: "#60a5fa",
  matched: "#818cf8",
  proposal_prepared: "#a78bfa",
  contacted: "#c084fc",
  interested: "#f472b6",
  negotiating: "#fb923c",
  approval_pending: "#facc15",
  agreement_signed: "#4ade80",
  campaign_active: "#22c55e",
  campaign_completed: "#0ea5e9",
  renewal: "#14b8a6",
};

export function PipelineView({
  locale,
  stages,
}: {
  locale: string;
  stages: PipelineStage[];
}) {
  const ar = locale === "ar";
  const [entries, setEntries] = useState<PipelineEntry[]>([]);
  const [summary, setSummary] = useState<StageSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [entriesRes, summaryRes] = await Promise.all([
        fetch("/api/pipeline"),
        fetch("/api/pipeline?view=summary"),
      ]);
      const entriesData = await entriesRes.json();
      const summaryData = await summaryRes.json();
      if (entriesData.entries) setEntries(entriesData.entries);
      if (summaryData.summary) setSummary(summaryData.summary);
    } catch {
      // API not available (no DB)
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const countForStage = (stage: string) => {
    const s = summary.find((x) => x.stage === stage);
    return s?.count ?? 0;
  };

  const entriesForStage = (stage: string) =>
    entries.filter((e) => e.stage === stage);

  return (
    <div className="pipeline-board">
      {stages.map((stage) => {
        const labels = stageLabels[stage] ?? { en: stage, ar: stage };
        const color = stageColors[stage] ?? "var(--muted)";
        const stageEntries = entriesForStage(stage);
        const count = countForStage(stage);
        return (
          <div key={stage} className="pipeline-column">
            <div className="pipeline-col-header">
              <span className="pipeline-dot" style={{ background: color }} />
              <span className="pipeline-stage-name">{ar ? labels.ar : labels.en}</span>
              <span className="pipeline-count">{loading ? "—" : count}</span>
            </div>
            <div className="pipeline-col-body">
              {!loading && stageEntries.length === 0 && (
                <div className="pipeline-empty">
                  {ar ? "لا توجد عناصر" : "No items"}
                </div>
              )}
              {stageEntries.map((entry) => (
                <div key={entry.id} className="pipeline-card">
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    {entry.leadId ? `Lead ${entry.leadId.slice(0, 8)}` : entry.showcaseEntityId ? `Entity ${entry.showcaseEntityId.slice(0, 8)}` : entry.id.slice(0, 8)}
                  </div>
                  {entry.assignedAgent && (
                    <span className="badge" style={{ fontSize: 10, marginBottom: 4 }}>
                      {entry.assignedAgent === "scout_a" ? "Bot A" : entry.assignedAgent === "dealmaker_b" ? "Bot B" : entry.assignedAgent === "assurance_c" ? "Bot C" : entry.assignedAgent}
                    </span>
                  )}
                  {entry.nextAction && (
                    <p style={{ fontSize: 12, opacity: 0.6, margin: "4px 0 0" }}>{entry.nextAction}</p>
                  )}
                  <p style={{ fontSize: 11, opacity: 0.4, margin: "4px 0 0" }}>
                    {new Date(entry.updatedAt).toLocaleDateString(ar ? "ar-SA" : "en-US")}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
