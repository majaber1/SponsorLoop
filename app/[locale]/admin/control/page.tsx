import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { isLocale, localePath } from "@/lib/i18n";
import { ControlCenter } from "./control-center";

export default async function ControlCenterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(localePath(locale, "auth/sign-in"));
  if (session.role !== "admin") redirect(localePath(locale, "dashboard"));
  return (
    <section className="page-section">
      <div className="container">
        <ControlCenter locale={locale} />
      </div>
    </section>
  );
}
