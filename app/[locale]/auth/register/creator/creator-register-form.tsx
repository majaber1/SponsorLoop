"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { localePath } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type Step = 1 | 2 | 3;

export function CreatorRegisterForm({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    contentType: "",
    primaryPlatform: "",
    followerRange: "",
    demographics: "",
    topCities: "",
    link1: "",
    link2: "",
    link3: "",
  });

  const set = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const canNext = (s: Step): boolean => {
    if (s === 1) return form.name.length >= 2 && form.email.includes("@") && form.password.length >= 8 && form.password === form.confirmPassword && form.contentType.length > 0 && form.primaryPlatform.length > 0;
    return true;
  };

  const submit = async () => {
    setError("");
    setLoading(true);
    const portfolioLinks = [form.link1, form.link2, form.link3].filter(Boolean);
    try {
      const r = await fetch("/api/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "creator",
          name: form.name,
          email: form.email,
          password: form.password,
          contentType: form.contentType,
          primaryPlatform: form.primaryPlatform,
          followerRange: form.followerRange || undefined,
          demographics: form.demographics || undefined,
          topCities: form.topCities || undefined,
          portfolioLinks: portfolioLinks.length > 0 ? portfolioLinks : undefined,
          locale,
        }),
      });
      const j = await r.json();
      if (r.ok) {
        router.push(`/${locale}/dashboard/creator`);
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

  const contentTypes = [
    { value: "streaming", en: "Live Streaming", ar: "بث مباشر" },
    { value: "youtube", en: "YouTube", ar: "يوتيوب" },
    { value: "podcast", en: "Podcast", ar: "بودكاست" },
    { value: "social_media", en: "Social Media", ar: "وسائل التواصل" },
    { value: "blog", en: "Blog / Written", ar: "مدونة / محتوى مكتوب" },
    { value: "events", en: "Events & Meetups", ar: "فعاليات ولقاءات" },
    { value: "esports", en: "Esports / Gaming", ar: "الرياضات الإلكترونية" },
    { value: "other", en: "Other", ar: "أخرى" },
  ];

  const platforms = [
    { value: "youtube", en: "YouTube", ar: "يوتيوب" },
    { value: "twitch", en: "Twitch", ar: "تويتش" },
    { value: "tiktok", en: "TikTok", ar: "تيك توك" },
    { value: "instagram", en: "Instagram", ar: "إنستغرام" },
    { value: "x", en: "X (Twitter)", ar: "إكس (تويتر)" },
    { value: "snapchat", en: "Snapchat", ar: "سناب شات" },
    { value: "spotify", en: "Spotify", ar: "سبوتيفاي" },
    { value: "other", en: "Other", ar: "أخرى" },
  ];

  const followerRanges = [
    { value: "nano", en: "1K–10K (Nano)", ar: "١٬٠٠٠–١٠٬٠٠٠ (نانو)" },
    { value: "micro", en: "10K–50K (Micro)", ar: "١٠٬٠٠٠–٥٠٬٠٠٠ (مايكرو)" },
    { value: "mid", en: "50K–200K (Mid-tier)", ar: "٥٠٬٠٠٠–٢٠٠٬٠٠٠ (متوسط)" },
    { value: "macro", en: "200K–1M (Macro)", ar: "٢٠٠٬٠٠٠–١ مليون (ماكرو)" },
    { value: "mega", en: "1M+ (Mega)", ar: "١ مليون+ (ميجا)" },
  ];

  const stepLabels = [
    { en: "Personal Info", ar: "المعلومات الشخصية" },
    { en: "Audience", ar: "الجمهور" },
    { en: "Portfolio", ar: "الأعمال" },
  ];

  return (
    <div className="auth-card panel">
      <div className="auth-brand">
        <span className="brand-mark"><span>S</span></span>
        <div>
          <strong>SponsorLoop</strong>
          <small>{ar ? "تسجيل كصانع محتوى" : "Creator Registration"}</small>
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
            <span>{ar ? "الاسم" : "Name"} *</span>
            <input required value={form.name} onChange={e => set("name", e.target.value)} />
          </label>
          <label className="field">
            <span>{ar ? "البريد الإلكتروني" : "Email"} *</span>
            <input type="email" required value={form.email} onChange={e => set("email", e.target.value)} />
          </label>
          <label className="field">
            <span>{ar ? "نوع المحتوى" : "Content Type"} *</span>
            <select value={form.contentType} onChange={e => set("contentType", e.target.value)}>
              <option value="">{ar ? "اختر نوع المحتوى" : "Select content type"}</option>
              {contentTypes.map(c => <option key={c.value} value={c.value}>{ar ? c.ar : c.en}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{ar ? "المنصة الرئيسية" : "Primary Platform"} *</span>
            <select value={form.primaryPlatform} onChange={e => set("primaryPlatform", e.target.value)}>
              <option value="">{ar ? "اختر المنصة" : "Select platform"}</option>
              {platforms.map(p => <option key={p.value} value={p.value}>{ar ? p.ar : p.en}</option>)}
            </select>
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

      {step === 2 && (
        <>
          <label className="field">
            <span>{ar ? "حجم المتابعين" : "Follower Range"}</span>
            <select value={form.followerRange} onChange={e => set("followerRange", e.target.value)}>
              <option value="">{ar ? "اختر النطاق" : "Select range"}</option>
              {followerRanges.map(f => <option key={f.value} value={f.value}>{ar ? f.ar : f.en}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{ar ? "الفئة العمرية للجمهور" : "Audience Demographics"}</span>
            <input value={form.demographics} onChange={e => set("demographics", e.target.value)} placeholder={ar ? "مثال: 18-34 سنة، ذكور بشكل أساسي" : "e.g. 18-34, mostly male"} />
          </label>
          <label className="field">
            <span>{ar ? "أبرز المدن" : "Top Cities"}</span>
            <input value={form.topCities} onChange={e => set("topCities", e.target.value)} placeholder={ar ? "الرياض، جدة، الدمام" : "Riyadh, Jeddah, Dammam"} />
          </label>
          <div style={{ padding: 16, background: "var(--green-3)", borderRadius: 14, fontSize: 13, lineHeight: 1.7, color: "var(--ink-2)" }}>
            <strong style={{ color: "var(--green)" }}>{ar ? "لماذا هذه المعلومات؟" : "Why this information?"}</strong>
            <p style={{ margin: "6px 0 0" }}>
              {ar
                ? "تساعدنا بيانات الجمهور في مطابقتك مع أفضل الرعاة المناسبين لمحتواك. كل البيانات تبقى خاصة حتى تقرر نشرها."
                : "Audience data helps us match you with the best sponsors for your content. All data stays private until you choose to publish it."}
            </p>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, lineHeight: 1.7 }}>
            {ar
              ? "أضف روابط لأعمالك السابقة أو حساباتك على المنصات (اختياري). يساعد هذا الرعاة على فهم أسلوب محتواك."
              : "Add links to your past work or platform profiles (optional). This helps sponsors understand your content style."}
          </p>
          <label className="field">
            <span>{ar ? "رابط 1" : "Link 1"}</span>
            <input type="url" value={form.link1} onChange={e => set("link1", e.target.value)} placeholder="https://" />
          </label>
          <label className="field">
            <span>{ar ? "رابط 2" : "Link 2"}</span>
            <input type="url" value={form.link2} onChange={e => set("link2", e.target.value)} placeholder="https://" />
          </label>
          <label className="field">
            <span>{ar ? "رابط 3" : "Link 3"}</span>
            <input type="url" value={form.link3} onChange={e => set("link3", e.target.value)} placeholder="https://" />
          </label>
          <div style={{ padding: 16, background: "var(--green-3)", borderRadius: 14, fontSize: 13, lineHeight: 1.7, color: "var(--ink-2)" }}>
            <strong style={{ color: "var(--green)" }}>{ar ? "ماذا بعد التسجيل؟" : "What happens next?"}</strong>
            <ul style={{ margin: "8px 0 0", paddingInlineStart: "1.4rem" }}>
              <li>{ar ? "ملفك الشخصي يبقى خاصًا حتى تنشره" : "Your profile stays private until you publish it"}</li>
              <li>{ar ? "الذكاء الاصطناعي يبدأ بالبحث عن فرص رعاية تناسبك" : "AI starts finding sponsorship opportunities that fit you"}</li>
              <li>{ar ? "ستصلك اقتراحات ذكية مبنية على محتواك وجمهورك" : "You'll receive smart suggestions based on your content and audience"}</li>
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
