import Link from "next/link";
import { Check, Arrow, Shield } from "@/components/icons";
import { isLocale, localePath } from "@/lib/i18n";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";

  const plans = [
    {
      name: ar ? "أساسي" : "Starter",
      price: ar ? "0 ر.س" : "0 SAR",
      period: ar ? "مجاناً للأبد" : "Free forever",
      desc: ar ? "ابدأ باستكشاف السوق وأنشئ أولى الفرص" : "Explore the marketplace and create your first listings",
      features: [
        ar ? "استكشاف السوق بالكامل" : "Full marketplace discovery",
        ar ? "إنشاء حملة وفرصة" : "Create campaigns & listings",
        ar ? "غرفة صفقات أساسية" : "Basic deal room",
        ar ? "مطابقة ذكية محدودة" : "Limited AI matching",
      ],
    },
    {
      name: "Pro",
      price: ar ? "990 ر.س" : "990 SAR",
      period: ar ? "شهرياً" : "per month",
      desc: ar ? "للفرق التي تدير حملات رعاية مستمرة" : "For teams running recurring sponsorship programs",
      features: [
        ar ? "كل مميزات الأساسي" : "Everything in Starter",
        ar ? "وكلاء رقميون بالكامل" : "Full AI agent access",
        ar ? "تقارير وتحليلات متقدمة" : "Advanced analytics & reports",
        ar ? "فرق وموافقات" : "Teams & approval workflows",
        ar ? "غرفة صفقات متقدمة" : "Advanced deal room",
        ar ? "أولوية في المطابقة" : "Priority matching",
      ],
      featured: true,
    },
    {
      name: ar ? "مؤسسات" : "Enterprise",
      price: ar ? "حسب الاحتياج" : "Custom",
      period: ar ? "اتصل بنا" : "Contact sales",
      desc: ar ? "للوكالات والجهات الكبيرة التي تحتاج تخصيصاً كاملاً" : "For agencies and large organizations needing full customization",
      features: [
        ar ? "كل مميزات Pro" : "Everything in Pro",
        "SSO / RBAC",
        ar ? "سير موافقات مخصص" : "Custom approval workflows",
        ar ? "تكاملات وواجهات API" : "Integrations & APIs",
        ar ? "مدير حساب مخصص" : "Dedicated account manager",
        ar ? "اتفاقية SLA مخصصة" : "Custom SLA",
      ],
    },
  ];

  const comparisons = [
    { label: ar ? "فرص الرعاية" : "Listings", starter: ar ? "3" : "3", pro: ar ? "غير محدود" : "Unlimited", enterprise: ar ? "غير محدود" : "Unlimited" },
    { label: ar ? "وكلاء رقميون" : "AI agents", starter: "—", pro: <Check size={16} />, enterprise: <Check size={16} /> },
    { label: ar ? "تحليلات" : "Analytics", starter: ar ? "أساسي" : "Basic", pro: ar ? "متقدم" : "Advanced", enterprise: ar ? "مخصص" : "Custom" },
    { label: ar ? "فرق" : "Teams", starter: "—", pro: <Check size={16} />, enterprise: <Check size={16} /> },
    { label: ar ? "API" : "API access", starter: "—", pro: "—", enterprise: <Check size={16} /> },
    { label: ar ? "دعم" : "Support", starter: ar ? "بريد" : "Email", pro: ar ? "أولوية" : "Priority", enterprise: ar ? "مخصص" : "Dedicated" },
  ];

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-title centered">
          <span className="eyebrow">{ar ? "الأسعار" : "Pricing"}</span>
          <h1>{ar ? "ابدأ مجاناً، وادفع عندما تكبر" : "Start free, pay as you grow"}</h1>
          <p>
            {ar
              ? "نموذج الإيراد يجمع الاشتراك مع رسوم نجاح شفافة على الصفقات المغلقة."
              : "Our model combines subscription with a transparent success fee on closed deals."}
          </p>
        </div>

        <div className="pricing-grid">
          {plans.map(plan => (
            <div className={`price-card panel ${plan.featured ? "featured" : ""}`} key={plan.name}>
              {plan.featured && (
                <span className="recommended">{ar ? "الأكثر شيوعاً" : "Most popular"}</span>
              )}
              <h2>{plan.name}</h2>
              <p>{plan.desc}</p>
              <strong className="price">
                {plan.price}
                {plan.period && <span style={{ fontSize: ".5em", fontWeight: 500, color: "var(--muted)", marginInlineStart: 4 }}>{plan.period}</span>}
              </strong>
              <div className="price-features">
                {plan.features.map(f => (
                  <span key={f}><Check size={17} /> {f}</span>
                ))}
              </div>
              <Link
                className={`button full ${plan.featured ? "button-primary" : "button-secondary"}`}
                href={localePath(locale, "auth/sign-up")}
              >
                {plan.price === (ar ? "حسب الاحتياج" : "Custom")
                  ? (ar ? "تواصل معنا" : "Contact sales")
                  : (ar ? "ابدأ الآن" : "Get started")}
              </Link>
            </div>
          ))}
        </div>

        {/* Comparison Table */}
        <div style={{ marginTop: 48 }}>
          <h2 style={{ textAlign: "center", fontSize: "1.5rem", marginBottom: 24 }}>
            {ar ? "مقارنة تفصيلية" : "Detailed comparison"}
          </h2>
          <div className="compare-table-wrap">
            <div className="compare-table" style={{ gridTemplateColumns: "1.5fr 1fr 1fr 1fr" }}>
              <div className="compare-cell compare-label">{ar ? "الميزة" : "Feature"}</div>
              <div className="compare-cell compare-head"><strong>{ar ? "أساسي" : "Starter"}</strong></div>
              <div className="compare-cell compare-head"><strong>Pro</strong></div>
              <div className="compare-cell compare-head"><strong>{ar ? "مؤسسات" : "Enterprise"}</strong></div>
              {comparisons.map(row => (
                <div key={row.label} style={{ display: "contents" }}>
                  <div className="compare-cell compare-label">{row.label}</div>
                  <div className="compare-cell" style={{ justifyContent: "center" }}>{row.starter}</div>
                  <div className="compare-cell" style={{ justifyContent: "center" }}>{row.pro}</div>
                  <div className="compare-cell" style={{ justifyContent: "center" }}>{row.enterprise}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Success Fee & Enterprise CTA */}
        <div className="fee-note panel" style={{ marginTop: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={20} />
            <strong>{ar ? "رسوم النجاح" : "Success fee"}</strong>
          </div>
          <p>
            {ar
              ? "مقترح البداية: 8–10% من قيمة الصفقة المغلقة عبر المنصة. الرقم قابل للتعديل بعد اختبار السوق."
              : "Initial working assumption: 8–10% of deals closed through SponsorLoop, to be validated against market behavior and margins."}
          </p>
        </div>

        <div className="cta-panel" style={{ marginTop: 32 }}>
          <div>
            <span className="eyebrow">{ar ? "مؤسسات" : "Enterprise"}</span>
            <h2>{ar ? "تحتاج حلاً مخصصاً؟" : "Need a custom solution?"}</h2>
            <p>{ar ? "فريقنا جاهز لتصميم حزمة تناسب احتياجاتك." : "Our team is ready to design a package that fits your needs."}</p>
          </div>
          <div className="cta-actions">
            <Link className="button button-light large" href={localePath(locale, "auth/sign-up")}>
              {ar ? "تواصل معنا" : "Contact sales"} <Arrow size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
