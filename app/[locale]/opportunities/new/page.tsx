import Link from "next/link";
import { CreateOpportunityForm } from "@/components/create-opportunity-form";
import { isLocale, localePath } from "@/lib/i18n";

export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  const live = (await searchParams).kind === "live";
  const path = localePath(locale, "opportunities/new");
  return (
    <section className="page-section">
      <div className="container narrow">
        <div className="page-title">
          <h1>{live ? (ar ? "اعرض بثّك للرعاية" : "Offer your stream for sponsorship") : (ar ? "شو بدك تعرض للرعاية؟" : "What would you like to offer for sponsorship?")}</h1>
          <p>{ar ? "وضّح شو راح يحصل عليه الراعي، وكيف يظهر اسمه، وكم سعر الرعاية." : "Tell sponsors what they get, how their brand appears and what it costs."}</p>
        </div>
        <nav className="publish-kind" aria-label={ar ? "نوع العرض" : "Listing type"}>
          <Link className={`button ${live ? "button-primary" : "button-secondary"}`} aria-current={live ? "page" : undefined} href={path + "?kind=live"}>{ar ? "بث مباشر" : "Live stream"}</Link>
          <Link className={`button ${!live ? "button-primary" : "button-secondary"}`} aria-current={!live ? "page" : undefined} href={path}>{ar ? "محتوى أو فعالية" : "Content or event"}</Link>
        </nav>
        <CreateOpportunityForm key={live ? "live" : "general"} locale={locale} live={live} />
      </div>
    </section>
  );
}
