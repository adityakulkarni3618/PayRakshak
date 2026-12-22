"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";

// ──────────────────────────────────────────────────────────────
// Lightweight bilingual strings – English & Hindi
// Only covers user-facing static labels (not API data).
// ──────────────────────────────────────────────────────────────

export type Lang = "en" | "hi" | "mr" | "bn";

export const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    // Navigation
    "nav.home":         "Home",
    "nav.dashboard":    "Dashboard",
    "nav.transactions": "Transactions",
    "nav.disputes":     "My Cases",
    "nav.track":        "Track Case",
    "nav.signIn":       "Sign In",
    "nav.signOut":      "Sign Out",

    // Dashboard
    "dash.title":           "Dashboard",
    "dash.reportIssue":     "Report a payment issue",
    "dash.recentCases":     "Recently updated cases",
    "dash.notifications":   "Notifications",
    "dash.recentTxns":      "Recent transactions",
    "dash.noCases":         "No cases yet.",
    "dash.noNotifs":        "Nothing new.",
    "dash.noTxns":          "No transactions yet.",

    // Onboarding
    "onboard.title":     "Get started with PayRakshak",
    "onboard.step1":     "Import your UPI transactions via CSV",
    "onboard.step2":     "Report a payment issue against any transaction",
    "onboard.step3":     "Track your case and respond to queries from the support team",
    "onboard.importBtn": "Import Transactions",
    "onboard.reportBtn": "Report an Issue",
    "onboard.trackBtn":  "Track a Case",

    // Common
    "common.loading":   "Loading…",
    "common.error":     "Something went wrong.",
    "common.noResults": "No results.",
    "common.prev":      "← Previous",
    "common.next":      "Next →",
    "common.signIn":    "Sign In",
    "common.register":  "Create Account",
    "common.cancel":    "Cancel",
    "common.submit":    "Submit",
    "common.save":      "Save",
    "common.close":     "Close",

    // Status labels
    "status.SUCCESS":               "Success",
    "status.FAILED":                "Failed",
    "status.PENDING":               "Pending",
    "status.REVERSED":              "Reversed",
    "status.SUBMITTED":             "Submitted",
    "status.RESOLVED":              "Resolved",
    "status.UNDER_REVIEW":          "Under Review",
    "status.AWAITING_INFORMATION":  "Your Input Needed",
    "status.ESCALATED":             "Escalated",
  },
  hi: {
    // Navigation
    "nav.home":         "होम",
    "nav.dashboard":    "डैशबोर्ड",
    "nav.transactions": "लेन-देन",
    "nav.disputes":     "मेरे मामले",
    "nav.track":        "मामला ट्रैक करें",
    "nav.signIn":       "साइन इन करें",
    "nav.signOut":      "साइन आउट",

    // Dashboard
    "dash.title":           "डैशबोर्ड",
    "dash.reportIssue":     "भुगतान समस्या दर्ज करें",
    "dash.recentCases":     "हाल ही में अपडेट किए गए मामले",
    "dash.notifications":   "सूचनाएं",
    "dash.recentTxns":      "हालिया लेन-देन",
    "dash.noCases":         "अभी कोई मामला नहीं।",
    "dash.noNotifs":        "कोई नई सूचना नहीं।",
    "dash.noTxns":          "अभी कोई लेन-देन नहीं।",

    // Onboarding
    "onboard.title":     "PayRakshak के साथ शुरुआत करें",
    "onboard.step1":     "CSV के ज़रिए अपने UPI लेन-देन आयात करें",
    "onboard.step2":     "किसी भी लेन-देन के खिलाफ भुगतान समस्या दर्ज करें",
    "onboard.step3":     "अपना मामला ट्रैक करें और सपोर्ट टीम के सवालों का जवाब दें",
    "onboard.importBtn": "लेन-देन आयात करें",
    "onboard.reportBtn": "समस्या दर्ज करें",
    "onboard.trackBtn":  "मामला ट्रैक करें",

    // Common
    "common.loading":   "लोड हो रहा है…",
    "common.error":     "कुछ गलत हो गया।",
    "common.noResults": "कोई परिणाम नहीं।",
    "common.prev":      "← पिछला",
    "common.next":      "अगला →",
    "common.signIn":    "साइन इन करें",
    "common.register":  "खाता बनाएं",
    "common.cancel":    "रद्द करें",
    "common.submit":    "जमा करें",
    "common.save":      "सहेजें",
    "common.close":     "बंद करें",

    // Status labels
    "status.SUCCESS":               "सफल",
    "status.FAILED":                "विफल",
    "status.PENDING":               "लंबित",
    "status.REVERSED":              "वापस किया",
    "status.SUBMITTED":             "दर्ज किया",
    "status.RESOLVED":              "हल हुआ",
    "status.UNDER_REVIEW":          "समीक्षाधीन",
    "status.AWAITING_INFORMATION":  "आपकी जानकारी चाहिए",
    "status.ESCALATED":             "आगे भेजा",
  },
  mr: {
    "nav.home": "मुखपृष्ठ",
    "nav.dashboard": "डॅशबोर्ड",
    "nav.transactions": "व्यवहार",
    "nav.disputes": "माझे केस",
    "nav.track": "केस ट्रॅक करा",
    "nav.signIn": "साइन इन",
    "nav.signOut": "साइन आउट",
    "dash.title": "डॅशबोर्ड",
    "dash.reportIssue": "पेमेंट समस्या नोंदवा",
    "dash.recentCases": "अलीकडे अपडेट केलेले केस",
    "dash.notifications": "सूचना",
    "dash.recentTxns": "अलीकडील व्यवहार",
    "dash.noCases": "अद्याप कोणताही केस नाही.",
    "dash.noNotifs": "कोणतीही नवीन सूचना नाही.",
    "dash.noTxns": "अद्याप कोणतेही व्यवहार नाहीत.",
    "onboard.title": "PayRakshak सह सुरुवात करा",
    "onboard.step1": "CSV द्वारे तुमचे UPI व्यवहार आयात करा",
    "onboard.step2": "कोणत्याही व्यवहाराविरोधात समस्या नोंदवा",
    "onboard.step3": "तुमचा केस ट्रॅक करा आणि सपोर्ट टीमच्या प्रश्नांना उत्तर द्या",
    "onboard.importBtn": "व्यवहार आयात करा",
    "onboard.reportBtn": "समस्या नोंदवा",
    "onboard.trackBtn": "केस ट्रॅक करा",
    "common.loading": "लोड होत आहे…",
    "common.error": "काहीतरी चूक झाली.",
    "common.noResults": "कोणतेही परिणाम नाहीत.",
    "common.prev": "← मागील",
    "common.next": "पुढील →",
    "common.signIn": "साइन इन",
    "common.register": "खाते तयार करा",
    "common.cancel": "रद्द करा",
    "common.submit": "सबमिट करा",
    "common.save": "जतन करा",
    "common.close": "बंद करा",
    "status.SUCCESS": "यशस्वी",
    "status.FAILED": "अयशस्वी",
    "status.PENDING": "प्रलंबित",
    "status.REVERSED": "परत केले",
    "status.SUBMITTED": "नोंदवले",
    "status.RESOLVED": "निकाली काढले",
    "status.UNDER_REVIEW": "पुनरावलोकनाधीन",
    "status.AWAITING_INFORMATION": "तुमची माहिती आवश्यक",
    "status.ESCALATED": "पुढे पाठवले",
  },
  bn: {
    "nav.home": "হোম",
    "nav.dashboard": "ড্যাশবোর্ড",
    "nav.transactions": "লেনদেন",
    "nav.disputes": "আমার মামলা",
    "nav.track": "কেস ট্র্যাক করুন",
    "nav.signIn": "সাইন ইন",
    "nav.signOut": "সাইন আউট",
    "dash.title": "ড্যাশবোর্ড",
    "dash.reportIssue": "পেমেন্ট সমস্যা জানান",
    "dash.recentCases": "সাম্প্রতিক আপডেট হওয়া মামলা",
    "dash.notifications": "বিজ্ঞপ্তি",
    "dash.recentTxns": "সাম্প্রতিক লেনদেন",
    "dash.noCases": "এখনও কোনো মামলা নেই।",
    "dash.noNotifs": "নতুন কোনো বিজ্ঞপ্তি নেই।",
    "dash.noTxns": "এখনও কোনো লেনদেন নেই।",
    "onboard.title": "PayRakshak দিয়ে শুরু করুন",
    "onboard.step1": "CSV এর মাধ্যমে আপনার UPI লেনদেন আমদানি করুন",
    "onboard.step2": "যেকোনো লেনদেনের বিরুদ্ধে পেমেন্ট সমস্যা জানান",
    "onboard.step3": "আপনার মামলা ট্র্যাক করুন এবং সাপোর্ট টিমের প্রশ্নের উত্তর দিন",
    "onboard.importBtn": "লেনদেন আমদানি করুন",
    "onboard.reportBtn": "সমস্যা জানান",
    "onboard.trackBtn": "কেস ট্র্যাক করুন",
    "common.loading": "লোড হচ্ছে…",
    "common.error": "কিছু ভুল হয়েছে।",
    "common.noResults": "কোনো ফলাফল নেই।",
    "common.prev": "← পূর্ববর্তী",
    "common.next": "পরবর্তী →",
    "common.signIn": "সাইন ইন",
    "common.register": "অ্যাকাউন্ট তৈরি করুন",
    "common.cancel": "বাতিল করুন",
    "common.submit": "জমা দিন",
    "common.save": "সংরক্ষণ করুন",
    "common.close": "বন্ধ করুন",
    "status.SUCCESS": "সফল",
    "status.FAILED": "ব্যর্থ",
    "status.PENDING": "অমীমাংসিত",
    "status.REVERSED": "ফেরত দেওয়া হয়েছে",
    "status.SUBMITTED": "জমা হয়েছে",
    "status.RESOLVED": "সমাধান হয়েছে",
    "status.UNDER_REVIEW": "পর্যালোচনাধীন",
    "status.AWAITING_INFORMATION": "আপনার তথ্য প্রয়োজন",
    "status.ESCALATED": "উচ্চতর পর্যায়ে পাঠানো হয়েছে",
  },
};

