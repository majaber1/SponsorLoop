import { isLocale } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { DisputesCenter } from "./disputes-center";

export const metadata = { title: "Disputes — SponsorLoop" };

export default async function DisputesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/sign-in`);

  return <DisputesCenter locale={locale} />;
}
