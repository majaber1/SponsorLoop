"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/types";
import { Handshake } from "./icons";

export function StartDealButton({ locale, opportunityId, amount, campaignId }: {
  locale: Locale;
  opportunityId: string;
  amount: number;
  campaignId?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/deals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ opportunityId, amount, campaignId }),
      });
      if (!response.ok) {
        const errors = {
          401: ar ? "سجّل الدخول أولًا لإرسال عرض." : "Sign in first to send an offer.",
          403: ar ? "حسابك لا يستطيع إرسال عرض لهذه الفرصة." : "Your account cannot send an offer for this opportunity.",
          404: ar ? "الحملة أو الفرصة غير متاحة." : "The campaign or opportunity is unavailable.",
          422: ar ? "يتجاوز السعر ميزانية حملتك." : "The price exceeds your campaign budget.",
        };
        setError(errors[response.status as keyof typeof errors] ?? (ar ? "تعذر إرسال العرض." : "Could not send the offer."));
        return;
      }
      const { data } = await response.json();
      router.push(`/${locale}/deals/${data.id}`);
    } catch {
      setError(ar ? "تعذّر الاتصال. راجع الصفقات قبل إعادة المحاولة." : "Connection failed. Check your deals before retrying.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <div className="deal-cta">
    <button className="button button-primary full" onClick={start} disabled={busy}>
      <Handshake size={18} />{busy ? (ar ? "جارٍ الإرسال…" : "Sending…") : (ar ? "أرسل عرض رعاية" : "Send a sponsorship offer")}
    </button>
    {error && <p className="error-text" role="alert">{error}</p>}
  </div>;
}
