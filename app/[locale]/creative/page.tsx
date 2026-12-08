import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { isLocale, localePath } from "@/lib/i18n";
import { CreativeCenter } from "./creative-center";

export const metadata = { title: "Creative Approval Center — SponsorLoop" };

export default async function CreativePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(localePath(locale, "auth/sign-in"));
  return (
    <section className="page-section">
      <div className="container">
        <CreativeCenter locale={locale} />
      </div>
    </section>
  );
}
