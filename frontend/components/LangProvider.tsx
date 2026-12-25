"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { Lang, STRINGS } from "@/lib/i18n";

export type { Lang };
export { STRINGS };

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
    try {
      const stored = localStorage.getItem("pr-lang") as Lang | null;
      if (stored && stored in STRINGS) {
        setLangState(stored);
        document.documentElement.lang = stored;
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  function setLang(l: Lang) {
    setLangState(l);
    try {
      localStorage.setItem("pr-lang", l);
    } catch {
      // Ignore storage access restrictions
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = l;
    }
  }

  function t(key: string): string {
    return STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  }

  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  return useContext(LangCtx);
}

// ──────────────────────────────────────────────────────────────
// Direct 3-Language Switcher (English · हिन्दी · मराठी)
// ──────────────────────────────────────────────────────────────
const SWITCH_OPTIONS: { code: Lang; label: string; full: string }[] = [
  { code: "en", label: "EN", full: "English" },
  { code: "hi", label: "हिन्दी", full: "Hindi" },
  { code: "mr", label: "मराठी", full: "Marathi" },
];

export function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div
      id="lang-toggle"
      role="group"
      aria-label="Select language: English, Hindi, or Marathi"
      className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/90 p-0.5"
    >
      {SWITCH_OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            aria-pressed={active}
            title={`Switch to ${opt.full}`}
            className={`px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              active
                ? "bg-sky-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
