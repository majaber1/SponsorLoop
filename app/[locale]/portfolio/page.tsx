import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { isLocale, localePath } from "@/lib/i18n";
import { PortfolioDashboard } from "./portfolio-dashboard";

export const metadata = { title: "Sponsorship Portfolio — SponsorLoop" };

export default async function PortfolioPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(localePath(locale, "auth/sign-in"));
  return (
    <section className="page-section">
      <div className="container">
        <PortfolioDashboard locale={locale} />
      </div>
    </section>
  );
}
