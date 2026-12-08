"use client";

type PipelineStage = string;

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

  return (
    <div className="pipeline-board">
      {stages.map((stage) => {
        const labels = stageLabels[stage] ?? { en: stage, ar: stage };
        const color = stageColors[stage] ?? "var(--muted)";
        return (
          <div key={stage} className="pipeline-column">
            <div className="pipeline-col-header">
              <span className="pipeline-dot" style={{ background: color }} />
              <span className="pipeline-stage-name">{ar ? labels.ar : labels.en}</span>
              <span className="pipeline-count">0</span>
            </div>
            <div className="pipeline-col-body">
              <div className="pipeline-empty">
                {ar ? "لا توجد عناصر" : "No items"}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
