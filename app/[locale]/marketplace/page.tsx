import { MarketplaceClient } from "@/components/marketplace-client";
import { isLocale } from "@/lib/i18n";
import { getFavorites, listOpportunities } from "@/lib/repository";
import { databaseEnabled } from "@/lib/db";

export default async function MarketplacePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) return null;
  const ar = raw === "ar";
  const [items, favorites] = await Promise.all([listOpportunities(), getFavorites()]);

  let activeDealCount = 0;
  if (databaseEnabled) {
    try {
      const { getPipelineSummary } = await import("@/lib/pipeline");
      const summary = await getPipelineSummary();
      activeDealCount = Object.values(summary).reduce((s, n) => s + n, 0);
    } catch { /* DB may not be available */ }
  }

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-title">
          <span className="eyebrow">Marketplace</span>
          <h1>
            {ar
              ? "كل فرص الرعاية والإعلان في مكان واحد"
              : "Sponsorship and advertising inventory in one place"}
          </h1>
          <p>
            {ar
              ? "اكتشف، قارن وابدأ الصفقة مباشرة. الأسعار والوصول وحالة التحقق ظاهرة قبل التواصل."
              : "Discover, compare and start a deal directly. Pricing, reach and verification status are visible upfront."}
          </p>
          {activeDealCount > 0 && (
            <p style={{ fontSize: ".88rem", color: "var(--green)", fontWeight: 600, marginTop: 8 }}>
              {ar
                ? `${activeDealCount} صفقة نشطة في خط الأنابيب`
                : `${activeDealCount} active deals in pipeline`}
            </p>
          )}
        </div>
        <MarketplaceClient locale={raw} items={items} favorites={favorites} />
      </div>
    </section>
  );
}
