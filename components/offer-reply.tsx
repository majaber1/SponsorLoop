"use client";

import { useState } from "react";
import type { Locale, SponsorshipOfferReply } from "@/lib/types";
import { sponsorshipOfferReplies } from "@/lib/types";

export function OfferReply({ dealId, locale, initial, canReply }: {
  dealId: string;
  locale: Locale;
  initial: SponsorshipOfferReply | null;
  canReply: boolean;
}) {
  const ar = locale === "ar";
  const [reply, setReply] = useState(initial);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);
  const labels = ar
    ? { accepted: "قبول العرض", declined: "رفض العرض", changes_requested: "طلب تعديل" }
    : { accepted: "Accept offer", declined: "Decline offer", changes_requested: "Request changes" };
  const statuses = ar
    ? { accepted: "وافق صاحب الفرصة على العرض", declined: "رفض صاحب الفرصة العرض", changes_requested: "طلب صاحب الفرصة تعديل العرض" }
    : { accepted: "The opportunity owner accepted", declined: "The opportunity owner declined", changes_requested: "The opportunity owner requested changes" };

  async function submit(decision: SponsorshipOfferReply) {
    setSubmitting(true);
    setError(false);
    try {
      const response = await fetch(`/api/deals/${dealId}/offer-reply`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!response.ok) throw new Error("Could not record reply");
      setReply((await response.json()).data);
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="offer-reply">
      <h2>{ar ? "رد صاحب الفرصة" : "Opportunity owner’s decision"}</h2>
      <p role="status">{reply ? statuses[reply] : ar ? "بانتظار الرد على العرض." : "Waiting for a decision."}</p>
      {canReply && !reply && <div className="offer-reply-actions">{sponsorshipOfferReplies.map(decision => (
        <button key={decision} type="button" disabled={submitting} className={`button ${decision === "accepted" ? "button-primary" : "button-secondary"}`} onClick={() => void submit(decision)}>
          {labels[decision]}
        </button>
      ))}</div>}
      {error && <p role="alert" className="error-text">{ar ? "تعذّر حفظ الرد." : "Could not save the decision."}</p>}
    </div>
  );
}
