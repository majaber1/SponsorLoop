import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "SponsorLoop | Sponsorship & Advertising Marketplace",
  description: "Saudi-first bilingual sponsorship and advertising marketplace with explainable AI matching."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
