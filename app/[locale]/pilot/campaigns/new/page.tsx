import { isLocale } from "@/lib/i18n";
import { PilotCampaignForm } from "@/components/pilot-campaign-form";

export default async function NewPilotCampaignPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  return (
    <div className="page-section">
      <div className="narrow">
        <div className="page-title">
          <div className="eyebrow">{ar ? "حملة رعاية" : "Sponsorship campaign"}</div>
          <h1>{ar ? "أنشئ حملة رعاية" : "Create a sponsorship campaign"}</h1>
          <p>{ar ? "حدّد تفاصيل الحملة والمخرجات المطلوبة وادعُ صنّاع المحتوى." : "Set campaign details, deliverables and invite creators."}</p>
        </div>
        <PilotCampaignForm locale={locale} />
      </div>
    </div>
  );
}
