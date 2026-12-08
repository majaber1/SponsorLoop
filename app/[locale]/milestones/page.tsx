import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { isLocale, localePath } from "@/lib/i18n";
import { MilestonesCenter } from "./milestones-center";

export const metadata = { title: "Payment Milestones — SponsorLoop" };

export default async function MilestonesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(localePath(locale, "auth/sign-in"));
  return (
    <section className="page-section">
      <div className="container">
        <MilestonesCenter locale={locale} />
      </div>
    </section>
  );
}
