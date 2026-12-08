import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { isLocale, localePath } from "@/lib/i18n";
import { Megaphone, Handshake, Shield, Sparkles, Check } from "@/components/icons";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const ar = locale === "ar";
  const { start } = await searchParams;
  const flow = start === "campaign" || start === "opportunity" ? start : undefined;

  return (
    <section className="auth-section">
      <div className="container auth-layout">
        <div className="auth-copy">
          <span className="eyebrow">
            <Sparkles size={14} /> {ar ? "انضم إلى SponsorLoop" : "Join SponsorLoop"}
          </span>
          <h2>
            {ar
              ? "أنشئ حسابك وابدأ رحلة الرعاية."
              : "Create your account and start your sponsorship journey."}
          </h2>
          <p>
            {ar
              ? "سواء كنت علامة تجارية تبحث عن فرص رعاية، أو صانع محتوى يبحث عن رعاة — منصتنا تربطك بالشريك المناسب."
              : "Whether you're a brand looking for sponsorship opportunities, or a creator looking for sponsors — our platform connects you with the right partner."}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: ".9rem", color: "var(--ink-2)" }}>
              <Check size={18} style={{ color: "var(--green)" }} />
              {ar ? "وكلاء رقميون يعملون لصالحك" : "AI agents that work for you"}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: ".9rem", color: "var(--ink-2)" }}>
              <Shield size={18} style={{ color: "var(--green)" }} />
              {ar ? "خصوصية كاملة وحماية للعلامة" : "Full privacy and brand protection"}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: ".9rem", color: "var(--ink-2)" }}>
              <Megaphone size={18} style={{ color: "var(--green)" }} />
              {ar ? "ابدأ مجاناً بدون التزام" : "Start free with no commitment"}
            </div>
          </div>
        </div>
        <div>
          {!flow && (
            <div className="role-choice" style={{ marginBottom: 20 }}>
              <Link
                href={localePath(locale, "auth/register/sponsor")}
                className="role-card"
              >
                <div className="role-icon role-icon-sponsor"><Megaphone size={24} /></div>
                <h3>{ar ? "أنا راعٍ" : "I'm a sponsor"}</h3>
                <p>{ar ? "أبحث عن فرص لرعاية محتوى أو فعاليات" : "Looking for content or events to sponsor"}</p>
              </Link>
              <Link
                href={localePath(locale, "auth/register/creator")}
                className="role-card"
              >
                <div className="role-icon role-icon-creator"><Handshake size={24} /></div>
                <h3>{ar ? "أبحث عن راعٍ" : "I'm seeking sponsors"}</h3>
                <p>{ar ? "عندي محتوى أو فعالية وأبحث عن رعاة" : "I have content or events and need sponsors"}</p>
              </Link>
            </div>
          )}
          {flow && (
            <>
              <div style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                {flow === "campaign" ? <Megaphone size={18} style={{ color: "var(--gold)" }} /> : <Handshake size={18} style={{ color: "var(--green)" }} />}
                <span style={{ fontSize: ".85rem", fontWeight: 700, color: "var(--ink-2)" }}>
                  {flow === "campaign"
                    ? (ar ? "تسجيل كراعٍ" : "Registering as sponsor")
                    : (ar ? "تسجيل كصاحب فرصة" : "Registering as opportunity owner")}
                </span>
                <Link
                  href={localePath(locale, "auth/sign-up")}
                  style={{ marginInlineStart: "auto", fontSize: ".8rem", color: "var(--green)", fontWeight: 700 }}
                >
                  {ar ? "تغيير" : "Change"}
                </Link>
              </div>
              <AuthForm locale={locale} mode="sign-up" flow={flow} />
            </>
          )}
          <p className="auth-switch">
            {ar ? "لديك حساب؟" : "Already registered?"}{" "}
            <Link href={localePath(locale, "auth/sign-in") + (flow ? `?start=${flow}` : "")}>
              {ar ? "دخول" : "Sign in"}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
