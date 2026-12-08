"use client";

import { useCallback, useEffect, useState } from "react";

type Tab = "pending" | "approved" | "revision" | "all";
type AssetType = "image" | "video" | "copy" | "design" | "other";

interface Submission {
  id: string;
  title: string;
  assetType: AssetType;
  assetUrl: string;
  description?: string;
  status: string;
  reviewComments?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export function CreativeCenter({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [tab, setTab] = useState<Tab>("pending");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    agreementId: "",
    deliverableId: "",
    title: "",
    assetType: "image" as AssetType,
    description: "",
    assetUrl: "",
  });

  const tabs: { key: Tab; label: string; labelAr: string }[] = [
    { key: "pending", label: "Pending Review", labelAr: "بانتظار المراجعة" },
    { key: "approved", label: "Approved", labelAr: "معتمد" },
    { key: "revision", label: "Revision Requested", labelAr: "مطلوب تعديل" },
    { key: "all", label: "All Assets", labelAr: "جميع الأصول" },
  ];

  const fetchSubmissions = useCallback(async (agreementId: string) => {
    if (!agreementId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/creative?agreementId=${encodeURIComponent(agreementId)}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setSubmissions(data.submissions ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (form.agreementId) fetchSubmissions(form.agreementId);
  }, [form.agreementId, fetchSubmissions]);

  const filtered = tab === "all" ? submissions : submissions.filter((s) => {
    if (tab === "pending") return s.status === "submitted" || s.status === "pending";
    if (tab === "approved") return s.status === "approved";
    if (tab === "revision") return s.status === "revision_requested";
    return true;
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.agreementId || !form.title || !form.assetUrl) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/creative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          agreementId: form.agreementId,
          deliverableId: form.deliverableId || undefined,
          title: form.title,
          assetType: form.assetType,
          assetUrl: form.assetUrl,
          description: form.description || undefined,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setForm((f) => ({ ...f, title: "", description: "", assetUrl: "" }));
      setShowForm(false);
      fetchSubmissions(form.agreementId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  const statusLabel = (status: string) => {
    const map: Record<string, { en: string; ar: string; cls: string }> = {
      submitted: { en: "Pending", ar: "بانتظار", cls: "stage-negotiation" },
      pending: { en: "Pending", ar: "بانتظار", cls: "stage-negotiation" },
      approved: { en: "Approved", ar: "معتمد", cls: "stage-completed" },
      revision_requested: { en: "Revision", ar: "تعديل", cls: "stage-approval" },
      rejected: { en: "Rejected", ar: "مرفوض", cls: "" },
    };
    const m = map[status] ?? { en: status, ar: status, cls: "" };
    return <span className={`stage-pill ${m.cls}`}>{ar ? m.ar : m.en}</span>;
  };

  const typeLabel = (t: string) => {
    const map: Record<string, { en: string; ar: string }> = {
      image: { en: "Image", ar: "صورة" },
      video: { en: "Video", ar: "فيديو" },
      copy: { en: "Copy", ar: "نص" },
      design: { en: "Design", ar: "تصميم" },
      other: { en: "Other", ar: "أخرى" },
    };
    return map[t] ?? { en: t, ar: t };
  };

  return (
    <>
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">{ar ? "مركز الإبداع" : "Creative Center"}</span>
          <h1>{ar ? "مراجعة واعتماد المحتوى الإبداعي" : "Creative Approval Center"}</h1>
          <p>{ar ? "راجع المحتوى الإبداعي واعتمده أو اطلب تعديلات قبل النشر." : "Review creative assets, approve or request revisions before they go live."}</p>
        </div>
        <div className="dashboard-actions">
          <button className="button button-primary" type="button" onClick={() => setShowForm(!showForm)}>
            {ar ? "رفع محتوى جديد" : "Submit New Asset"}
          </button>
        </div>
      </div>

      <div className="field" style={{ maxWidth: 400, marginBottom: 20 }}>
        <span>{ar ? "معرّف الاتفاقية" : "Agreement ID"}</span>
        <input
          type="text"
          placeholder={ar ? "أدخل معرّف الاتفاقية لعرض المحتوى" : "Enter agreement ID to load assets"}
          value={form.agreementId}
          onChange={(e) => setForm((f) => ({ ...f, agreementId: e.target.value }))}
        />
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="panel" style={{ padding: 20, marginBottom: 20 }}>
          <strong style={{ fontSize: "1rem", marginBottom: 12, display: "block" }}>
            {ar ? "رفع محتوى إبداعي" : "Submit Creative Asset"}
          </strong>
          <div className="form-grid">
            <div className="field">
              <span>{ar ? "العنوان" : "Title"}</span>
              <input type="text" required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="field">
              <span>{ar ? "النوع" : "Asset Type"}</span>
              <select value={form.assetType} onChange={(e) => setForm((f) => ({ ...f, assetType: e.target.value as AssetType }))}>
                <option value="image">{ar ? "صورة" : "Image"}</option>
                <option value="video">{ar ? "فيديو" : "Video"}</option>
                <option value="copy">{ar ? "نص" : "Copy"}</option>
                <option value="design">{ar ? "تصميم" : "Design"}</option>
                <option value="other">{ar ? "أخرى" : "Other"}</option>
              </select>
            </div>
            <div className="field">
              <span>{ar ? "معرّف التسليم (اختياري)" : "Deliverable ID (optional)"}</span>
              <input type="text" value={form.deliverableId} onChange={(e) => setForm((f) => ({ ...f, deliverableId: e.target.value }))} />
            </div>
            <div className="field">
              <span>{ar ? "رابط الملف" : "Asset URL"}</span>
              <input type="url" required placeholder="https://..." value={form.assetUrl} onChange={(e) => setForm((f) => ({ ...f, assetUrl: e.target.value }))} />
            </div>
            <div className="field span-2">
              <span>{ar ? "الوصف" : "Description"}</span>
              <textarea rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <div className="form-footer">
            <button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>
              {ar ? "إلغاء" : "Cancel"}
            </button>
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting ? (ar ? "جارٍ الرفع..." : "Submitting...") : (ar ? "رفع" : "Submit")}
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

      {error && <div className="panel" style={{ padding: 14, marginBottom: 16, background: "#fcecec", color: "var(--danger)", fontSize: ".88rem" }}>{error}</div>}

      {loading ? (
        <p style={{ textAlign: "center", color: "var(--muted)", padding: 40 }}>{ar ? "جارٍ التحميل..." : "Loading..."}</p>
      ) : !form.agreementId ? (
        <div className="panel" style={{ padding: 40, textAlign: "center" }}>
          <p style={{ color: "var(--muted)" }}>{ar ? "أدخل معرّف الاتفاقية لعرض المحتوى الإبداعي." : "Enter an agreement ID above to view creative assets."}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel" style={{ padding: 40, textAlign: "center" }}>
          <p style={{ color: "var(--muted)" }}>{ar ? "لا يوجد محتوى إبداعي في هذا التبويب." : "No creative assets in this view."}</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((s) => {
            const tl = typeLabel(s.assetType);
            return (
              <div key={s.id} className="panel" style={{ padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <strong style={{ fontSize: ".95rem" }}>{s.title}</strong>
                      <span className="badge">{ar ? tl.ar : tl.en}</span>
                      {statusLabel(s.status)}
                    </div>
                    {s.description && <p style={{ fontSize: ".88rem", color: "var(--ink-2)", margin: "0 0 8px", lineHeight: 1.6 }}>{s.description}</p>}
                    {s.reviewComments && (
                      <div style={{ fontSize: ".85rem", color: "var(--gold)", background: "var(--gold-soft)", padding: "8px 12px", borderRadius: 10, marginTop: 8 }}>
                        <strong>{ar ? "ملاحظات المراجعة: " : "Review notes: "}</strong>{s.reviewComments}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: "end", fontSize: ".82rem", color: "var(--muted)", whiteSpace: "nowrap" }}>
                    <div>{ar ? "تاريخ الرفع" : "Submitted"}</div>
                    <div>{new Date(s.submittedAt).toLocaleDateString(ar ? "ar-SA" : "en-US")}</div>
                    {s.reviewedAt && (
                      <>
                        <div style={{ marginTop: 6 }}>{ar ? "تاريخ المراجعة" : "Reviewed"}</div>
                        <div>{new Date(s.reviewedAt).toLocaleDateString(ar ? "ar-SA" : "en-US")}</div>
                      </>
                    )}
                  </div>
                </div>
                {s.assetUrl && (
                  <div style={{ marginTop: 10, fontSize: ".82rem" }}>
                    <a href={s.assetUrl} target="_blank" rel="noopener noreferrer" className="text-link">
                      {ar ? "عرض الملف" : "View asset"}
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
