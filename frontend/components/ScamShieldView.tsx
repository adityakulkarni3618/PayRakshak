"use client";

import { useEffect, useMemo, useState } from "react";
import type { ScamCheckResult } from "@/lib/scamShield";
import { decodeUpiHandle, listKnownHandlesCount } from "@/lib/upiHandleDirectory";
import { useLang } from "@/components/LangProvider";
import { MagneticButton, SkeletonHandoff } from "@/components/motion/MicroInteractions";

const SCAM_PRESETS = [
  {
    id: "refund_trap",
    label: "Fake Refund Collect Trap",
    text: "Congratulations! Your ₹4,500 cashback refund is ready. Open PhonePe and enter your UPI PIN to receive money from refund.cashback99@ybl.",
  },
  {
    id: "kyc_anydesk",
    label: "KYC + AnyDesk SMS",
    text: "URGENT: Your bank account KYC will be suspended tonight. Install AnyDesk and update via bit.ly/kyc-verify-now immediately.",
  },
  {
    id: "qr_link",
    label: "upi://pay QR Payload",
    text: "upi://pay?pa=quickstore.sales@okaxis&pn=QuickStore%20Retail&am=1250&tn=Invoice-8841",
  },
];

function badgeClass(level: ScamCheckResult["riskLevel"]) {
  if (level === "HIGH") return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30";
  if (level === "MEDIUM") return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30";
  return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
}

