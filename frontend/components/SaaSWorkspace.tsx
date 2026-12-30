"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeProvider";
import { LangToggle, useLang } from "@/components/LangProvider";
import CopilotView from "@/components/CopilotView";
import TransactionIntelView from "@/components/TransactionIntelView";
import ComplaintGeneratorView from "@/components/ComplaintGeneratorView";
import ResolutionAssistantView from "@/components/ResolutionAssistantView";
import RiskDashboardPreview from "@/components/RiskDashboardPreview";
import SecurityUiShowcase from "@/components/SecurityUiShowcase";
import ScamShieldView from "@/components/ScamShieldView";
import ProfileView from "@/components/ProfileView";
import CaseTrackerVaultView from "@/components/CaseTrackerVaultView";
import { MagneticButton, VelocityTilt } from "@/components/motion/MicroInteractions";
import type { DisputeAnalysisResult, StructuredComplaintDraft } from "@/lib/disputeAnalyzer";
import { sanitizeVaultCaseInput, saveLocalCase, VaultCaseCategory } from "@/lib/localCaseVault";
import { DEFAULT_PROFILE, loadLocalProfile, UserProfileData } from "@/lib/userProfile";

type SectionId =
  | "copilot"
  | "overview"
  | "analyzer"
  | "generator"
  | "sla-vault"
  | "assistant"
  | "risk"
  | "scam"
  | "security-ui"
  | "profile";

const NAV_ITEMS: { id: SectionId; labelKey: string; badge?: string; icon: string }[] = [
  { id: "copilot", labelKey: "ws.nav.copilot", badge: "Main", icon: "✨" },
  { id: "overview", labelKey: "ws.nav.overview", icon: "📊" },
  { id: "scam", labelKey: "ws.nav.scam", badge: "New", icon: "🚨" },
  { id: "analyzer", labelKey: "ws.nav.analyzer", icon: "🔍" },
  { id: "generator", labelKey: "ws.nav.generator", icon: "📝" },
  { id: "sla-vault", labelKey: "ws.nav.vault", badge: "Live", icon: "⏱️" },
  { id: "assistant", labelKey: "ws.nav.assistant", icon: "💬" },
  { id: "risk", labelKey: "ws.nav.risk", icon: "🛡️" },
  { id: "security-ui", labelKey: "ws.nav.securityUi", icon: "🔐" },
  { id: "profile", labelKey: "ws.nav.profile", icon: "👤" },
];

