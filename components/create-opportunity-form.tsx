"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale, OpportunityCategory } from "@/lib/types";

export function CreateOpportunityForm({ locale, live = false }: { locale: Locale; live?: boolean }) {
  const ar=locale==="ar", router=useRouter(); const [status,setStatus]=useState("");
  const [busy, setBusy] = useState(false);
  const publishing = useRef(false);
  const [form,setForm]=useState({titleAr:"",titleEn:"",descriptionAr:"",descriptionEn:"",category:(live ? "creators" : "events") as OpportunityCategory,city:"Riyadh",startingPrice:25000,estimatedReach:20000,audience:"",formats:""});
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (publishing.current) return;
    publishing.current = true;
    setBusy(true);
    setStatus(ar ? "جارٍ النشر…" : "Publishing…");
    const toList = (text: string) => text.split(/[,،]/).map(value => value.trim()).filter(Boolean);
    try {
      const response = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...form, titleAr: form.titleAr.trim() || form.titleEn.trim(), titleEn: form.titleEn.trim() || form.titleAr.trim(),
          audience: toList(form.audience), formats: toList(form.formats),
        }),
      });
      if (!response.ok) {
        setStatus(ar ? "تعذّر النشر. راجع البيانات وتأكد من تسجيل الدخول بحساب صاحب فرصة." : "Could not publish. Check your inputs and sign in as an opportunity owner.");
        return;
      }
      const { data } = await response.json();
      router.push(`/${locale}/opportunities/${data.id}`);
    } catch {
      setStatus(ar ? "تعذّر الاتصال. راجع فرصك قبل إعادة المحاولة." : "Connection failed. Check your opportunities before retrying.");
    } finally {
      publishing.current = false;
      setBusy(false);
    }
  }
  return <form className="form-card panel" onSubmit={submit}><div className="form-grid">
    <label className="field"><span>{ar?"العنوان بالعربية":"Arabic title"}</span><input dir="rtl" required={ar} minLength={3} value={form.titleAr} onChange={e=>setForm({...form,titleAr:e.target.value})}/></label>
    <label className="field"><span>{ar?"العنوان بالإنجليزية":"English title"}</span><input dir="ltr" required={!ar} minLength={3} value={form.titleEn} onChange={e=>setForm({...form,titleEn:e.target.value})}/></label>
    <label className="field span-2"><span>{ar?"الوصف بالعربية":"Arabic description"}</span><textarea dir="rtl" value={form.descriptionAr} onChange={e=>setForm({...form,descriptionAr:e.target.value})}/></label>
    <label className="field span-2"><span>{ar?"الوصف بالإنجليزية":"English description"}</span><textarea dir="ltr" value={form.descriptionEn} onChange={e=>setForm({...form,descriptionEn:e.target.value})}/></label>
    <label className="field"><span>{ar?"الفئة":"Category"}</span><select value={form.category} onChange={e=>setForm({...form,category:e.target.value as OpportunityCategory})}><option value="events">Events</option><option value="creators">Creators</option><option value="podcasts">Podcasts</option><option value="sports">Sports</option><option value="athletes">Athletes</option><option value="hackathons">Hackathons</option><option value="clubs">Clubs</option><option value="digital">Digital</option><option value="ooh">OOH</option><option value="community">Community</option><option value="gaming">Gaming</option></select></label>
    <label className="field"><span>{ar?"المدينة":"City"}</span><select value={form.city} onChange={e=>setForm({...form,city:e.target.value})}><option>Riyadh</option><option>Jeddah</option><option>Dammam</option><option>Makkah</option><option>Madinah</option><option>Khobar</option><option>Tabuk</option></select></label>
    <label className="field"><span>{ar?"السعر الابتدائي":"Starting price"}</span><div className="money-input"><input type="number" min="1" value={form.startingPrice} onChange={e=>setForm({...form,startingPrice:Number(e.target.value)})}/><b>SAR</b></div></label>
    <label className="field"><span>{ar?"الوصول التقديري":"Estimated reach"}</span><input type="number" min="0" value={form.estimatedReach} onChange={e=>setForm({...form,estimatedReach:Number(e.target.value)})}/></label>
    <label className="field"><span>{ar?"شرائح الجمهور":"Audience segments"}</span><input value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})} placeholder="CIO, Students, Families"/></label>
    <label className="field"><span>{ar?"كيف يظهر الراعي؟":"How will the sponsor appear?"}</span><input value={form.formats} onChange={e=>setForm({...form,formats:e.target.value})} placeholder={ar ? "مثال: ذكر اسم الراعي، شعار على الشاشة" : "e.g. spoken mention, logo on screen"}/></label>
  </div><div className="form-footer"><span className="form-status" role="status">{status}</span><button className="button button-primary" type="submit" disabled={busy}>{live ? (ar ? "انشر بثّك للرعاية" : "List your stream") : (ar ? "انشر للرعاية" : "Publish sponsorship listing")}</button></div></form>
}
