import { isLocale } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { CreatorDashboardClient } from "./creator-dashboard";

export const metadata = { title: "Creator Dashboard — SponsorLoop" };

export default async function CreatorDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/sign-in`);

  return <CreatorDashboardClient locale={locale} userName={session.name} />;
}
