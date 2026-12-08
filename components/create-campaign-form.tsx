"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/types";

export function CreateCampaignForm({ locale }: { locale: Locale }) {
  const ar=locale==="ar", router=useRouter();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [form,setForm]=useState({title:"",objective:"awareness",budget:50000,city:"Riyadh",audience:"",startsOn:"",endsOn:""});
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setStatus(ar ? "جارٍ حفظ الحملة…" : "Saving your campaign…");
    try {
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, startsOn: form.startsOn || undefined, endsOn: form.endsOn || undefined, audience: form.audience.split(/[,،]/).map(value => value.trim()).filter(Boolean) }),
      });
      if (!response.ok) {
        const authError = response.status === 401 || response.status === 403;
        setStatus(authError
          ? (ar ? "سجّل الدخول بحساب راعٍ لإنشاء حملة." : "Sign in as a sponsor to create a campaign.")
          : (ar ? "تعذّر حفظ الحملة. راجع البيانات وحاول مرة أخرى." : "Could not save the campaign. Check your inputs and try again."));
        return;
      }
      const { data } = await response.json();
      const query = new URLSearchParams({
        campaignId: data.id, budget: String(form.budget), objective: form.objective,
        city: form.city, audience: form.audience,
      });
      router.push(`/${locale}/planner?${query}`);
    } catch {
      setStatus(ar ? "تعذّر الاتصال. راجع حملاتك قبل إعادة المحاولة." : "Connection failed. Check your campaigns before retrying.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return <form className="form-card panel" onSubmit={submit}>
    <div className="form-grid">
      <label className="field span-2"><span>{ar?"اسم الحملة":"Campaign name"}</span><input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder={ar?"مثال: إطلاق منتج الأمن السيبراني":"e.g. Cybersecurity product launch"}/></label>
      <label className="field"><span>{ar?"الهدف":"Objective"}</span><select value={form.objective} onChange={e=>setForm({...form,objective:e.target.value})}><option value="awareness">{ar?"وعي بالعلامة":"Brand awareness"}</option><option value="leads">{ar?"عملاء محتملون":"Lead generation"}</option><option value="thought_leadership">{ar?"قيادة فكرية":"Thought leadership"}</option><option value="launch">{ar?"إطلاق منتج":"Product launch"}</option></select></label>
      <label className="field"><span>{ar?"الميزانية":"Budget"}</span><div className="money-input"><input type="number" min="1000" value={form.budget} onChange={e=>setForm({...form,budget:Number(e.target.value)})}/><b>SAR</b></div></label>
      <label className="field"><span>{ar?"المدينة":"City"}</span><select value={form.city} onChange={e=>setForm({...form,city:e.target.value})}><option>Riyadh</option><option>Jeddah</option><option>Dammam</option><option>Khobar</option><option>Makkah</option><option>Madinah</option><option>Tabuk</option></select></label>
      <label className="field"><span>{ar?"الجمهور المستهدف":"Target audience"}</span><input value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})} placeholder="CIO, CISO, Founders"/></label>
    </div>
      <div className="form-grid">
        <label className="field"><span>{ar ? "بداية الحملة (اختياري)" : "Campaign starts (optional)"}</span><input type="date" value={form.startsOn} onChange={event => setForm({ ...form, startsOn: event.target.value })} /></label>
        <label className="field"><span>{ar ? "نهاية الحملة (اختياري)" : "Campaign ends (optional)"}</span><input type="date" min={form.startsOn || undefined} value={form.endsOn} onChange={event => setForm({ ...form, endsOn: event.target.value })} /></label>
      </div>
    <div className="form-footer"><span className="form-status" role="status">{status}</span><button className="button button-primary" type="submit" disabled={busy}>{ar?"إنشاء وتحليل الفرص":"Create & find matches"}</button></div>
  </form>
}
