"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { localePath } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type Step = 1 | 2 | 3;

export function SponsorRegisterForm({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    companyName: "",
    companyNameAr: "",
    industry: "",
    countryCode: "SA",
    city: "",
    website: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    crNumber: "",
    description: "",
    password: "",
    confirmPassword: "",
  });

  const set = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const canNext = (s: Step): boolean => {
    if (s === 1) return form.companyName.length >= 2 && form.industry.length > 0;
    if (s === 2) return form.contactName.length >= 2 && form.contactEmail.includes("@") && form.password.length >= 8 && form.password === form.confirmPassword;
    return true;
  };

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      const r = await fetch("/api/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "sponsor",
          companyName: form.companyName,
          companyNameAr: form.companyNameAr || undefined,
          industry: form.industry,
          countryCode: form.countryCode,
          city: form.city || undefined,
          website: form.website || undefined,
          contactName: form.contactName,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone || undefined,
          crNumber: form.crNumber || undefined,
          description: form.description || undefined,
          password: form.password,
          locale,
        }),
      });
      const j = await r.json();
      if (r.ok) {
        router.push(`/${locale}/dashboard/sponsor`);
        router.refresh();
      } else {
        setError(j.error || (ar ? "حدث خطأ" : "An error occurred"));
      }
    } catch {
      setError(ar ? "خطأ في الاتصال" : "Connection error");
    } finally {
      setLoading(false);
    }
  };

  const industries = [
    { value: "fmcg", en: "FMCG", ar: "السلع الاستهلاكية" },
    { value: "tech", en: "Technology", ar: "التقنية" },
    { value: "finance", en: "Finance & Banking", ar: "المالية والبنوك" },
    { value: "telecom", en: "Telecom", ar: "الاتصالات" },
    { value: "automotive", en: "Automotive", ar: "السيارات" },
    { value: "real_estate", en: "Real Estate", ar: "العقارات" },
    { value: "healthcare", en: "Healthcare", ar: "الرعاية الصحية" },
    { value: "entertainment", en: "Entertainment", ar: "الترفيه" },
    { value: "retail", en: "Retail", ar: "التجزئة" },
    { value: "government", en: "Government", ar: "القطاع الحكومي" },
    { value: "other", en: "Other", ar: "أخرى" },
  ];

  const stepLabels = [
    { en: "Company Info", ar: "معلومات الشركة" },
    { en: "Contact Person", ar: "جهة الاتصال" },
    { en: "Verification", ar: "التحقق" },
  ];

  return (
    <div className="auth-card panel">
      <div className="auth-brand">
        <span className="brand-mark"><span>S</span></span>
        <div>
          <strong>SponsorLoop</strong>
          <small>{ar ? "تسجيل كراعٍ / علامة تجارية" : "Sponsor / Brand Registration"}</small>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {stepLabels.map((s, i) => (
          <div key={i} style={{ flex: 1, textAlign: "center" }}>
            <div style={{
              width: 32, height: 32, borderRadius: "50%", margin: "0 auto 6px",
              display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700,
              background: step > i + 1 ? "var(--green)" : step === i + 1 ? "var(--green)" : "var(--line)",
              color: step >= i + 1 ? "#fff" : "var(--muted)",
            }}>
              {step > i + 1 ? "✓" : i + 1}
            </div>
            <span style={{ fontSize: 10, fontWeight: 600, color: step === i + 1 ? "var(--green)" : "var(--muted)" }}>
              {ar ? s.ar : s.en}
            </span>
          </div>
        ))}
      </div>

      {step === 1 && (
        <>
          <label className="field">
            <span>{ar ? "اسم الشركة (بالإنجليزية)" : "Company Name (English)"} *</span>
            <input required value={form.companyName} onChange={e => set("companyName", e.target.value)} placeholder={ar ? "مثال: شركة الأفق" : "e.g. Horizon Corp"} />
          </label>
          <label className="field">
            <span>{ar ? "اسم الشركة (بالعربية)" : "Company Name (Arabic)"}</span>
            <input value={form.companyNameAr} onChange={e => set("companyNameAr", e.target.value)} dir="rtl" placeholder={ar ? "اختياري" : "Optional"} />
          </label>
          <label className="field">
            <span>{ar ? "القطاع" : "Industry"} *</span>
            <select value={form.industry} onChange={e => set("industry", e.target.value)}>
              <option value="">{ar ? "اختر القطاع" : "Select industry"}</option>
              {industries.map(i => <option key={i.value} value={i.value}>{ar ? i.ar : i.en}</option>)}
            </select>
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <label className="field">
              <span>{ar ? "الدولة" : "Country"}</span>
              <select value={form.countryCode} onChange={e => set("countryCode", e.target.value)}>
                <option value="SA">{ar ? "السعودية" : "Saudi Arabia"}</option>
                <option value="AE">{ar ? "الإمارات" : "UAE"}</option>
                <option value="KW">{ar ? "الكويت" : "Kuwait"}</option>
                <option value="BH">{ar ? "البحرين" : "Bahrain"}</option>
                <option value="QA">{ar ? "قطر" : "Qatar"}</option>
                <option value="OM">{ar ? "عمان" : "Oman"}</option>
              </select>
            </label>
            <label className="field">
              <span>{ar ? "المدينة" : "City"}</span>
              <input value={form.city} onChange={e => set("city", e.target.value)} placeholder={ar ? "الرياض" : "Riyadh"} />
            </label>
          </div>
          <label className="field">
            <span>{ar ? "الموقع الإلكتروني" : "Website"}</span>
            <input type="url" value={form.website} onChange={e => set("website", e.target.value)} placeholder="https://" />
          </label>
        </>
      )}

      {step === 2 && (
        <>
          <label className="field">
            <span>{ar ? "اسم جهة الاتصال" : "Contact Name"} *</span>
            <input required value={form.contactName} onChange={e => set("contactName", e.target.value)} />
          </label>
          <label className="field">
            <span>{ar ? "البريد الإلكتروني" : "Email"} *</span>
            <input type="email" required value={form.contactEmail} onChange={e => set("contactEmail", e.target.value)} />
          </label>
          <label className="field">
            <span>{ar ? "رقم الهاتف" : "Phone"}</span>
            <input type="tel" value={form.contactPhone} onChange={e => set("contactPhone", e.target.value)} placeholder="+966" />
          </label>
          <label className="field">
            <span>{ar ? "كلمة المرور" : "Password"} *</span>
            <input type="password" required minLength={8} value={form.password} onChange={e => set("password", e.target.value)} />
          </label>
          <label className="field">
            <span>{ar ? "تأكيد كلمة المرور" : "Confirm Password"} *</span>
            <input type="password" required value={form.confirmPassword} onChange={e => set("confirmPassword", e.target.value)} />
            {form.confirmPassword && form.password !== form.confirmPassword && (
              <span className="error-text">{ar ? "كلمات المرور غير متطابقة" : "Passwords do not match"}</span>
            )}
          </label>
        </>
      )}

      {step === 3 && (
        <>
          <label className="field">
            <span>{ar ? "رقم السجل التجاري" : "Commercial Registration (CR) Number"}</span>
            <input value={form.crNumber} onChange={e => set("crNumber", e.target.value)} placeholder={ar ? "اختياري — للشركات السعودية" : "Optional — for Saudi companies"} />
          </label>
          <label className="field">
            <span>{ar ? "وصف مختصر عن الشركة" : "Brief company description"}</span>
            <textarea value={form.description} onChange={e => set("description", e.target.value)} rows={3} placeholder={ar ? "ماذا تفعل شركتكم وما أهداف الرعاية؟" : "What does your company do and what are your sponsorship goals?"} />
          </label>
          <div style={{ padding: 16, background: "var(--green-3)", borderRadius: 14, fontSize: 13, lineHeight: 1.7, color: "var(--ink-2)" }}>
            <strong style={{ color: "var(--green)" }}>{ar ? "ماذا بعد التسجيل؟" : "What happens after registration?"}</strong>
            <ul style={{ margin: "8px 0 0", paddingInlineStart: "1.4rem" }}>
              <li>{ar ? "فريقنا يراجع بيانات الشركة" : "Our team reviews your company information"}</li>
              <li>{ar ? "يمكنك البدء بتصفح الفرص فورًا" : "You can start browsing opportunities immediately"}</li>
              <li>{ar ? "الذكاء الاصطناعي يبدأ بتحليل أفضل الفرص لك" : "AI starts analyzing the best opportunities for you"}</li>
            </ul>
          </div>
        </>
      )}

      {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}

      <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
        {step > 1 && (
          <button type="button" className="button button-secondary" onClick={() => setStep((step - 1) as Step)} style={{ flex: 1 }}>
            {ar ? "رجوع" : "Back"}
          </button>
        )}
        {step < 3 ? (
          <button type="button" className="button button-primary" disabled={!canNext(step)} onClick={() => setStep((step + 1) as Step)} style={{ flex: 1 }}>
            {ar ? "التالي" : "Next"}
          </button>
        ) : (
          <button type="button" className="button button-primary" disabled={loading} onClick={submit} style={{ flex: 1 }}>
            {loading ? (ar ? "جارٍ التسجيل..." : "Registering...") : (ar ? "إنشاء الحساب" : "Create Account")}
          </button>
        )}
      </div>

      <p className="auth-switch" style={{ marginTop: 16 }}>
        {ar ? "لديك حساب؟" : "Already have an account?"}{" "}
        <Link href={localePath(locale, "auth/sign-in")}>{ar ? "دخول" : "Sign in"}</Link>
      </p>
    </div>
  );
}
