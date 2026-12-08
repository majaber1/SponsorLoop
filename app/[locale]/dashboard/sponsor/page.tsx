import { isLocale } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { SponsorDashboardClient } from "./sponsor-dashboard";

export const metadata = { title: "Sponsor Dashboard — SponsorLoop" };

export default async function SponsorDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/sign-in`);

  return <SponsorDashboardClient locale={locale} userName={session.name} />;
}
