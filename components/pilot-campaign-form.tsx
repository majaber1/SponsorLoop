"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/types";

export function PilotCampaignForm({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deliverables, setDeliverables] = useState<string[]>([""]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const body = {
      title: form.get("title") as string,
      objective: form.get("objective") as string,
      budget: Number(form.get("budget")),
      payoutAmount: Number(form.get("payoutAmount")),
      visibility: form.get("visibility") as string,
      maxSlots: Number(form.get("maxSlots") || 1),
      streamDate: form.get("streamDate") as string,
      streamTimezone: "Asia/Riyadh",
      language: form.get("language") as string || "ar",
      deliverables: deliverables.filter(d => d.trim()),
      logoUrl: (form.get("logoUrl") as string) || undefined,
      mentionScript: (form.get("mentionScript") as string) || undefined,
      disclosureInstructions: (form.get("disclosureInstructions") as string) || undefined,
    };
    try {
      const res = await fetch("/api/pilot/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) { setError(json.error || "Failed"); setLoading(false); return; }
      router.push(`/${locale}/pilot/campaigns/${json.data.id}`);
    } catch { setError("Network error"); setLoading(false); }
  }

  return (
    <form onSubmit={handleSubmit} className="form-card panel">
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <div className="field span-2">
          <span>{ar ? "عنوان الحملة" : "Campaign title"}</span>
          <input name="title" required minLength={3} maxLength={200} placeholder={ar ? "مثال: رعاية بث الجمعة" : "e.g. Friday stream sponsorship"} />
        </div>
        <div className="field span-2">
          <span>{ar ? "الهدف" : "Objective"}</span>
          <textarea name="objective" required minLength={2} maxLength={1000} rows={2} placeholder={ar ? "ماذا تريد تحقيقه؟" : "What do you want to achieve?"} />
        </div>
        <div className="field">
          <span>{ar ? "الميزانية الكلية (ر.س)" : "Total budget (SAR)"}</span>
          <input name="budget" type="number" required min={1} step={0.01} />
        </div>
        <div className="field">
          <span>{ar ? "المبلغ المتفق عليه للصانع (ر.س)" : "Creator payout (SAR)"}</span>
          <input name="payoutAmount" type="number" required min={1} step={0.01} />
        </div>
        <div className="field">
          <span>{ar ? "نوع الحملة" : "Visibility"}</span>
          <select name="visibility">
            <option value="invite_only">{ar ? "بدعوة فقط" : "Invite only"}</option>
            <option value="public">{ar ? "عامة" : "Public"}</option>
          </select>
        </div>
        <div className="field">
          <span>{ar ? "عدد المقاعد" : "Max slots"}</span>
          <input name="maxSlots" type="number" min={1} max={10} defaultValue={1} />
        </div>
        <div className="field">
          <span>{ar ? "تاريخ ووقت البث" : "Stream date & time"}</span>
          <input name="streamDate" type="datetime-local" required />
        </div>
        <div className="field">
          <span>{ar ? "لغة البث" : "Stream language"}</span>
          <select name="language">
            <option value="ar">{ar ? "عربي" : "Arabic"}</option>
            <option value="en">{ar ? "إنجليزي" : "English"}</option>
          </select>
        </div>
        <div className="field span-2">
          <span>{ar ? "المخرجات المطلوبة" : "Required deliverables"}</span>
          {deliverables.map((d, i) => (
            <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
              <input value={d} onChange={e => { const n = [...deliverables]; n[i] = e.target.value; setDeliverables(n); }}
                placeholder={ar ? `مخرج ${i + 1}` : `Deliverable ${i + 1}`} style={{ flex: 1 }} />
              {deliverables.length > 1 && <button type="button" className="button button-ghost compact"
                onClick={() => setDeliverables(deliverables.filter((_, j) => j !== i))}>✕</button>}
            </div>
          ))}
          <button type="button" className="button button-ghost compact" onClick={() => setDeliverables([...deliverables, ""])}>
            {ar ? "+ أضف مخرج" : "+ Add deliverable"}
          </button>
        </div>
        <div className="field span-2">
          <span>{ar ? "رابط الشعار (اختياري)" : "Logo URL (optional)"}</span>
          <input name="logoUrl" type="url" placeholder="https://" />
        </div>
        <div className="field span-2">
          <span>{ar ? "نص الإشارة (اختياري)" : "Mention script (optional)"}</span>
          <textarea name="mentionScript" rows={2} maxLength={2000} placeholder={ar ? "النص الذي يجب أن يقرأه الصانع أثناء البث" : "Text the creator should read during stream"} />
        </div>
        <div className="field span-2">
          <span>{ar ? "تعليمات الإفصاح (اختياري)" : "Disclosure instructions (optional)"}</span>
          <textarea name="disclosureInstructions" rows={2} maxLength={2000} placeholder={ar ? "مثال: يجب ذكر أن المحتوى مدعوم" : "e.g. Must disclose sponsored content"} />
        </div>
      </div>
      <div className="form-footer">
        <button type="submit" className="button button-primary" disabled={loading}>
          {loading ? (ar ? "جارٍ الإنشاء..." : "Creating...") : (ar ? "أنشئ الحملة" : "Create campaign")}
        </button>
      </div>
    </form>
  );
}
