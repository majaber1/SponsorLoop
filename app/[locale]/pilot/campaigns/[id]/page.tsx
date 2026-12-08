import { isLocale } from "@/lib/i18n";
import { PilotCampaignDetail } from "@/components/pilot-campaign-detail";

export default async function PilotCampaignPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  return (
    <div className="page-section">
      <div className="container">
        <a href={`/${locale}/pilot/campaigns/new`} className="back-link" style={{ marginBottom: 16, display: "inline-block" }}>
          ← {ar ? "رجوع" : "Back"}
        </a>
        <PilotCampaignDetail campaignId={id} locale={locale} />
      </div>
    </div>
  );
}
