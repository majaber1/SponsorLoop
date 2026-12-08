import { isLocale } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { PipelineView } from "./pipeline-view";
import { PIPELINE_STAGES } from "@/lib/pipeline";

export const metadata = { title: "Commercial Pipeline — SponsorLoop" };

export default async function PipelinePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/sign-in`);

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-title">
          <span className="eyebrow">CRM</span>
          <h1>{locale === "ar" ? "أنبوب المبيعات التجاري" : "Commercial Pipeline"}</h1>
          <p>
            {locale === "ar"
              ? "تتبع كل فرصة رعاية من الاكتشاف إلى التجديد عبر 12 مرحلة"
              : "Track every sponsorship opportunity from discovery to renewal across 12 stages"}
          </p>
        </div>
        <PipelineView locale={locale} stages={[...PIPELINE_STAGES]} />
      </div>
    </section>
  );
}
