"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { DisputeAnalysisResult } from "@/lib/disputeAnalyzer";
import { evaluateDisputeReadiness } from "@/lib/readinessScore";
import { MagneticButton, SkeletonHandoff } from "@/components/motion/MicroInteractions";
import VoiceComplaintInput from "@/components/VoiceComplaintInput";
import { useLang } from "@/components/LangProvider";
import {
  clearAllLocalDrafts,
  loadCopilotHistory,
  saveCopilotEntry,
  SavedCopilotEntry,
} from "@/lib/localDrafts";

const COPILOT_PRESETS = [
  {
    id: "gpay_5000",
    labelKey: "copilot.preset1",
    text: "I transferred ₹5,000 to my friend through Google Pay. My account was debited, but the receiver hasn't received the money.",
  },
  {
    id: "dup_2000",
    labelKey: "copilot.preset2",
    text: "₹2,000 deducted twice for one payment at Metro Mart UPI.",
  },
  {
    id: "fraud_14500",
    labelKey: "copilot.preset3",
    text: "An unknown UPI transaction of ₹14,500 was debited to kyc.refund99@ybl at 2:18 AM. I did not authorize this.",
  },
  {
    id: "sms_alert",
    labelKey: "copilot.preset4",
    text: "Rs.2499.00 debited from A/c XX4821 on 20-Dec to quickshop@okaxis UPI Ref 635492018472. POS declined.",
  },
];

const PIPELINE_STEPS = [
  "Parsing complaint & redacting sensitive PIN/OTP tokens…",
  "Running consistency heuristics & category classification…",
  "Generating explanation, priority & advisory resolution path…",
];

function priorityBadge(p: string) {
  if (p === "HIGH") return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30";
  if (p === "MEDIUM") return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30";
  return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
}

