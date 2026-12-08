"use client";

import { useCallback, useEffect, useState } from "react";

type Tab = "overview" | "allocations" | "create";

interface Portfolio {
  id: string;
  name: string;
  totalBudget: number;
  spentAmount: number;
  currency: string;
  status: string;
  strategy: string;
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

interface PortfolioSummary {
  totalBudget: number;
  allocated: number;
  spent: number;
  remaining: number;
  allocationCount: number;
}

interface Allocation {
  id: string;
  portfolioId: string;
  opportunityId?: string;
  amount: number;
  spentAmount: number;
  status: string;
  description?: string;
  createdAt: string;
}

export function PortfolioDashboard({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [tab, setTab] = useState<Tab>("overview");
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: "",
    totalBudget: "",
    currency: "SAR",
    startDate: "",
    endDate: "",
    strategy: "single",
  });

  const [allocForm, setAllocForm] = useState({
    amount: "",
    description: "",
    opportunityId: "",
  });

  const tabs: { key: Tab; label: string; labelAr: string }[] = [
    { key: "overview", label: "Portfolio Overview", labelAr: "نظرة عامة" },
    { key: "allocations", label: "Budget Allocations", labelAr: "تخصيصات الميزانية" },
    { key: "create", label: "New Portfolio", labelAr: "محفظة جديدة" },
  ];

