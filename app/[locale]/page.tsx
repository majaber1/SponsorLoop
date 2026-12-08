import Link from "next/link";
import { databaseEnabled } from "@/lib/db";
import { getSession } from "@/lib/session";
import { OpportunityCard } from "@/components/opportunity-card";
import { Arrow, Handshake, Megaphone, Sparkles, Shield, Chart, Target, Bolt, Check, Users, Globe, Award } from "@/components/icons";
import { isLocale, localePath } from "@/lib/i18n";
import { listOpportunities } from "@/lib/repository";

async function getStats() {
  if (!databaseEnabled) return { opportunities: 0, deals: 0, value: "0" };
  try {
    const { query } = await import("@/lib/db");
    const [opp, deals] = await Promise.all([
      query<{ count: string }>("SELECT count(*) FROM opportunities"),
      query<{ count: string }>("SELECT count(*) FROM deals"),
    ]);
    return {
      opportunities: Number(opp.rows[0]?.count ?? 0),
      deals: Number(deals.rows[0]?.count ?? 0),
      value: "0",
    };
  } catch {
    return { opportunities: 0, deals: 0, value: "0" };
  }
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  const [session, allOpportunities, stats] = await Promise.all([
    getSession().catch(() => null),
    listOpportunities().catch(() => []),
    getStats().catch(() => ({ opportunities: 0, deals: 0, value: "0" })),
  ]);
  const needsAccount = databaseEnabled && !session;
  const sponsorPath = needsAccount ? "auth/sign-up?start=campaign" : "campaigns/new";
  const ownerPath = needsAccount ? "auth/sign-up?start=opportunity" : "opportunities/new";
  const opportunities = allOpportunities.slice(0, 6);

  return (
    <>
      {/* ── Hero ── */}
      <section className="sponsor-hero">
        <div className="container">
          <div className="hero-eyebrow-pill">
            <Sparkles size={14} aria-hidden="true" />
            <span>{ar ? "منصة رعاية ذكية بالكامل" : "AI-Native Sponsorship Platform"}</span>
          </div>
          <div className="sponsor-intro">
            <h1>
              {ar ? (
                <>الرعاية أصبحت<br /><em>أذكى وأسرع.</em></>
              ) : (
                <>Sponsorship,<br /><em>reimagined.</em></>
              )}
            </h1>
            <p>
              {ar
                ? "سوق رعاية ذكي يربط العلامات التجارية بصنّاع المحتوى والفعاليات — مع وكلاء رقميين يعملون على مدار الساعة لاكتشاف الفرص والتفاوض والمتابعة."
                : "An AI-powered sponsorship marketplace connecting brands with creators and events — with autonomous digital agents that discover, negotiate and deliver around the clock."}
            </p>
          </div>

          <h2 className="sponsor-question">{ar ? "كيف تريد أن تبدأ؟" : "How do you want to start?"}</h2>
          <div className="sponsor-paths">
            <Link className="sponsor-path sponsor-path-creator" href={localePath(locale, ownerPath)}>
              <Handshake size={26} aria-hidden="true" />
              <span>
                <strong>{ar ? "أبحث عن راعٍ" : "Find a sponsor"}</strong>
                <small>{ar ? "عندي بث أو محتوى أو فعالية بدي أعرضها للرعاية." : "Offer your stream, content or event for sponsorship."}</small>
              </span>
              <Arrow size={22} aria-hidden="true" />
            </Link>
            <Link className="sponsor-path sponsor-path-brand" href={localePath(locale, sponsorPath)}>
              <Megaphone size={26} aria-hidden="true" />
              <span>
                <strong>{ar ? "أريد أن أرعى" : "I want to sponsor"}</strong>
                <small>{ar ? "عندي ميزانية وبدي أرعى بثًا أو محتوى أو فعالية." : "Use your budget to sponsor a stream, content or event."}</small>
              </span>
              <Arrow size={22} aria-hidden="true" />
            </Link>
          </div>

          {(stats.opportunities > 0 || stats.deals > 0) && (
            <div className="stats-bar">
              <div className="stat-item">
                <strong>{stats.opportunities}</strong>
                <small>{ar ? "فرصة نشطة" : "Active opportunities"}</small>
              </div>
              <div className="stat-item">
                <strong>{stats.deals}</strong>
                <small>{ar ? "صفقة جارية" : "Active deals"}</small>
              </div>
              <div className="stat-item">
                <strong>{ar ? "السعودية" : "Saudi-first"}</strong>
                <small>{ar ? "سوق محلي" : "Local market"}</small>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── AI-Powered Capabilities ── */}
      <section className="section sponsor-section">
        <div className="container">
          <div className="section-head centered" style={{ flexDirection: "column" }}>
            <span className="eyebrow"><Sparkles size={14} /> {ar ? "وكلاء رقميون" : "Digital Agents"}</span>
            <h2>{ar ? "وكلاء رقميون يعملون لصالحك" : "AI agents that work for you"}</h2>
            <p>{ar ? "ثلاثة وكلاء متخصصين يكتشفون الفرص، يتفاوضون على الصفقات، ويتابعون التنفيذ — تلقائياً." : "Three specialized agents discover opportunities, negotiate deals, and ensure delivery — autonomously."}</p>
          </div>
          <div className="ai-features-grid">
            <div className="ai-feature-card">
              <div className="ai-feature-icon"><Target size={24} /></div>
              <h3>{ar ? "الاكتشاف الذكي" : "Smart Discovery"}</h3>
              <p>{ar ? "يبحث الوكيل في السوق عن أفضل الفرص المطابقة لمعاييرك ويقيّمها تلقائياً." : "Scout agent searches the market for opportunities matching your criteria and qualifies them automatically."}</p>
            </div>
            <div className="ai-feature-card">
              <div className="ai-feature-icon accent"><Bolt size={24} /></div>
              <h3>{ar ? "التفاوض والعروض" : "Deals & Negotiation"}</h3>
              <p>{ar ? "يُعد وكيل الصفقات العروض ويتابع المفاوضات ضمن حدود صلاحيات محددة." : "Dealmaker agent prepares proposals and follows up within predefined authority limits."}</p>
            </div>
            <div className="ai-feature-card">
              <div className="ai-feature-icon gold"><Shield size={24} /></div>
              <h3>{ar ? "ضمان التنفيذ" : "Campaign Assurance"}</h3>
              <p>{ar ? "يتحقق وكيل الضمان من تنفيذ كل بند في العقد ويرفع التقارير تلقائياً." : "Assurance agent verifies every contractual deliverable and auto-escalates overdue items."}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Opportunities ── */}
      <section className="section sponsor-section section-tint">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{ar ? "السوق" : "Marketplace"}</span>
              <h2>{ar ? "فرص رعاية مميزة" : "Featured sponsorship opportunities"}</h2>
            </div>
            <Link className="button button-secondary compact" href={localePath(locale, "marketplace")}>
              {ar ? "استكشف الكل" : "Browse all"} <Arrow size={16} />
            </Link>
          </div>
          {opportunities.length ? (
            <div className="opportunity-grid">
              {opportunities.map(item => (
                <OpportunityCard key={item.id} locale={locale} item={item} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Globe size={40} />
              <h3>{ar ? "قريباً" : "Coming soon"}</h3>
              <p>{ar ? "تظهر الفرص هنا عند نشرها." : "Published opportunities appear here."}</p>
            </div>
          )}
        </div>
      </section>

      {/* ── How It Works ── */}
      <section id="how-it-works" className="section sponsor-section">
        <div className="container">
          <div className="section-head centered" style={{ flexDirection: "column" }}>
            <span className="eyebrow">{ar ? "كيف تعمل" : "How it works"}</span>
            <h2>{ar ? "أربع خطوات للنجاح" : "Four steps to success"}</h2>
          </div>
          <div className="journey-grid">
            <div className="journey-card">
              <span>01</span>
              <div className="journey-icon"><Megaphone size={22} /></div>
              <h3>{ar ? "انشر فرصتك" : "List your opportunity"}</h3>
              <p>{ar ? "أنشئ ملفاً لفرصتك مع التفاصيل والأسعار والجمهور المستهدف." : "Create a listing with details, pricing and target audience for your sponsorship opportunity."}</p>
            </div>
            <div className="journey-card">
              <span>02</span>
              <div className="journey-icon"><Sparkles size={22} /></div>
              <h3>{ar ? "المطابقة الذكية" : "AI matching"}</h3>
              <p>{ar ? "وكلاؤنا الرقميون يبحثون عن أفضل تطابق بين الرعاة وأصحاب الفرص." : "Our digital agents find the best match between sponsors and opportunity owners."}</p>
            </div>
            <div className="journey-card">
              <span>03</span>
              <div className="journey-icon"><Handshake size={22} /></div>
              <h3>{ar ? "تفاوض واتفق" : "Negotiate & agree"}</h3>
              <p>{ar ? "تتبع المفاوضات والعروض في غرفة صفقات آمنة حتى التوقيع." : "Track negotiations and proposals in a secure deal room through to agreement."}</p>
            </div>
            <div className="journey-card">
              <span>04</span>
              <div className="journey-icon"><Chart size={22} /></div>
              <h3>{ar ? "نفّذ وقِس" : "Deliver & measure"}</h3>
              <p>{ar ? "تابع التنفيذ مع إثبات التسليم وقياس الأداء الفعلي." : "Track delivery with verified evidence and measure real campaign performance."}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust & Compliance ── */}
      <section className="section sponsor-section section-tint">
        <div className="container">
          <div className="section-head centered" style={{ flexDirection: "column" }}>
            <span className="eyebrow"><Shield size={14} /> {ar ? "الثقة والحوكمة" : "Trust & Governance"}</span>
            <h2>{ar ? "بُنيت على أسس الثقة" : "Built on trust"}</h2>
            <p>{ar ? "نضع الموافقة أولاً، نحمي العلامات التجارية، ونضمن الشفافية المالية في كل صفقة." : "Consent-first, brand-protected, and financially transparent in every deal."}</p>
          </div>
          <div className="trust-grid">
            <div className="trust-card">
              <div className="trust-card-icon"><Check size={22} /></div>
              <h3>{ar ? "الموافقة أولاً" : "Consent-first"}</h3>
              <p>{ar ? "لا تواصل بدون موافقة صريحة. كل رسالة تمر عبر بوابة الموافقة." : "No outreach without explicit consent. Every message goes through the consent gateway."}</p>
            </div>
            <div className="trust-card">
              <div className="trust-card-icon"><Shield size={22} /></div>
              <h3>{ar ? "حماية العلامة" : "Brand protection"}</h3>
              <p>{ar ? "الملفات تبقى خاصة حتى الحصول على موافقة النشر. لا نشر بدون إذن." : "Profiles stay private until publication approval. No public listing without permission."}</p>
            </div>
            <div className="trust-card">
              <div className="trust-card-icon"><Users size={22} /></div>
              <h3>{ar ? "شركاء موثقون" : "Verified partners"}</h3>
              <p>{ar ? "تحقق من المؤسسات عبر السجل التجاري والوثائق الرسمية." : "Corporate verification via commercial registration and official documents."}</p>
            </div>
            <div className="trust-card">
              <div className="trust-card-icon"><Award size={22} /></div>
              <h3>{ar ? "شفافية مالية" : "Financial transparency"}</h3>
              <p>{ar ? "أسعار واضحة ومراحل دفع محددة. لا عمولات مخفية." : "Clear pricing and defined payment milestones. No hidden commissions."}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-panel">
            <div>
              <span className="eyebrow">{ar ? "ابدأ اليوم" : "Get started today"}</span>
              <h2>{ar ? "جاهز لتنمية محفظة الرعاية؟" : "Ready to grow your sponsorship portfolio?"}</h2>
              <p>{ar ? "انضم للسوق واستفد من وكلائنا الرقميين لاكتشاف أفضل الفرص." : "Join the marketplace and let our digital agents discover the best opportunities for you."}</p>
            </div>
            <div className="cta-actions">
              <Link className="button button-light large" href={localePath(locale, ownerPath)}>
                {ar ? "أبحث عن راعٍ" : "Find sponsors"}
              </Link>
              <Link className="button button-outline-light large" href={localePath(locale, sponsorPath)}>
                {ar ? "أريد أن أرعى" : "I want to sponsor"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
