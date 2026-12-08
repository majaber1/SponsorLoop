import { isLocale } from "@/lib/i18n";
import { SponsorRegisterForm } from "./sponsor-register-form";

export const metadata = { title: "Sponsor Registration — SponsorLoop" };

export default async function SponsorRegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";

  return (
    <section className="auth-section">
      <div className="container auth-layout">
        <div className="auth-copy">
          <span className="eyebrow">{ar ? "للعلامات التجارية والرعاة" : "For Brands & Sponsors"}</span>
          <h2>{ar ? "ابدأ رحلتك في الرعاية الذكية" : "Start your smart sponsorship journey"}</h2>
          <p>{ar ? "أنشئ حسابك وابدأ باكتشاف أفضل فرص الرعاية المناسبة لعلامتك التجارية. الذكاء الاصطناعي يعمل لصالحك على مدار الساعة." : "Create your account and start discovering the best sponsorship opportunities for your brand. AI works around the clock for you."}</p>
        </div>
        <SponsorRegisterForm locale={locale} />
      </div>
    </section>
  );
}
