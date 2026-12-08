import { isLocale } from "@/lib/i18n";
import { PilotDealRoom } from "@/components/pilot-deal-room";

export default async function PilotDealPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  return (
    <div className="page-section">
      <div className="container">
        <a href={`/${locale}/pilot/campaigns`} className="back-link" style={{ marginBottom: 16, display: "inline-block" }}>
          ← {ar ? "رجوع" : "Back"}
        </a>
        <PilotDealRoom dealId={id} locale={locale} />
      </div>
    </div>
  );
}
