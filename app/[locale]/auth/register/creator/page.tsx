import { isLocale } from "@/lib/i18n";
import { CreatorRegisterForm } from "./creator-register-form";

export const metadata = { title: "Creator Registration — SponsorLoop" };

export default async function CreatorRegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";

  return (
    <section className="auth-section">
      <div className="container auth-layout">
        <div className="auth-copy">
          <span className="eyebrow">{ar ? "لصنّاع المحتوى والبث" : "For Creators & Streamers"}</span>
          <h2>{ar ? "اعرض محتواك للرعاية" : "Offer your content for sponsorship"}</h2>
          <p>{ar ? "أنشئ ملفك الشخصي واستقبل عروض الرعاية من العلامات التجارية الكبرى. النظام يطابقك مع الفرص الأنسب تلقائيًا." : "Create your profile and receive sponsorship offers from top brands. The system automatically matches you with the best-fit opportunities."}</p>
        </div>
        <CreatorRegisterForm locale={locale} />
      </div>
    </section>
  );
}
