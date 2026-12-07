import Link from "next/link";
import { databaseEnabled } from "@/lib/db";
import { getSession } from "@/lib/session";
import { OpportunityCard } from "@/components/opportunity-card";
import { Arrow, Handshake, Megaphone } from "@/components/icons";
import { isLocale, localePath } from "@/lib/i18n";
import { listOpportunities } from "@/lib/repository";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  const [session, allOpportunities] = await Promise.all([getSession(), listOpportunities()]);
  const needsAccount = databaseEnabled && !session;
  const sponsorPath = needsAccount ? "auth/sign-up?start=campaign" : "campaigns/new";
  const ownerPath = needsAccount ? "auth/sign-up?start=opportunity" : "opportunities/new";
  const opportunities = allOpportunities.slice(0, 3);
  return (
    <>
      <section className="sponsor-hero">
        <div className="container">
          <div className="sponsor-intro">
            <h1>{ar ? <>اعرض بثّك للرعاية.<br /><em>أو خلّي علامتك تظهر.</em></> : <>Offer sponsorship.<br /><em>Or put your brand on air.</em></>}</h1>
            <p>{ar ? "سوق للرعاية يجمع العلامات التجارية بصنّاع المحتوى وأصحاب الفعاليات." : "A sponsorship marketplace for brands, creators and event organizers."}</p>
          </div>
          <h2 className="sponsor-question">{ar ? "شو بدك تعمل؟" : "What do you want to do?"}</h2>
          <div className="sponsor-paths">
            <Link className="sponsor-path sponsor-path-creator" href={localePath(locale, ownerPath)}>
              <Handshake size={26} aria-hidden="true" />
              <span><strong>{ar ? "أبحث عن راعٍ" : "Find a sponsor"}</strong>
              <small>{ar ? "عندي بث أو محتوى أو فعالية بدي أعرضها للرعاية." : "Offer your stream, content or event for sponsorship."}</small></span>
              <Arrow size={22} aria-hidden="true" />
            </Link>
            <Link className="sponsor-path sponsor-path-brand" href={localePath(locale, sponsorPath)}>
              <Megaphone size={26} aria-hidden="true" />
              <span><strong>{ar ? "أريد أن أرعى" : "I want to sponsor"}</strong>
              <small>{ar ? "عندي ميزانية وبدي أرعى بثًا أو محتوى أو فعالية." : "Use your budget to sponsor a stream, content or event."}</small></span>
              <Arrow size={22} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      <section className="section sponsor-section">
        <div className="container">
          <div className="section-head">
            <h2>{ar ? "فرص رعاية" : "Sponsorship opportunities"}</h2>
            <Link className="text-link" href={localePath(locale, "marketplace")}>{ar ? "استكشف السوق" : "Explore the marketplace"}</Link>
          </div>
          {opportunities.length ? <div className="opportunity-grid">{opportunities.map(item => <OpportunityCard key={item.id} locale={locale} item={item} />)}</div> :
            <p>{ar ? "تظهر الفرص هنا عند نشرها." : "Published opportunities appear here."}</p>}
        </div>
      </section>
      <section id="how-it-works" className="section sponsor-section section-tint">
        <div className="container">
          <h2>{ar ? "كيف تعمل المنصة؟" : "How it works"}</h2>
          <ol className="sponsor-steps">
            <li>{ar ? "صاحب الفرصة ينشر تفاصيلها وسعرها." : "The opportunity owner publishes the details and price."}</li>
            <li>{ar ? "الراعي ينشئ حملة ويرسل عرضًا." : "The sponsor creates a campaign and makes an offer."}</li>
            <li>{ar ? "يتابع الطرفان العرض والردود في غرفة الصفقة." : "Both parties track the offer and replies in the deal room."}</li>
          </ol>
        </div>
      </section>
    </>
  );
}
