import Link from "next/link";
import { databaseEnabled } from "@/lib/db";
import { dictionary, localePath } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import type { Locale } from "@/lib/types";
import { BarChart, Globe, Shield, Sparkles, User } from "./icons";
import { MobileMenuButton, SignOutButton } from "./mobile-nav";
import { NotificationBell } from "./notification-bell";

export async function AppShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const t = dictionary[locale];
  const session = await getSession();
  const otherLocale: Locale = locale === "ar" ? "en" : "ar";
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container nav-wrap">
          <Link className="brand" href={localePath(locale)}>
            <span className="brand-mark"><span>S</span></span>
            <span><strong>SponsorLoop</strong><small>{t.tagline}</small></span>
          </Link>
          <nav className="main-nav" aria-label="Primary">
            <Link href={localePath(locale)} className="nav-home">{locale === "ar" ? "الرئيسية" : "Home"}</Link>
            <Link href={localePath(locale, "marketplace")} className="nav-public">{locale === "ar" ? "فرص الرعاية" : "Sponsorship Opportunities"}</Link>
            <Link href={localePath(locale, "marketplace")} className="nav-public">{locale === "ar" ? "صنّاع المحتوى" : "Creators"}</Link>
            <Link href={localePath(locale, "planner")} className="nav-app"><Sparkles size={16}/>{t.nav.planner}</Link>
            <Link href={localePath(locale, "deals")} className="nav-app">{t.nav.deals}</Link>
            <Link href={localePath(locale, "creative")} className="nav-app">{t.nav.creative}</Link>
            <Link href={localePath(locale, "evidence")} className="nav-app">{t.nav.evidence}</Link>
            <Link href={localePath(locale, "portfolio")} className="nav-app">{t.nav.portfolio}</Link>
            <Link href={localePath(locale, "analytics")} className="nav-app"><BarChart size={16}/>{locale === "ar" ? "التحليلات" : "Analytics"}</Link>
            <Link href={localePath(locale, "compliance")} className="nav-app">{t.nav.compliance}</Link>
            <Link href={localePath(locale, "pricing")} className="nav-app">{t.nav.pricing}</Link>
          </nav>
          <div className="nav-actions">
            {!databaseEnabled && <span className="demo-badge"><span className="pulse-dot"/>{t.common.demo}</span>}
            <NotificationBell locale={locale} />
            <Link className="icon-button" href={localePath(otherLocale)} aria-label="Switch language"><Globe size={18}/><span>{otherLocale.toUpperCase()}</span></Link>
            {session ? (
              <>
                <Link className="profile-pill" href={localePath(locale, "dashboard")}><span className="avatar">{session.name.slice(0,1)}</span><span>{session.name}</span></Link>
                <SignOutButton locale={locale} />
              </>
            ) : (
              <Link className="button button-ghost compact" href={localePath(locale, "auth/sign-in")}><User size={17}/>{t.common.signIn}</Link>
            )}
            <MobileMenuButton locale={locale} isLoggedIn={!!session} />
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <div className="brand footer-brand"><span className="brand-mark"><span>S</span></span><span><strong>SponsorLoop</strong><small>{t.tagline}</small></span></div>
            <p>{locale === "ar" ? "منصة سعودية تربط العلامات التجارية بأفضل فرص الرعاية والإعلان، من الاكتشاف إلى القياس." : "A Saudi-first marketplace connecting brands with high-fit sponsorship and advertising opportunities, from discovery to measurement."}</p>
          </div>
          <div><strong>{locale === "ar" ? "المنتج" : "Product"}</strong><Link href={localePath(locale,"marketplace")}>{t.nav.marketplace}</Link><Link href={localePath(locale,"planner")}>{t.nav.planner}</Link><Link href={localePath(locale,"creative")}>{t.nav.creative}</Link><Link href={localePath(locale,"evidence")}>{t.nav.evidence}</Link><Link href={localePath(locale,"portfolio")}>{t.nav.portfolio}</Link><Link href={localePath(locale,"agreements")}>{t.nav.agreements}</Link><Link href={localePath(locale,"milestones")}>{t.nav.milestones}</Link><Link href={localePath(locale,"pricing")}>{t.nav.pricing}</Link></div>
          <div><strong>{locale === "ar" ? "الثقة" : "Trust"}</strong><Link href={localePath(locale,"compliance")}><Shield size={15}/>{t.nav.compliance}</Link><Link href={localePath(locale,"disputes")}>{t.nav.disputes}</Link><span>{locale === "ar" ? "تحقق الجهات" : "Organization verification"}</span><span>{locale === "ar" ? "سجل تدقيق" : "Audit trail"}</span></div>
        </div>
        <div className="container footer-bottom"><span>© 2026 SponsorLoop</span><span>{locale === "ar" ? "مصمم للسعودية، قابل للتوسع خليجيًا" : "Built for Saudi Arabia, ready for the GCC"}</span></div>
      </footer>
    </div>
  );
}
