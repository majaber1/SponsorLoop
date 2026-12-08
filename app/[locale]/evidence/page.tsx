import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { isLocale, localePath } from "@/lib/i18n";
import { EvidenceCenter } from "./evidence-center";

export const metadata = { title: "Evidence Center — SponsorLoop" };

export default async function EvidencePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(localePath(locale, "auth/sign-in"));
  return (
    <section className="page-section">
      <div className="container">
        <EvidenceCenter locale={locale} />
      </div>
    </section>
  );
}
