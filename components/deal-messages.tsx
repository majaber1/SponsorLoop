"use client";

import { useEffect, useRef, useState } from "react";
import type { DealMessage, Locale } from "@/lib/types";
import { MessageCircle, Send } from "./icons";

export function DealMessages({ locale, dealId }: { locale: Locale; dealId: string }) {
  const ar = locale === "ar";
  const [messages, setMessages] = useState<DealMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const submitting = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/deals/${dealId}/messages`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error("Unable to load deal replies");
        return response.json();
      })
      .then(result => setMessages(result.data ?? []))
      .catch(() => {
        if (!controller.signal.aborted) setError(ar ? "تعذّر تحميل الردود." : "Could not load replies.");
      });
    return () => controller.abort();
  }, [dealId, ar]);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || submitting.current) return;
    submitting.current = true;
    setSending(true);
    setError("");
    try {
      const response = await fetch(`/api/deals/${dealId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (!response.ok) throw new Error("Unable to send reply");
      const { data } = await response.json();
      setMessages(previous => [data, ...previous]);
      setText("");
    } catch {
      setError(ar ? "تعذّر إرسال الرد." : "Could not send the reply.");
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }

  return (
    <div className="deal-messages-section">
      <div className="panel-head">
        <div>
          <strong><MessageCircle size={16} /> {ar ? "الردود على العرض" : "Offer replies"}</strong>
          <small>{ar ? "التواصل داخل الصفقة" : "In-deal communication"}</small>
        </div>
      </div>
      <form className="msg-compose" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={ar ? "اكتب رسالة..." : "Type a message..."}
          aria-label={ar ? "رد على العرض" : "Reply to the offer"} maxLength={5000}
        />
        <button className="button button-primary compact" type="submit" aria-label={ar ? "أرسل الرد" : "Send reply"} disabled={sending || !text.trim()}>
          <Send size={16} />
        </button>
      </form>
      {error && <p role="alert" className="error-text">{error}</p>}
      <div className="msg-list">
        {messages.map((m) => (
          <div key={m.id} className={`msg-item msg-${m.senderRole}`}>
            <div className="msg-meta">
              <strong>{m.senderName}</strong>
              <small>{new Date(m.createdAt).toLocaleDateString(ar ? "ar-SA" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</small>
            </div>
            <p>{m.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