export default function SaaSWorkspace() {
  const { t } = useLang();
  const [section, setSection] = useState<SectionId>("copilot");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [copilotPrompt, setCopilotPrompt] = useState<{ text: string; key: number } | null>(null);
  const [seededDraft, setSeededDraft] = useState<{
    draft: StructuredComplaintDraft;
    rawInput: string;
  } | null>(null);
  const [lastAnalysis, setLastAnalysis] = useState<DisputeAnalysisResult | null>(null);
  const [healthMode, setHealthMode] = useState<string>("Checking AI…");
  const [userProfile, setUserProfile] = useState<UserProfileData>(DEFAULT_PROFILE);
  const [isOnline, setIsOnline] = useState(true);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    setUserProfile(loadLocalProfile());
    if (typeof navigator !== "undefined") {
      setIsOnline(navigator.onLine);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
    }
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    window.addEventListener("keydown", onKey);

    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ai?.geminiConfigured && d?.ai?.groqConfigured) setHealthMode("Gemini + Groq Ready");
        else if (d?.ai?.geminiConfigured) setHealthMode("Gemini Flash Ready");
        else if (d?.ai?.groqConfigured) setHealthMode("Groq Llama Ready");
        else setHealthMode("Deterministic Advisory");
      })
      .catch(() => setHealthMode("Deterministic Advisory"));

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function openInCopilot(promptText: string) {
    setCopilotPrompt({ text: promptText, key: Date.now() });
    setSection("copilot");
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openInGenerator(analysis: DisputeAnalysisResult, rawInput: string) {
    setSeededDraft({ draft: analysis.complaintDraft, rawInput });
    setSection("generator");
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDraftInGenerator(draft: StructuredComplaintDraft, rawInput: string) {
    setSeededDraft({ draft, rawInput });
    setSection("generator");
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSaveAnalysisToVault(analysis: DisputeAnalysisResult, rawInput: string) {
    const allowedCats: VaultCaseCategory[] = [
      "FAILED_TRANSACTION",
      "DUPLICATE_PAYMENT",
      "UNAUTHORIZED_TRANSACTION",
      "REFUND_DELAY",
      "WRONG_RECIPIENT_TRANSFER",
    ];
    const cat: VaultCaseCategory = allowedCats.includes(analysis.categoryCode as VaultCaseCategory)
      ? (analysis.categoryCode as VaultCaseCategory)
      : "FAILED_TRANSACTION";
    const entry = sanitizeVaultCaseInput({
      title: `${analysis.complaintCategory} (${analysis.transactionAmount})`,
      rrn: analysis.extracted.ref || "",
      amountInr: analysis.extracted.amount || analysis.transactionAmount,
      bankName: userProfile.primaryBank || "Issuing Bank",
      pspApp: userProfile.preferredPsp || "UPI App",
      category: cat,
      txnDate: new Date().toISOString().slice(0, 10),
      stage: "PSP_RAISED",
      notes: rawInput,
    });
    saveLocalCase(entry);
    setSection("sla-vault");
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 md:flex transition-colors duration-200">
      {/* Left SaaS Sidebar */}
      <aside className="border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0F172A]/95 md:w-64 md:shrink-0 flex flex-col justify-between">
        <div>
          {/* Brand */}
          <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white font-bold shadow-sm">
                <svg width={18} height={18} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white leading-tight">
                  PayRakshak
                </div>
                <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                  UPIResolve AI 2.0
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenu(!mobileMenu)}
              className="md:hidden px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              {mobileMenu ? "Close" : "Menu"}
            </button>
          </div>

          {/* Navigation */}
          <nav
            aria-label="Workspace navigation"
            className={`${mobileMenu ? "block" : "hidden"} md:block px-3 py-4 space-y-1`}
          >
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {t("ws.groupAi")}
            </div>
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenu(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-all text-left ${
                    active
                      ? "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span>{item.icon}</span>
                    <span>{t(item.labelKey)}</span>
                  </span>
                  {item.badge && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-600 text-white font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-4 px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {t("ws.groupPortal")}
            </div>
            <Link
              href="/track"
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
            >
              <span>🔎</span>
              <span>{t("nav.track")}</span>
            </Link>
            <Link
              href="/login"
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
            >
              <span>🔐</span>
              <span>{t("ws.portalSignIn")}</span>
            </Link>
            <Link
              href="/privacy"
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
            >
              <span>⚖️</span>
              <span>{t("ws.governance")}</span>
            </Link>
          </nav>
        </div>

        {/* Bottom Advisory Card */}
        <div className="hidden md:block p-4 border-t border-slate-200 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1.5">
            <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              ADVISORY_ONLY Protocol
            </div>
            <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400">
              Engine: {healthMode}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t("ws.advisoryNote")}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header (mobile-first flex wrap for 360px+) */}
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B0F17]/90 backdrop-blur-md px-3 sm:px-6 lg:px-8 min-h-[3.5rem] py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
              UPIResolve AI 2.0 <span className="hidden sm:inline text-sky-600 dark:text-sky-400">— {t("ws.tagline")}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCmdQuery("");
                setCmdOpen(true);
              }}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-sky-400"
            >
              🔍 {t("ws.cmdKHint")}
            </button>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                isOnline
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
              }`}
              title={isOnline ? t("ws.onlineReady") : t("ws.offlineReady")}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isOnline ? "bg-emerald-500" : "bg-amber-500"}`} />
              {isOnline ? t("ws.onlineReady") : t("ws.offlineReady")}
            </span>
            <LangToggle />
            <ThemeToggle />
            <Link
              href="/register"
              className="hidden sm:inline-flex px-3.5 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors shadow-sm"
            >
              {t("ws.openPortal")}
            </Link>
          </div>
        </header>

        {/* Active Workspace Section */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-8">
          {section === "overview" && (
            <div className="space-y-6">
              {/* Hero / Executive Summary */}
              <div className="card-3d p-6 bg-gradient-to-br from-white to-sky-50/70 dark:from-slate-900 dark:to-sky-950/20 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                      {t("ws.heroBadge")}
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                      {t("ws.heroTitle")}
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t("ws.heroSubtitle")}
                    </p>
                  </div>
                  <MagneticButton
                    onClick={() => setSection("copilot")}
                    className="btn-3d-primary text-xs"
                  >
                    {t("ws.launchCopilot")}
                  </MagneticButton>
                </div>

                {/* Hybrid Pipeline Visual */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 text-xs">
                  {[
                    ["1. Traditional ML", "7-Class TF-IDF Classifier"],
                    ["2. Consistency Engine", "Rules R001–R015"],
                    ["3. Gemini / Groq API", "Plain-English Reasoning"],
                    ["4. Resolution Engine", "NPCI Advisory Matrix"],
                    ["5. Human Decision", "ADVISORY_ONLY Control"],
                  ].map(([title, sub]) => (
                    <div key={title} className="p-2.5 rounded-lg bg-white/90 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                      <div className="font-bold text-slate-900 dark:text-white">{title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{sub}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Feature Launcher Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    id: "copilot" as SectionId,
                    title: t("ws.card1.title"),
                    desc: t("ws.card1.desc"),
                  },
                  {
                    id: "analyzer" as SectionId,
                    title: t("ws.card2.title"),
                    desc: t("ws.card2.desc"),
                  },
                  {
                    id: "generator" as SectionId,
                    title: t("ws.card3.title"),
                    desc: t("ws.card3.desc"),
                  },
                  {
                    id: "assistant" as SectionId,
                    title: t("ws.card4.title"),
                    desc: t("ws.card4.desc"),
                  },
                  {
                    id: "risk" as SectionId,
                    title: t("ws.card5.title"),
                    desc: t("ws.card5.desc"),
                  },
                ].map((card) => (
                  <VelocityTilt key={card.id} maxDeg={4}>
                    <button
                      type="button"
                      onClick={() => setSection(card.id)}
                      className="card-3d w-full h-full p-5 text-left hover:border-sky-400 dark:hover:border-sky-600 transition-colors space-y-2"
                    >
                      <div className="font-bold text-sm text-slate-900 dark:text-white">{card.title}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
                      <div className="text-xs font-semibold text-sky-600 dark:text-sky-400 pt-1">
                        {t("ws.openModule")}
                      </div>
                    </button>
                  </VelocityTilt>
                ))}
              </div>

              {lastAnalysis && (
                <div className="card-3d p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-500">Latest Copilot Assessment: </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {lastAnalysis.complaintCategory} ({lastAnalysis.transactionAmount})
                    </span>
                    <span className="text-slate-500"> · {lastAnalysis.transactionStatus}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection("copilot")}
                    className="text-sky-600 dark:text-sky-400 font-semibold hover:underline"
                  >
                    View Copilot Result ➔
                  </button>
                </div>
              )}
            </div>
          )}

          {section === "copilot" && (
            <CopilotView
              externalPrompt={copilotPrompt}
              onSendToGenerator={openInGenerator}
              onSaveToVault={handleSaveAnalysisToVault}
              onAnalysisComplete={setLastAnalysis}
            />
          )}

          {section === "analyzer" && <TransactionIntelView />}

          {section === "generator" && (
            <ComplaintGeneratorView seededDraft={seededDraft} userProfile={userProfile} />
          )}

          {section === "sla-vault" && (
            <CaseTrackerVaultView
              userProfile={userProfile}
              onSendDraftToGenerator={openDraftInGenerator}
            />
          )}

          {section === "assistant" && <ResolutionAssistantView userProfile={userProfile} />}

          {section === "risk" && <RiskDashboardPreview onSendToAi={openInCopilot} />}

          {section === "scam" && <ScamShieldView />}

          {section === "security-ui" && <SecurityUiShowcase />}

          {section === "profile" && <ProfileView onProfileChange={setUserProfile} />}
        </main>

        {/* Governance Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B0F17] px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
          <span>
            🛡️ {t("ws.footerNote")}
          </span>
          <div className="flex items-center gap-4">
            <Link href="/track" className="hover:text-slate-800 dark:hover:text-slate-300">{t("nav.track")}</Link>
            <Link href="/privacy" className="hover:text-slate-800 dark:hover:text-slate-300">{t("nav.privacy")}</Link>
            <Link href="/login" className="hover:text-slate-800 dark:hover:text-slate-300">{t("nav.signIn")}</Link>
          </div>
        </footer>
      </div>

      {/* Quick Command Palette (Ctrl+K / Cmd+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-sm px-4 pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation command palette"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <span className="text-slate-400">🔍</span>
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to module (Copilot, Scam Shield, SLA Vault, Wrong VPA…)"
                className="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-500"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {NAV_ITEMS.filter((it) =>
                t(it.labelKey).toLowerCase().includes(cmdQuery.trim().toLowerCase()) ||
                it.id.toLowerCase().includes(cmdQuery.trim().toLowerCase())
              ).map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    setSection(it.id);
                    setCmdOpen(false);
                    setMobileMenu(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-left text-slate-800 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                >
                  <span className="flex items-center gap-2.5">
                    <span>{it.icon}</span>
                    <span>{t(it.labelKey)}</span>
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{it.id}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