// ──────────────────────────────────────────────────────────────
// Context
// ──────────────────────────────────────────────────────────────
const LangCtx = createContext<{
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}>({
  lang: "en",
  setLang: () => {},
  t: (k) => k,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const stored = localStorage.getItem("pr-lang") as Lang | null;
    if (stored && stored in STRINGS) setLangState(stored);
  }, []);

  function setLang(l: Lang) {
    setLangState(l);
    localStorage.setItem("pr-lang", l);
  }

  function t(key: string): string {
    return STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  }

  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  return useContext(LangCtx);
}

// ──────────────────────────────────────────────────────────────
// Toggle button component
// ──────────────────────────────────────────────────────────────
export function LangToggle() {
  const { lang, setLang } = useLang();
  const order: Lang[] = ["en", "hi", "mr", "bn"];
  const labels: Record<Lang, string> = {
    en: "EN · English",
    hi: "HI · हिन्दी",
    mr: "MR · मराठी",
    bn: "BN · বাংলা",
  };
  const next = order[(order.indexOf(lang) + 1) % order.length];
  return (
    <button
      id="lang-toggle"
      onClick={() => setLang(next)}
      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
      aria-label={`Switch language (current: ${labels[lang]})`}
      title={`Switch to ${labels[next]}`}
    >
      <span>🌐</span>
      <span>{labels[lang]}</span>
    </button>
  );
}
