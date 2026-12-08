"use client";

import { useCallback, useEffect, useState } from "react";

type Tab = "collected" | "verified" | "flagged" | "all";
type EvidenceType = "screenshot" | "analytics" | "platform_verified" | "independently_collected" | "document" | "other";
type CollectionMethod = "platform_api" | "self_reported" | "third_party" | "automated";

interface EvidenceItem {
  id: string;
  evidenceType: EvidenceType;
  collectionMethod: CollectionMethod;
  description: string;
  fileUrl?: string;
  sourceUrl?: string;
  verificationStatus: string;
  confidenceScore?: number;
  submittedAt: string;
  verifiedAt?: string;
  verifierNotes?: string;
}

interface EvidenceSummary {
  total: number;
  verified: number;
  pending: number;
  flagged: number;
}

export function EvidenceCenter({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [tab, setTab] = useState<Tab>("collected");
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [summary, setSummary] = useState<EvidenceSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [agreementId, setAgreementId] = useState("");

  const [form, setForm] = useState({
    deliverableId: "",
    evidenceType: "screenshot" as EvidenceType,
    collectionMethod: "self_reported" as CollectionMethod,
    description: "",
    fileUrl: "",
    sourceUrl: "",
  });

  const tabs: { key: Tab; label: string; labelAr: string }[] = [
    { key: "collected", label: "Collected", labelAr: "مجمّعة" },
    { key: "verified", label: "Verified", labelAr: "موثّقة" },
    { key: "flagged", label: "Flagged", labelAr: "مُبلّغ عنها" },
    { key: "all", label: "All Evidence", labelAr: "كل الأدلة" },
  ];

  const fetchEvidence = useCallback(async (agId: string) => {
    if (!agId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/evidence?agreementId=${encodeURIComponent(agId)}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setEvidence(data.evidence ?? []);
      setSummary(data.summary ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (agreementId) fetchEvidence(agreementId);
  }, [agreementId, fetchEvidence]);

  const filtered = tab === "all" ? evidence : evidence.filter((e) => {
    if (tab === "collected") return e.verificationStatus === "pending" || e.verificationStatus === "submitted";
    if (tab === "verified") return e.verificationStatus === "verified" || e.verificationStatus === "approved";
    if (tab === "flagged") return e.verificationStatus === "flagged" || e.verificationStatus === "rejected";
    return true;
  });

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!agreementId || !form.deliverableId || !form.description) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          agreementId,
          deliverableId: form.deliverableId,
          evidenceType: form.evidenceType,
          collectionMethod: form.collectionMethod,
          description: form.description,
          fileUrl: form.fileUrl || undefined,
          sourceUrl: form.sourceUrl || undefined,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setForm({ deliverableId: "", evidenceType: "screenshot", collectionMethod: "self_reported", description: "", fileUrl: "", sourceUrl: "" });
      setShowForm(false);
      fetchEvidence(agreementId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  const evidenceTypeLabel = (t: string) => {
    const map: Record<string, { en: string; ar: string }> = {
      screenshot: { en: "Screenshot", ar: "لقطة شاشة" },
      analytics: { en: "Analytics", ar: "تحليلات" },
      platform_verified: { en: "Platform Verified", ar: "تحقق المنصة" },
      independently_collected: { en: "Independent", ar: "مستقل" },
      document: { en: "Document", ar: "مستند" },
      other: { en: "Other", ar: "أخرى" },
    };
    return map[t] ?? { en: t, ar: t };
  };

  const methodLabel = (m: string) => {
    const map: Record<string, { en: string; ar: string }> = {
      platform_api: { en: "Platform API", ar: "واجهة المنصة" },
      self_reported: { en: "Self-Reported", ar: "تقرير ذاتي" },
      third_party: { en: "Third Party", ar: "طرف ثالث" },
      automated: { en: "Automated", ar: "آلي" },
    };
    return map[m] ?? { en: m, ar: m };
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { en: string; ar: string; cls: string }> = {
      pending: { en: "Pending", ar: "بانتظار", cls: "stage-negotiation" },
      submitted: { en: "Submitted", ar: "مرفوع", cls: "stage-negotiation" },
      verified: { en: "Verified", ar: "موثّق", cls: "stage-completed" },
      approved: { en: "Approved", ar: "معتمد", cls: "stage-completed" },
      flagged: { en: "Flagged", ar: "مُبلّغ", cls: "" },
      rejected: { en: "Rejected", ar: "مرفوض", cls: "" },
    };
    const m = map[status] ?? { en: status, ar: status, cls: "" };
    return <span className={`stage-pill ${m.cls}`} style={status === "flagged" || status === "rejected" ? { background: "#3A2020", color: "var(--danger)" } : undefined}>{ar ? m.ar : m.en}</span>;
  };

  return (
    <>
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">{ar ? "مركز الأدلة" : "Evidence Center"}</span>
          <h1>{ar ? "جمع وتوثيق أدلة التسليم" : "Campaign Evidence Management"}</h1>
          <p>{ar ? "اجمع وراجع أدلة تنفيذ الحملات لضمان جودة التسليم." : "Collect, review and verify campaign delivery evidence."}</p>
        </div>
        <div className="dashboard-actions">
          <button className="button button-primary" type="button" onClick={() => setShowForm(!showForm)}>
            {ar ? "رفع دليل جديد" : "Submit Evidence"}
          </button>
        </div>
      </div>

      <div className="field" style={{ maxWidth: 400, marginBottom: 20 }}>
        <span>{ar ? "معرّف الاتفاقية" : "Agreement ID"}</span>
        <input
          type="text"
          placeholder={ar ? "أدخل معرّف الاتفاقية لعرض الأدلة" : "Enter agreement ID to load evidence"}
          value={agreementId}
          onChange={(e) => setAgreementId(e.target.value)}
        />
      </div>

      {summary && (
        <div className="kpi-grid" style={{ marginBottom: 20 }}>
          <div className="kpi-card"><small>{ar ? "إجمالي الأدلة" : "Total Evidence"}</small><strong>{summary.total}</strong><b>{ar ? "كل الأنواع" : "All types"}</b></div>
          <div className="kpi-card"><small>{ar ? "موثّقة" : "Verified"}</small><strong>{summary.verified}</strong><b>{ar ? "اجتازت التحقق" : "Passed verification"}</b></div>
          <div className="kpi-card"><small>{ar ? "بانتظار التحقق" : "Pending"}</small><strong>{summary.pending}</strong><b>{ar ? "قيد المراجعة" : "Under review"}</b></div>
          <div className="kpi-card"><small>{ar ? "مُبلّغ عنها" : "Flagged"}</small><strong>{summary.flagged}</strong><b>{ar ? "تحتاج متابعة" : "Needs attention"}</b></div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="panel" style={{ padding: 20, marginBottom: 20 }}>
          <strong style={{ fontSize: "1rem", marginBottom: 12, display: "block" }}>{ar ? "رفع دليل تنفيذ" : "Submit Delivery Evidence"}</strong>
          <div className="form-grid">
            <div className="field">
              <span>{ar ? "معرّف التسليم" : "Deliverable ID"}</span>
              <input type="text" required value={form.deliverableId} onChange={(e) => setForm((f) => ({ ...f, deliverableId: e.target.value }))} />
            </div>
            <div className="field">
              <span>{ar ? "نوع الدليل" : "Evidence Type"}</span>
              <select value={form.evidenceType} onChange={(e) => setForm((f) => ({ ...f, evidenceType: e.target.value as EvidenceType }))}>
                <option value="screenshot">{ar ? "لقطة شاشة" : "Screenshot"}</option>
                <option value="analytics">{ar ? "تحليلات" : "Analytics"}</option>
                <option value="platform_verified">{ar ? "تحقق المنصة" : "Platform Verified"}</option>
                <option value="independently_collected">{ar ? "جمع مستقل" : "Independently Collected"}</option>
                <option value="document">{ar ? "مستند" : "Document"}</option>
                <option value="other">{ar ? "أخرى" : "Other"}</option>
              </select>
            </div>
            <div className="field">
              <span>{ar ? "طريقة الجمع" : "Collection Method"}</span>
              <select value={form.collectionMethod} onChange={(e) => setForm((f) => ({ ...f, collectionMethod: e.target.value as CollectionMethod }))}>
                <option value="platform_api">{ar ? "واجهة المنصة" : "Platform API"}</option>
                <option value="self_reported">{ar ? "تقرير ذاتي" : "Self-Reported"}</option>
                <option value="third_party">{ar ? "طرف ثالث" : "Third Party"}</option>
                <option value="automated">{ar ? "آلي" : "Automated"}</option>
              </select>
            </div>
            <div className="field">
              <span>{ar ? "رابط الملف (اختياري)" : "File URL (optional)"}</span>
              <input type="url" placeholder="https://..." value={form.fileUrl} onChange={(e) => setForm((f) => ({ ...f, fileUrl: e.target.value }))} />
            </div>
            <div className="field span-2">
              <span>{ar ? "الوصف" : "Description"}</span>
              <textarea rows={2} required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="field span-2">
              <span>{ar ? "رابط المصدر (اختياري)" : "Source URL (optional)"}</span>
              <input type="url" placeholder="https://..." value={form.sourceUrl} onChange={(e) => setForm((f) => ({ ...f, sourceUrl: e.target.value }))} />
            </div>
          </div>
          <div className="form-footer">
            <button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>{ar ? "إلغاء" : "Cancel"}</button>
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting ? (ar ? "جارٍ الرفع..." : "Submitting...") : (ar ? "رفع الدليل" : "Submit Evidence")}
            </button>
          </div>
        </form>
      )}

      <div className="showcase-tabs" style={{ justifyContent: "flex-start", marginBottom: 20 }}>
        {tabs.map((t) => (
          <button key={t.key} className={`showcase-tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)} type="button">
            {ar ? t.labelAr : t.label}
          </button>
        ))}
      </div>

      {error && <div className="panel" style={{ padding: 14, marginBottom: 16, background: "#3A2020", color: "var(--danger)", fontSize: ".88rem" }}>{error}</div>}

      {loading ? (
        <p style={{ textAlign: "center", color: "var(--muted)", padding: 40 }}>{ar ? "جارٍ التحميل..." : "Loading..."}</p>
      ) : !agreementId ? (
        <div className="panel" style={{ padding: 40, textAlign: "center" }}>
          <p style={{ color: "var(--muted)" }}>{ar ? "أدخل معرّف الاتفاقية لعرض الأدلة." : "Enter an agreement ID above to view evidence."}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel" style={{ padding: 40, textAlign: "center" }}>
          <p style={{ color: "var(--muted)" }}>{ar ? "لا توجد أدلة في هذا التبويب." : "No evidence items in this view."}</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((item) => {
            const etl = evidenceTypeLabel(item.evidenceType);
            const ml = methodLabel(item.collectionMethod);
            return (
              <div key={item.id} className="panel" style={{ padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                      <span className="badge">{ar ? etl.ar : etl.en}</span>
                      <span className="badge" style={{ background: "#1E2838", color: "#7B9CC0" }}>{ar ? ml.ar : ml.en}</span>
                      {statusBadge(item.verificationStatus)}
                      {item.confidenceScore != null && (
                        <span style={{ fontSize: ".78rem", fontWeight: 700, color: item.confidenceScore >= 0.8 ? "var(--green)" : item.confidenceScore >= 0.5 ? "var(--gold)" : "var(--danger)" }}>
                          {(item.confidenceScore * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: ".92rem", color: "var(--ink-2)", margin: "0 0 6px", lineHeight: 1.6 }}>{item.description}</p>
                    {item.verifierNotes && (
                      <div style={{ fontSize: ".85rem", color: "var(--gold)", background: "var(--gold-soft)", padding: "8px 12px", borderRadius: 10, marginTop: 8 }}>
                        <strong>{ar ? "ملاحظات التحقق: " : "Verification notes: "}</strong>{item.verifierNotes}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: "end", fontSize: ".82rem", color: "var(--muted)", whiteSpace: "nowrap" }}>
                    <div>{ar ? "تاريخ الرفع" : "Submitted"}</div>
                    <div>{new Date(item.submittedAt).toLocaleDateString(ar ? "ar-SA" : "en-US")}</div>
                    {item.verifiedAt && (
                      <>
                        <div style={{ marginTop: 6 }}>{ar ? "تاريخ التحقق" : "Verified"}</div>
                        <div>{new Date(item.verifiedAt).toLocaleDateString(ar ? "ar-SA" : "en-US")}</div>
                      </>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 12, marginTop: 10 }}>
                  {item.fileUrl && <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" className="text-link" style={{ fontSize: ".82rem" }}>{ar ? "عرض الملف" : "View file"}</a>}
                  {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-link" style={{ fontSize: ".82rem" }}>{ar ? "عرض المصدر" : "View source"}</a>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