  const fetchPortfolios = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portfolio");
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setPortfolios(data.portfolios ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDetail = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/portfolio?id=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setSummary(data.summary ?? null);
      const p = data.portfolio;
      if (p?.allocations) setAllocations(p.allocations);
      else setAllocations([]);
    } catch {
      setSummary(null);
      setAllocations([]);
    }
  }, []);

  useEffect(() => { fetchPortfolios(); }, [fetchPortfolios]);
  useEffect(() => { if (selectedId) fetchDetail(selectedId); }, [selectedId, fetchDetail]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!createForm.name || !createForm.totalBudget) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: createForm.name,
          totalBudget: parseFloat(createForm.totalBudget),
          currency: createForm.currency,
          startDate: createForm.startDate || undefined,
          endDate: createForm.endDate || undefined,
          strategy: createForm.strategy,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setCreateForm({ name: "", totalBudget: "", currency: "SAR", startDate: "", endDate: "", strategy: "single" });
      setTab("overview");
      fetchPortfolios();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAllocate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !allocForm.amount) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "allocate",
          portfolioId: selectedId,
          amount: parseFloat(allocForm.amount),
          description: allocForm.description || undefined,
          opportunityId: allocForm.opportunityId || undefined,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setAllocForm({ amount: "", description: "", opportunityId: "" });
      fetchDetail(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Allocation failed");
    } finally {
      setSubmitting(false);
    }
  }

  const fmtCurrency = (amount: number, currency: string) =>
    new Intl.NumberFormat(ar ? "ar-SA" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

  const statusBadge = (status: string) => {
    const map: Record<string, { en: string; ar: string; cls: string }> = {
      active: { en: "Active", ar: "نشط", cls: "stage-completed" },
      draft: { en: "Draft", ar: "مسودة", cls: "stage-negotiation" },
      paused: { en: "Paused", ar: "متوقف", cls: "stage-approval" },
      completed: { en: "Completed", ar: "مكتمل", cls: "stage-completed" },
      cancelled: { en: "Cancelled", ar: "ملغي", cls: "" },
    };
    const m = map[status] ?? { en: status, ar: status, cls: "" };
    return <span className={`stage-pill ${m.cls}`}>{ar ? m.ar : m.en}</span>;
  };

  return (
    <>
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">{ar ? "محفظة الرعاية" : "Sponsorship Portfolio"}</span>
          <h1>{ar ? "إدارة ميزانية الرعاية والتخصيصات" : "Sponsorship Budget & Allocations"}</h1>
          <p>{ar ? "أنشئ محافظ رعاية، وخصص الميزانيات، وتابع الإنفاق." : "Create sponsorship portfolios, allocate budgets, and track spend."}</p>
        </div>
      </div>

      <div className="showcase-tabs" style={{ justifyContent: "flex-start", marginBottom: 24 }}>
        {tabs.map((t) => (
          <button key={t.key} className={`showcase-tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)} type="button">
            {ar ? t.labelAr : t.label}
          </button>
        ))}
      </div>

      {error && <div className="panel" style={{ padding: 14, marginBottom: 16, background: "#fcecec", color: "var(--danger)", fontSize: ".88rem" }}>{error}</div>}

      {tab === "overview" && (
        <>
          {loading ? (
            <p style={{ textAlign: "center", color: "var(--muted)", padding: 40 }}>{ar ? "جارٍ التحميل..." : "Loading..."}</p>
          ) : portfolios.length === 0 ? (
            <div className="panel" style={{ padding: 40, textAlign: "center" }}>
              <h3 style={{ color: "var(--ink)", marginBottom: 8 }}>{ar ? "لا توجد محافظ رعاية بعد" : "No portfolios yet"}</h3>
              <p style={{ color: "var(--muted)", marginBottom: 16 }}>{ar ? "أنشئ محفظة رعاية لبدء تخصيص الميزانيات." : "Create a portfolio to start allocating budgets."}</p>
              <button className="button button-primary" type="button" onClick={() => setTab("create")}>{ar ? "إنشاء محفظة" : "Create Portfolio"}</button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {portfolios.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className="panel"
                  style={{ padding: 20, cursor: "pointer", textAlign: "start", width: "100%", border: selectedId === p.id ? "2px solid var(--green)" : undefined }}
                  onClick={() => { setSelectedId(p.id); setTab("allocations"); }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
                    <div>
                      <strong style={{ fontSize: "1.05rem" }}>{p.name}</strong>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
                        {statusBadge(p.status)}
                        <span className="badge">{p.strategy}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: "end" }}>
                      <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "var(--green)" }}>{fmtCurrency(p.totalBudget, p.currency)}</div>
                      <small style={{ color: "var(--muted)", fontSize: ".78rem" }}>{ar ? "الميزانية الإجمالية" : "Total budget"}</small>
                    </div>
                  </div>
                  <div style={{ height: 6, background: "var(--line)", borderRadius: 999, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${p.totalBudget > 0 ? Math.min(100, (p.spentAmount / p.totalBudget) * 100) : 0}%`, background: "linear-gradient(90deg, var(--green), #5baa89)", borderRadius: 999 }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: ".82rem", color: "var(--muted)" }}>
                    <span>{ar ? "الإنفاق" : "Spent"}: {fmtCurrency(p.spentAmount, p.currency)}</span>
                    <span>{ar ? "المتبقي" : "Remaining"}: {fmtCurrency(p.totalBudget - p.spentAmount, p.currency)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "allocations" && (
        <>
          {!selectedId ? (
            <div className="panel" style={{ padding: 40, textAlign: "center" }}>
              <p style={{ color: "var(--muted)" }}>{ar ? "اختر محفظة من النظرة العامة لعرض التخصيصات." : "Select a portfolio from Overview to view allocations."}</p>
            </div>
          ) : (
            <>
              {summary && (
                <div className="kpi-grid" style={{ marginBottom: 20 }}>
                  <div className="kpi-card"><small>{ar ? "الميزانية الإجمالية" : "Total Budget"}</small><strong>{fmtCurrency(summary.totalBudget, "SAR")}</strong><b>{ar ? "ميزانية المحفظة" : "Portfolio budget"}</b></div>
                  <div className="kpi-card"><small>{ar ? "المخصص" : "Allocated"}</small><strong>{fmtCurrency(summary.allocated, "SAR")}</strong><b>{`${summary.allocationCount} ${ar ? "تخصيص" : "allocations"}`}</b></div>
                  <div className="kpi-card"><small>{ar ? "المنفق" : "Spent"}</small><strong>{fmtCurrency(summary.spent, "SAR")}</strong><b>{ar ? "مدفوع" : "Paid out"}</b></div>
                  <div className="kpi-card"><small>{ar ? "المتبقي" : "Remaining"}</small><strong>{fmtCurrency(summary.remaining, "SAR")}</strong><b>{ar ? "متاح للتخصيص" : "Available"}</b></div>
                </div>
              )}

              <div className="panel" style={{ padding: 20, marginBottom: 20 }}>
                <strong style={{ fontSize: ".95rem", marginBottom: 12, display: "block" }}>{ar ? "تخصيص ميزانية جديد" : "New Allocation"}</strong>
                <form onSubmit={handleAllocate} className="form-grid">
                  <div className="field">
                    <span>{ar ? "المبلغ (ر.س)" : "Amount (SAR)"}</span>
                    <input type="number" required min="1" step="0.01" value={allocForm.amount} onChange={(e) => setAllocForm((f) => ({ ...f, amount: e.target.value }))} />
                  </div>
                  <div className="field">
                    <span>{ar ? "معرّف الفرصة (اختياري)" : "Opportunity ID (optional)"}</span>
                    <input type="text" value={allocForm.opportunityId} onChange={(e) => setAllocForm((f) => ({ ...f, opportunityId: e.target.value }))} />
                  </div>
                  <div className="field span-2">
                    <span>{ar ? "الوصف" : "Description"}</span>
                    <input type="text" value={allocForm.description} onChange={(e) => setAllocForm((f) => ({ ...f, description: e.target.value }))} />
                  </div>
                  <div className="span-2" style={{ display: "flex", justifyContent: "flex-end", gap: 8, paddingTop: 8 }}>
                    <button type="submit" className="button button-primary" disabled={submitting}>
                      {submitting ? (ar ? "جارٍ التخصيص..." : "Allocating...") : (ar ? "تخصيص" : "Allocate")}
                    </button>
                  </div>
                </form>
              </div>

              {allocations.length === 0 ? (
                <div className="panel" style={{ padding: 32, textAlign: "center" }}>
                  <p style={{ color: "var(--muted)" }}>{ar ? "لا توجد تخصيصات في هذه المحفظة." : "No allocations in this portfolio yet."}</p>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {allocations.map((a) => (
                    <div key={a.id} className="panel" style={{ padding: 16 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                            <strong style={{ fontSize: ".92rem" }}>{fmtCurrency(a.amount, "SAR")}</strong>
                            {statusBadge(a.status)}
                          </div>
                          {a.description && <p style={{ fontSize: ".85rem", color: "var(--muted)", margin: 0 }}>{a.description}</p>}
                        </div>
                        <div style={{ textAlign: "end" }}>
                          <div style={{ fontSize: ".82rem", color: "var(--muted)" }}>{ar ? "المنفق" : "Spent"}</div>
                          <div style={{ fontSize: ".95rem", fontWeight: 700 }}>{fmtCurrency(a.spentAmount, "SAR")}</div>
                        </div>
                      </div>
                      {a.amount > 0 && (
                        <div style={{ height: 4, background: "var(--line)", borderRadius: 999, marginTop: 10, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${Math.min(100, (a.spentAmount / a.amount) * 100)}%`, background: "linear-gradient(90deg, var(--green), #5baa89)", borderRadius: 999 }} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === "create" && (
        <form onSubmit={handleCreate} className="panel" style={{ padding: 24, maxWidth: 600 }}>
          <strong style={{ fontSize: "1.1rem", marginBottom: 16, display: "block" }}>{ar ? "إنشاء محفظة رعاية جديدة" : "Create New Portfolio"}</strong>
          <div className="form-grid">
            <div className="field span-2">
              <span>{ar ? "اسم المحفظة" : "Portfolio Name"}</span>
              <input type="text" required value={createForm.name} onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))} placeholder={ar ? "مثال: حملة رمضان 2027" : "e.g. Ramadan 2027 Campaign"} />
            </div>
            <div className="field">
              <span>{ar ? "الميزانية الإجمالية" : "Total Budget"}</span>
              <input type="number" required min="1" step="0.01" value={createForm.totalBudget} onChange={(e) => setCreateForm((f) => ({ ...f, totalBudget: e.target.value }))} />
            </div>
            <div className="field">
              <span>{ar ? "العملة" : "Currency"}</span>
              <select value={createForm.currency} onChange={(e) => setCreateForm((f) => ({ ...f, currency: e.target.value }))}>
                <option value="SAR">{ar ? "ر.س (SAR)" : "SAR"}</option>
                <option value="USD">USD</option>
                <option value="AED">AED</option>
              </select>
            </div>
            <div className="field">
              <span>{ar ? "تاريخ البدء" : "Start Date"}</span>
              <input type="date" value={createForm.startDate} onChange={(e) => setCreateForm((f) => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div className="field">
              <span>{ar ? "تاريخ الانتهاء" : "End Date"}</span>
              <input type="date" value={createForm.endDate} onChange={(e) => setCreateForm((f) => ({ ...f, endDate: e.target.value }))} />
            </div>
            <div className="field span-2">
              <span>{ar ? "الاستراتيجية" : "Strategy"}</span>
              <select value={createForm.strategy} onChange={(e) => setCreateForm((f) => ({ ...f, strategy: e.target.value }))}>
                <option value="single">{ar ? "حملة واحدة" : "Single Campaign"}</option>
                <option value="multi">{ar ? "حملات متعددة" : "Multi-Campaign"}</option>
                <option value="always_on">{ar ? "دائمة" : "Always-On"}</option>
              </select>
            </div>
          </div>
          <div className="form-footer">
            <button type="button" className="button button-secondary" onClick={() => setTab("overview")}>{ar ? "إلغاء" : "Cancel"}</button>
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting ? (ar ? "جارٍ الإنشاء..." : "Creating...") : (ar ? "إنشاء المحفظة" : "Create Portfolio")}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
