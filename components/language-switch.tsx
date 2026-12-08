"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "./icons";
import type { Locale } from "@/lib/types";

export function LanguageSwitch({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const other = locale === "ar" ? "en" : "ar";
  const href = pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`);

  return (
    <Link className="icon-button" href={href} hrefLang={other} lang={other}
      aria-label={other === "ar" ? "التبديل إلى العربية" : "Switch to English"}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!window.location.search && !window.location.hash) return;
        event.preventDefault();
        window.location.assign(href + window.location.search + window.location.hash);
      }}>
      <Globe size={18} />{other === "ar" ? "عربي" : "EN"}
    </Link>
  );
}