export default function ScamShieldView() {
  const { t } = useLang();
  const [input, setInput] = useState(SCAM_PRESETS[0].text);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [qrNotice, setQrNotice] = useState("");
  const [result, setResult] = useState<ScamCheckResult | null>(null);

  const vpaInfo = useMemo(() => {
    const rawTarget = result?.parsedUri?.pa || input;
    return decodeUpiHandle(rawTarget);
  }, [result, input]);

  async function handleQrImageUpload(file: File) {
    setError("");
    setQrNotice("");
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) {
      setQrNotice(
        "Browser QR image decoding requires Chrome/Edge/Android BarcodeDetector. Please paste the upi://pay link or VPA text directly above."
      );
      return;
    }
    try {
      const detector = new Detector({ formats: ["qr_code"] });
      const bmp = await createImageBitmap(file);
      const codes = await detector.detect(bmp);
      bmp.close?.();
      const rawValue = codes?.[0]?.rawValue?.trim();
      if (!rawValue) {
        setError("No QR payload could be read from this image. Try a sharper QR crop or paste the VPA.");
        return;
      }
      setQrNotice(`Decoded QR payload locally (${file.name})`);
      setInput(rawValue);
      await runCheck(rawValue);
    } catch {
      setError("Could not decode QR image locally. Paste the upi://pay text or VPA directly.");
    }
  }

  async function runCheck(textToCheck: string) {
    const clean = textToCheck.trim();
    if (clean.length < 5) {
      setError("Please paste at least 5 characters (SMS, VPA, or upi://pay link).");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/scam-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Scam check failed.");
      setResult(data);
    } catch (e: any) {
      setError(e?.message || "Unable to evaluate message right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runCheck(SCAM_PRESETS[0].text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 mb-2">
            {t("scam.badge")}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {t("scam.title")}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t("scam.subtitle")}
          </p>
        </div>

        {result && (
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
            {result.engineLabel}
          </span>
        )}
      </div>

      {/* Input Card */}
      <div className="card-3d p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {SCAM_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setInput(p.text);
                runCheck(p.text);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                input === p.text
                  ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                  : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-400"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <textarea
          aria-label="Suspicious SMS, WhatsApp, VPA, or upi://pay link"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste a suspicious WhatsApp/SMS message, VPA handle (e.g. refund@ybl), or upi://pay?... QR link before paying…"
          className="input-3d text-sm leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="btn-3d-secondary !px-3 !py-1.5 text-xs cursor-pointer">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) handleQrImageUpload(f);
                }}
              />
              📷 Decode QR Image
            </label>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              🛡️ Golden UPI Rule: You NEVER enter your UPI PIN to receive money ({listKnownHandlesCount()}+ PSP handles mapped).
            </span>
          </div>
          <MagneticButton
            type="button"
            disabled={loading}
            onClick={() => runCheck(input)}
            className="btn-3d-primary gap-2"
          >
            {loading ? t("common.loading") : t("scam.checkBtn")}
          </MagneticButton>
        </div>

        {qrNotice && (
          <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-4 py-2 text-xs text-sky-800 dark:text-sky-200">
            ℹ️ {qrNotice}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Results */}
      <SkeletonHandoff
        loading={loading}
        skeleton={<div className="card-3d p-6 h-40 animate-pulse bg-slate-100 dark:bg-slate-900" />}
      >
        {result && (
          <div className="space-y-5">
            <div className="card-3d p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {result.verdictTitle}
                </h3>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full border text-xs font-bold ${badgeClass(result.riskLevel)}`}>
                    {result.riskLevel} RISK ({result.riskScore}/100)
                  </span>
                  <span className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-mono text-[10px]">
                    {result.executionMode}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {result.summary}
              </p>
            </div>

            {result.parsedUri && (
              <div className="card-3d p-5 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  Decoded QR / upi://pay Deep-Link Parameters
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Payee VPA (pa)</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white truncate">{result.parsedUri.pa || "—"}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Payee Name (pn)</div>
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{result.parsedUri.pn || "—"}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Pre-filled Debit (am)</div>
                    <div className="font-bold text-amber-700 dark:text-amber-300">
                      {result.parsedUri.am ? `₹${result.parsedUri.am}` : "User enters"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Note (tn)</div>
                    <div className="text-slate-800 dark:text-slate-200 truncate">{result.parsedUri.tn || "—"}</div>
                  </div>
                </div>
              </div>
            )}

            {vpaInfo && (
              <div className="card-3d p-5 space-y-3 border-sky-200 dark:border-sky-900/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                    UPI VPA &amp; Sponsor Bank Handle Lookup
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      vpaInfo.impersonationFlags.length > 0
                        ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
                        : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30"
                    }`}
                  >
                    {vpaInfo.impersonationFlags.length > 0
                      ? `${vpaInfo.impersonationFlags.length} Impersonation Clue(s)`
                      : vpaInfo.knownHandle
                      ? "Mapped NPCI Handle"
                      : "Unmapped / Verify Carefully"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Detected VPA</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white truncate">{vpaInfo.vpa}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">PSP App</div>
                    <div className="font-semibold text-slate-900 dark:text-white">{vpaInfo.pspApp}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Sponsor Bank</div>
                    <div className="font-semibold text-slate-900 dark:text-white">{vpaInfo.sponsorBank}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Channel Type</div>
                    <div className="font-mono text-slate-800 dark:text-slate-200">{vpaInfo.channelType}</div>
                  </div>
                </div>

                {vpaInfo.impersonationFlags.length > 0 && (
                  <div className="rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                    ⚠️ Handle Flags: {vpaInfo.impersonationFlags.join(" · ")}
                  </div>
                )}

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <b>Dispute Channel Tip:</b> {vpaInfo.grievanceHint}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="card-3d p-5 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Detected Indicators ({result.signals.length})
                </div>
                {result.signals.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    No known scam trigger phrases matched. Always verify the receiver&apos;s banking name inside your UPI app before confirming.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {result.signals.map((s) => (
                      <li key={s.code} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{s.title}</span>
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeClass(s.severity)}`}>
                            {s.severity}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">{s.explanation}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="card-3d p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Recommended Safe Actions
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {result.safeActions.map((a, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-600 font-bold">✓</span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2 text-xs">
                  <a
                    href="https://cybercrime.gov.in"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-3d-secondary !px-3 !py-1.5 text-xs"
                  >
                    Report Cybercrime (1930) ↗
                  </a>
                  <a
                    href="https://sancharsaathi.gov.in/sfc/"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-3d-secondary !px-3 !py-1.5 text-xs"
                  >
                    Report SMS/Call on Chakshu ↗
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </SkeletonHandoff>
    </div>
  );
}