export default function CopilotView({
  externalPrompt,
  onSendToGenerator,
  onSaveToVault,
  onAnalysisComplete,
}: {
  externalPrompt?: { text: string; key: number } | null;
  onSendToGenerator: (analysis: DisputeAnalysisResult, rawText: string) => void;
  onSaveToVault?: (analysis: DisputeAnalysisResult, rawText: string) => void;
  onAnalysisComplete?: (analysis: DisputeAnalysisResult) => void;
}) {
  const { t } = useLang();
  const [text, setText] = useState(COPILOT_PRESETS[0].text);
  const [loading, setLoading] = useState(false);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState("");
  const [receiptInfo, setReceiptInfo] = useState("");
  const [result, setResult] = useState<DisputeAnalysisResult | null>(null);
  const [history, setHistory] = useState<SavedCopilotEntry[]>([]);

  const readiness = useMemo(() => {
    if (!result) return null;
    return evaluateDisputeReadiness({
      rrn: result.extracted.ref,
      description: text,
      counterparty: result.extracted.counterparty,
      amount: result.extracted.amount || result.transactionAmount,
      evidenceCount: receiptInfo ? 1 : 0,
    });
  }, [result, text, receiptInfo]);

  async function handleScreenshotUpload(file: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Please select a PNG, JPG, or WEBP payment screenshot.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Screenshot must be 4 MB or smaller.");
      return;
    }
    setError("");
    setReceiptInfo("");
    setScanningReceipt(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || "");
          const idx = res.indexOf(",");
          resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const resp = await fetch("/api/extract-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || "Could not scan receipt.");
        return;
      }
      const parts = [
        data.appName ? `${data.appName} screenshot` : "UPI screenshot",
        data.amount ? `Amount ₹${data.amount}` : null,
        data.vpa ? `to ${data.vpa}` : null,
        data.rrn ? `Ref ${data.rrn}` : null,
        data.status && data.status !== "UNKNOWN" ? `Status ${data.status}` : null,
      ].filter(Boolean);

      const composed = `${data.draftDescription} (${parts.join(" · ")})`;
      setReceiptInfo(`Extracted via ${data.engineLabel}: ${parts.join(" · ")}`);
      setText(composed);
      await analyze(composed);
    } catch {
      setError("Unable to read receipt image right now.");
    } finally {
      setScanningReceipt(false);
    }
  }

  async function analyze(promptText: string) {
    const clean = promptText.trim();
    if (clean.length < 10) {
      setError("Please describe your payment issue in at least 10 characters.");
      return;
    }
    setError("");
    setLoading(true);
    setStepIdx(0);
    const t1 = setTimeout(() => setStepIdx(1), 350);
    const t2 = setTimeout(() => setStepIdx(2), 700);

    try {
      const res = await fetch("/api/analyze-dispute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Analysis failed.");
      await new Promise((r) => setTimeout(r, 400));
      setResult(data);
      saveCopilotEntry({
        id: String(Date.now()),
        timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        input: clean,
        category: data.complaintCategory,
        amount: data.transactionAmount,
        status: data.transactionStatus,
      });
      setHistory(loadCopilotHistory());
      onAnalysisComplete?.(data);
    } catch (e: any) {
      setError(e?.message || "Unable to analyze complaint right now.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setLoading(false);
    }
  }

  useEffect(() => {
    setHistory(loadCopilotHistory());
    analyze(COPILOT_PRESETS[0].text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (externalPrompt?.text) {
      setText(externalPrompt.text);
      analyze(externalPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 mb-2">
            {t("copilot.badge")}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {t("copilot.title")}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t("copilot.subtitle")}
          </p>
        </div>

        {result && (
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            {result.engineLabel}
          </span>
        )}
      </div>

      {/* Input Card */}
      <div className="card-3d p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {COPILOT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setText(p.text);
                analyze(p.text);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                text === p.text
                  ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                  : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-400"
              }`}
            >
              {t(p.labelKey)}
            </button>
          ))}
        </div>

        <textarea
          aria-label="Describe your UPI dispute"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("copilot.placeholder")}
          className="input-3d text-sm leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-sky-500 transition-colors">
              <span>{scanningReceipt ? t("copilot.scanning") : t("copilot.scanScreenshot")}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={scanningReceipt || loading}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleScreenshotUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
            <VoiceComplaintInput
              disabled={loading || scanningReceipt}
              onTranscript={(spoken) => {
                setText(spoken);
                analyze(spoken);
              }}
            />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t("copilot.securityHint")}
            </span>
          </div>
          <MagneticButton
            type="button"
            disabled={loading || scanningReceipt}
            onClick={() => analyze(text)}
            className="btn-3d-primary gap-2"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                {t("copilot.runningBtn")}
              </>
            ) : (
              <>{t("copilot.runBtn")}</>
            )}
          </MagneticButton>
        </div>

        {receiptInfo && (
          <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-4 py-2 text-xs text-sky-800 dark:text-sky-200">
            {receiptInfo}
          </div>
        )}

        {history.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 font-semibold uppercase tracking-wider">Saved Locally:</span>
              {history.slice(0, 3).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    setText(h.input);
                    analyze(h.input);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 truncate max-w-[200px]"
                  title={h.input}
                >
                  {h.category} · {h.amount}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                clearAllLocalDrafts();
                setHistory([]);
              }}
              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
            >
              Clear Local History
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Loading Indicator + Skeleton Handoff */}
      <SkeletonHandoff
        loading={loading}
        skeleton={
          <div className="card-3d p-5 border-sky-200 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/20 space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-5 w-5 rounded-full border-2 border-sky-600/30 border-t-sky-600 animate-spin" />
              <span className="text-sm font-semibold text-sky-900 dark:text-sky-200">
                {PIPELINE_STEPS[stepIdx]}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-sky-200/70 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-300 rounded-full"
                style={{ width: `${((stepIdx + 1) / PIPELINE_STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        }
      >
        {result && (
          <div className="space-y-5">
          {/* Structured Parameter Matrix */}
          <div className="card-3d overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("copilot.resultHeading")}
              </h3>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded border text-[11px] font-bold ${priorityBadge(result.complaintPriority)}`}>
                  {t("copilot.priority")}: {result.complaintPriority}
                </span>
                <span className="px-2.5 py-0.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-mono font-semibold">
                  {result.executionMode}
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {[
                [t("copilot.param.category"), `${result.complaintCategory} (${result.categoryCode})`],
                [t("copilot.param.amount"), result.transactionAmount],
                [t("copilot.param.problem"), result.problemSummary],
                [t("copilot.param.status"), result.transactionStatus],
                [t("copilot.param.info"), result.informationRequired.join(" · ")],
                [t("copilot.param.action"), result.suggestedAction],
                [t("copilot.param.priority"), `${result.complaintPriority} — ${result.priorityReason}`],
              ].map(([param, val]) => (
                <div key={param} className="grid grid-cols-1 sm:grid-cols-12 px-5 py-3 gap-1 sm:gap-4">
                  <div className="sm:col-span-4 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {param}
                  </div>
                  <div className="sm:col-span-8 font-medium text-slate-900 dark:text-slate-100">
                    {val}
                  </div>
                </div>
              ))}
            </div>

            {readiness && (
              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Bank-Readiness Filing Score
                  </span>
                  <span
                    className={`font-bold ${
                      readiness.band === "STRONG"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : readiness.band === "MODERATE"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {readiness.score}% ({readiness.band})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      readiness.band === "STRONG"
                        ? "bg-emerald-500"
                        : readiness.band === "MODERATE"
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${readiness.score}%` }}
                  />
                </div>
                {readiness.missingHints.length > 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    To reach 100%, include: {readiness.missingHints.join(" · ")}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Reasoning + Resolution Guidance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card-3d p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                {t("copilot.whyHeading")}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {result.classificationReasoning}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t("copilot.pipeline")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block text-[10px]">{t("copilot.ml")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">TF-IDF + LogReg</span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block text-[10px]">{t("copilot.consistency")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">Rules R001–R016</span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block text-[10px]">{t("copilot.reasoner")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{result.engine}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 block text-[10px]">{t("copilot.humanControl")}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">{t("copilot.humanReview")}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="card-3d p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  {t("copilot.stepsHeading")}
                </div>
                <ol className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  {result.nextSteps.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {result.advisoryNotice}
                </span>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Link
                    href={`/disputes/new?cat=${encodeURIComponent(result.categoryCode)}&desc=${encodeURIComponent(text.slice(0, 1000))}${result.extracted.amount ? `&claimed=${encodeURIComponent(result.extracted.amount)}` : ""}`}
                    className="btn-3d-secondary text-xs flex-1 sm:flex-none"
                  >
                    {t("copilot.fileCase")}
                  </Link>
                  {onSaveToVault && (
                    <button
                      type="button"
                      onClick={() => onSaveToVault(result, text)}
                      className="btn-3d-secondary text-xs flex-1 sm:flex-none"
                    >
                      📌 {t("copilot.saveVault")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSendToGenerator(result, text)}
                    className="btn-3d-primary text-xs flex-1 sm:flex-none"
                  >
                    {t("copilot.openGen")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}
      </SkeletonHandoff>
    </div>
  );
}
