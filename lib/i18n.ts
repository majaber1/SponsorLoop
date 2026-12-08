import type { Locale } from "./types";

export const locales: Locale[] = ["ar", "en"];

export function isLocale(value: string): value is Locale {
  return value === "ar" || value === "en";
}

export const dictionary = {
  ar: {
    brand: "SponsorLoop",
    tagline: "الرعاية والإعلان بقرار أذكى",
    nav: {
      marketplace: "السوق",
      planner: "مخطط AI",
      dashboard: "لوحة التحكم",
      deals: "الصفقات",
      creative: "المواد الإبداعية",
      evidence: "مركز الأدلة",
      portfolio: "المحفظة",
      disputes: "النزاعات",
      milestones: "مراحل الدفع",
      agreements: "الاتفاقيات",
      compliance: "الثقة والامتثال",
      pricing: "الأسعار"
    },
    common: {
      explore: "استكشف الفرص",
      list: "أضف فرصة",
      createCampaign: "أنشئ حملة",
      signIn: "دخول",
      signUp: "إنشاء حساب",
      save: "حفظ",
      startDeal: "ابدأ الصفقة",
      view: "عرض التفاصيل",
      sar: "ر.س",
      from: "ابتداءً من",
      verified: "موثّق",
      reach: "وصول تقديري",
      match: "تطابق",
      continue: "متابعة",
      back: "رجوع",
      demo: "وضع تجريبي"
    },
    pilot: {
      campaignTitle: "أنشئ حملة رعاية",
      campaignDesc: "أنشئ حملة رعاية وادعُ صنّاع محتوى",
      inviteOnly: "بدعوة فقط",
      public: "عامة",
      payout: "المبلغ المتفق عليه",
      streamDate: "تاريخ البث",
      streamTime: "وقت البث",
      deliverables: "المخرجات المطلوبة",
      logoLink: "رابط الشعار",
      mentionScript: "نص الإشارة",
      disclosureInstructions: "تعليمات الإفصاح",
      apply: "تقدّم للحملة",
      channelLink: "رابط القناة",
      proposedTime: "وقت البث المقترح",
      note: "ملاحظة (اختياري)",
      applications: "الطلبات",
      sendOffer: "أرسل العرض",
      acceptOffer: "اقبل العرض",
      declineOffer: "ارفض العرض",
      submitRecording: "أرسل رابط التسجيل",
      recordingUrl: "رابط التسجيل",
      timestamps: "الأوقات المهمة",
      approveEvidence: "اعتمد التسجيل",
      requestCorrection: "اطلب تعديل",
      correctionReason: "سبب التعديل",
      dealRoom: "غرفة الصفقة",
      stages: {
        offer: "عرض",
        accepted: "مقبول",
        awaiting_stream: "بانتظار البث",
        awaiting_evidence_approval: "بانتظار الاعتماد",
        completed: "مكتمل",
        disputed: "متنازع عليه",
        cancelled: "ملغى"
      },
      nextAction: {
        offer_sponsor: "بانتظار قبول صانع المحتوى",
        offer_creator: "لديك عرض رعاية — اقبل أو ارفض",
        accepted_creator: "جهّز البث وأرسل رابط التسجيل بعد الانتهاء",
        awaiting_stream_creator: "أرسل رابط التسجيل والأوقات",
        awaiting_evidence_sponsor: "راجع التسجيل واعتمد أو اطلب تعديل",
        completed: "اكتملت الصفقة بنجاح"
      }
    }
  },
  en: {
    brand: "SponsorLoop",
    tagline: "Smarter sponsorship and advertising decisions",
    nav: {
      marketplace: "Marketplace",
      planner: "AI Planner",
      dashboard: "Dashboard",
      deals: "Deals",
      creative: "Creative",
      evidence: "Evidence",
      portfolio: "Portfolio",
      disputes: "Disputes",
      milestones: "Milestones",
      agreements: "Agreements",
      compliance: "Trust & Compliance",
      pricing: "Pricing"
    },
    common: {
      explore: "Explore opportunities",
      list: "List an opportunity",
      createCampaign: "Create campaign",
      signIn: "Sign in",
      signUp: "Create account",
      save: "Save",
      startDeal: "Start deal",
      view: "View details",
      sar: "SAR",
      from: "From",
      verified: "Verified",
      reach: "Estimated reach",
      match: "match",
      continue: "Continue",
      back: "Back",
      demo: "Demo mode"
    },
    pilot: {
      campaignTitle: "Create a sponsorship campaign",
      campaignDesc: "Create a campaign and invite creators",
      inviteOnly: "Invite only",
      public: "Public",
      payout: "Agreed payout",
      streamDate: "Stream date",
      streamTime: "Stream time",
      deliverables: "Required deliverables",
      logoLink: "Logo link",
      mentionScript: "Mention script",
      disclosureInstructions: "Disclosure instructions",
      apply: "Apply to campaign",
      channelLink: "Channel link",
      proposedTime: "Proposed stream time",
      note: "Note (optional)",
      applications: "Applications",
      sendOffer: "Send offer",
      acceptOffer: "Accept offer",
      declineOffer: "Decline offer",
      submitRecording: "Submit recording link",
      recordingUrl: "Recording URL",
      timestamps: "Key timestamps",
      approveEvidence: "Approve recording",
      requestCorrection: "Request correction",
      correctionReason: "Correction reason",
      dealRoom: "Deal room",
      stages: {
        offer: "Offer",
        accepted: "Accepted",
        awaiting_stream: "Awaiting stream",
        awaiting_evidence_approval: "Awaiting approval",
        completed: "Completed",
        disputed: "Disputed",
        cancelled: "Cancelled"
      },
      nextAction: {
        offer_sponsor: "Waiting for creator to accept",
        offer_creator: "You have a sponsorship offer — accept or decline",
        accepted_creator: "Prepare your stream and submit the recording link after",
        awaiting_stream_creator: "Submit recording URL and timestamps",
        awaiting_evidence_sponsor: "Review the recording and approve or request correction",
        completed: "Deal completed successfully"
      }
    }
  }
} as const;

export function localePath(locale: Locale, path = "") {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `/${locale}${path ? suffix : ""}`;
}
