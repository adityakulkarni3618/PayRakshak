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
    const stored = localStorage.getItem("pr-lang") as Lang | null;
    if (stored && stored in STRINGS) {
      setLangState(stored);
      document.documentElement.lang = stored;
    }
  }, []);

  function setLang(l: Lang) {
    setLangState(l);
    localStorage.setItem("pr-lang", l);
    if (typeof document !== "undefined") {
      document.documentElement.lang = l;
    }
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
      type="button"
      onClick={() => setLang(next)}
      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
      aria-label={`Switch language (current: ${labels[lang]})`}
      title={`Switch to ${labels[next]}`}
    >
      <span>🌐</span>
      <span>{labels[lang]}</span>
    </button>
  );
}
