import Link from "next/link";
import { databaseEnabled } from "@/lib/db";
import { getSession } from "@/lib/session";
import { Arrow, Handshake, Megaphone } from "@/components/icons";
import { isLocale, localePath } from "@/lib/i18n";
import { listOpportunities } from "@/lib/repository";
import type { Opportunity } from "@/lib/types";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  const [session, allOpportunities] = await Promise.all([
    getSession().catch(() => null),
    listOpportunities().catch(() => []),
  ]);
  const needsAccount = databaseEnabled && !session;
  const sponsorPath = needsAccount ? "auth/sign-up?start=campaign" : "campaigns/new";
  const ownerPath = needsAccount ? "auth/sign-up?start=opportunity" : "opportunities/new";
  const opportunities = allOpportunities.slice(0, 3);

  return (
    <div className="sl-home">
      {/* ── Hero ── */}
      <section className="sl-hero">
        <div className="sl-hero-inner container">
          <div className="sl-hero-content">
            <h1>
              {ar ? "رعايتك تبدأ هنا" : "Your next sponsorship starts here"}
            </h1>
            <p>
              {ar
                ? "سوق رعاية سعودي يربط صنّاع المحتوى بالعلامات التجارية — اكتشاف، تفاوض، وتنفيذ."
                : "A Saudi sponsorship marketplace connecting creators with brands — discovery, negotiation, and delivery."}
            </p>
            <div className="sl-hero-ctas">
              <Link className="sl-btn sl-btn-lime" href={localePath(locale, ownerPath)}>
                <Handshake size={20} aria-hidden="true" />
                {ar ? "أبحث عن راعٍ" : "Find a sponsor"}
              </Link>
              <Link className="sl-btn sl-btn-outline" href={localePath(locale, sponsorPath)}>
                <Megaphone size={20} aria-hidden="true" />
                {ar ? "أريد أن أرعى" : "I want to sponsor"}
              </Link>
            </div>
          </div>
          <div className="sl-hero-visual">
            <img
              className="sl-hero-img"
              src="/images/hero-creator.webp"
              alt={ar ? "صانع محتوى سعودي في استوديو ألعاب" : "Saudi creator in a gaming studio"}
              width={560}
              height={420}
              loading="eager"
            />
          </div>
        </div>
      </section>

      {/* ── Opportunities ── */}
      <section className="sl-opportunities">
        <div className="container">
          <div className="sl-section-header">
            <div className="sl-accent-bar" aria-hidden="true" />
            <h2>{ar ? "فرص الرعاية" : "Sponsorship Opportunities"}</h2>
          </div>

          <div className="sl-opp-grid">
            {opportunities.length
              ? opportunities.map(item => <OppCard key={item.id} item={item} locale={locale as "ar" | "en"} ar={ar} />)
              : placeholderCards(ar)}
          </div>

          <div className="sl-opp-footer">
            <Link className="sl-btn sl-btn-outline compact" href={localePath(locale, "marketplace")}>
              {ar ? "استكشف الكل" : "Browse all"} <Arrow size={16} />
            </Link>
            <Link className="sl-examples-link" href={localePath(locale, "showcase")}>
              {ar ? "شاهد أمثلة توضيحية" : "View examples"} <Arrow size={14} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function OppCard({ item, locale, ar }: { item: Opportunity; locale: "ar" | "en"; ar: boolean }) {
  return (
    <Link href={localePath(locale, `marketplace/${item.id}`)} className="sl-opp-card">
      <div className={`sl-opp-cover sl-cover-${item.category}`}>
        <span className="sl-opp-type">{ar ? translateType(item.category) : item.category}</span>
      </div>
      <div className="sl-opp-body">
        <h3>{ar ? item.titleAr : item.titleEn}</h3>
        <div className="sl-opp-meta">
          <span className="sl-opp-platform">{item.formats[0] ?? item.category}</span>
          <span className="sl-opp-time">{ar ? "الرياض" : item.city}</span>
        </div>
        <div className="sl-opp-payout">
          {item.startingPrice.toLocaleString(ar ? "ar-SA" : "en-SA")} {ar ? "ريال" : "SAR"}
        </div>
      </div>
    </Link>
  );
}

function translateType(cat: string): string {
  const map: Record<string, string> = {
    gaming: "بث ألعاب",
    streaming: "بث مباشر",
    podcast: "بودكاست",
    podcasts: "بودكاست",
    events: "فعاليات",
    sports: "رياضة",
    digital: "محتوى رقمي",
    community: "مجتمع",
    ooh: "إعلان خارجي",
    creators: "صنّاع محتوى",
    athletes: "رياضيون",
    hackathons: "هاكاثون",
    clubs: "أندية",
  };
  return map[cat?.toLowerCase()] ?? cat;
}

function placeholderCards(ar: boolean) {
  const cards = [
    { type: ar ? "بث ألعاب عربي" : "Arabic Gaming Stream", payout: "١٬٥٠٠", payoutEn: "1,500" },
    { type: ar ? "بودكاست تقني" : "Tech Podcast", payout: "٢٬٠٠٠", payoutEn: "2,000" },
    { type: ar ? "فعالية رياضية" : "Sports Event", payout: "٥٬٠٠٠", payoutEn: "5,000" },
  ];
  return (
    <>
      <p className="sl-example-label">{ar ? "أمثلة على الفرص المتاحة" : "Example opportunities"}</p>
      {cards.map((c, i) => (
        <div key={i} className="sl-opp-card sl-opp-placeholder">
          <div className="sl-opp-cover">
            <span className="sl-opp-type">{c.type}</span>
          </div>
          <div className="sl-opp-body">
            <h3>{c.type}</h3>
            <div className="sl-opp-payout">
              {ar ? c.payout : c.payoutEn} {ar ? "ريال" : "SAR"}
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
