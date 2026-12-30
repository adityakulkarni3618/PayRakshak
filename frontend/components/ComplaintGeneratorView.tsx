"use client";

import { useEffect, useState } from "react";
import {
  analyzeDisputeLocally,
  DisputeAnalysisResult,
  formatComplaintText,
  StructuredComplaintDraft,
} from "@/lib/disputeAnalyzer";
import { ButtonToProgress, OriginAwareMenu } from "@/components/motion/MicroInteractions";
import AppleOtpVerify from "@/components/AppleOtpVerify";
import { loadSavedComplaintDraft, saveComplaintDraft } from "@/lib/localDrafts";
import { formatProfileContextLine, UserProfileData } from "@/lib/userProfile";
import { buildOmbudsmanPacketFiles, buildZipArchive } from "@/lib/zipExport";
import { useLang } from "@/components/LangProvider";
import TatTimelineCalculator from "@/components/TatTimelineCalculator";

export default function ComplaintGeneratorView({
  seededDraft,
  userProfile,
}: {
  seededDraft?: { draft: StructuredComplaintDraft; rawInput: string } | null;
  userProfile?: UserProfileData;
}) {
  const { t } = useLang();
  const initial = analyzeDisputeLocally("₹2,000 deducted twice for one payment.");
  const [quickPrompt, setQuickPrompt] = useState("₹2,000 deducted twice for one payment.");
  const [draft, setDraft] = useState<StructuredComplaintDraft>(initial.complaintDraft);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [show2fa, setShow2fa] = useState(false);

  const profileLine = userProfile ? formatProfileContextLine(userProfile) : "";

  function applyProfileDetails(d: StructuredComplaintDraft): StructuredComplaintDraft {
    if (!profileLine || d.transactionDetails.includes("Complainant:") || d.transactionDetails.includes("Sender VPA:")) {
      return d;
    }
    return {
      ...d,
      transactionDetails: `${d.transactionDetails}\n${profileLine}`,
    };
  }

  useEffect(() => {
    if (seededDraft) {
      setQuickPrompt(seededDraft.rawInput);
      const next = applyProfileDetails(seededDraft.draft);
      setDraft(next);
      setChecked({});
      saveComplaintDraft(seededDraft.rawInput, next);
    } else {
      const saved = loadSavedComplaintDraft();
      if (saved) {
        setQuickPrompt(saved.prompt);
        setDraft(applyProfileDetails(saved.draft));
      } else if (profileLine) {
        setDraft((prev) => applyProfileDetails(prev));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seededDraft, profileLine]);

  useEffect(() => {
    saveComplaintDraft(quickPrompt, draft);
  }, [quickPrompt, draft]);

  async function generateFromText() {
    if (quickPrompt.trim().length < 10) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/analyze-dispute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: quickPrompt }),
      });
      const data: DisputeAnalysisResult = await res.json();
      if (res.ok && data?.complaintDraft) {
        setDraft(applyProfileDetails(data.complaintDraft));
        setChecked({});
      }
    } finally {
      setGenerating(false);
    }
  }

  const fullText = formatComplaintText(draft);

  function copyAll() {
    navigator.clipboard?.writeText(fullText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function downloadTxt() {
    const blob = new Blob([fullText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "UPIResolve-Complaint-Draft.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadOmbudsmanZip() {
    const files = buildOmbudsmanPacketFiles({
      draft,
      checked,
      rawPrompt: quickPrompt,
      userProfile,
    });
    const zipBytes = buildZipArchive(files);
    const blob = new Blob([Uint8Array.from(zipBytes)], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "PayRakshak-Ombudsman-Packet.zip";
    a.click();
    URL.revokeObjectURL(url);
  }

  function openEmailDraft() {
    const subject = encodeURIComponent(draft.subject);
    const body = encodeURIComponent(fullText);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  async function shareComplaint() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: draft.subject, text: fullText });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    copyAll();
  }

  function insertRbiClause(clause: string) {
    setDraft((prev) => {
      if (prev.expectedResolution.includes("DPSS.CO.PD")) return prev;
      return {
        ...prev,
        expectedResolution: `${prev.expectedResolution.trim()}\n\n${clause}`,
      };
    });
  }

  function printPdf() {
    const win = window.open("", "_blank", "width=850,height=950");
    if (!win) return;
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    win.document.write(`<!doctype html><html><head><title>${esc(draft.subject)}</title>
      <style>body{font-family:system-ui,sans-serif;max-width:740px;margin:32px auto;color:#0f172a;line-height:1.55}
      h1{font-size:18px;border-bottom:2px solid #0284c7;padding-bottom:8px}
      h2{font-size:12px;text-transform:uppercase;color:#475569;margin-top:20px}
      .box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;font-size:13px}
      .foot{margin-top:28px;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:10px}</style></head>
      <body><h1>PayRakshak · UPIResolve AI — Advisory Dispute Complaint</h1>
      <div class="box"><strong>Subject:</strong> ${esc(draft.subject)}</div>
      <h2>Transaction Details</h2><div class="box">${esc(draft.transactionDetails)}</div>
      <h2>Problem Description</h2><div class="box">${esc(draft.problemDescription)}</div>
      <h2>Expected Resolution</h2><div class="box">${esc(draft.expectedResolution)}</div>
      <h2>Supporting Evidence Checklist</h2><ul>${draft.evidenceChecklist.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      <div class="foot">Generated by PayRakshak (UPIResolve AI 2.0) · Mode: ADVISORY_ONLY — Human verification required.</div>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 mb-2">
          {t("gen.badge")}
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          {t("gen.title")}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {t("gen.subtitle")}
        </p>
      </div>

      {/* Quick Generator Bar */}
      <div className="card-3d p-4 flex flex-col sm:flex-row gap-3">
        <input
          className="input-3d flex-1 text-sm"
          value={quickPrompt}
          onChange={(e) => setQuickPrompt(e.target.value)}
          placeholder='e.g., "₹2,000 deducted twice for one payment."'
        />
        <button
          type="button"
          disabled={generating}
          onClick={generateFromText}
          className="btn-3d-primary text-xs shrink-0"
        >
          {generating ? t("common.loading") : t("gen.generateBtn")}
        </button>
      </div>

      {/* Editable Builder + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-3d p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Edit Structured Complaint Sections
          </h3>

          <div>
            <label className="label">Complaint Subject</label>
            <input
              className="input-3d text-sm"
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            />
          </div>

          <div>
            <label className="label">Transaction Details</label>
            <input
              className="input-3d text-sm font-mono"
              value={draft.transactionDetails}
              onChange={(e) => setDraft({ ...draft, transactionDetails: e.target.value })}
            />
          </div>

          <div>
            <label className="label">Description of the Problem</label>
            <textarea
              rows={4}
              className="input-3d text-sm"
              value={draft.problemDescription}
              onChange={(e) => setDraft({ ...draft, problemDescription: e.target.value })}
            />
          </div>

          <div>
            <label className="label">Expected Resolution</label>
            <textarea
              rows={2}
              className="input-3d text-sm"
              value={draft.expectedResolution}
              onChange={(e) => setDraft({ ...draft, expectedResolution: e.target.value })}
            />
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="card-3d p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Supporting Evidence Checklist
            </h3>
            <ul className="space-y-2">
              {draft.evidenceChecklist.map((item, i) => (
                <li key={i}>
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!checked[i]}
                      onChange={() => setChecked((p) => ({ ...p, [i]: !p[i] }))}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span className={checked[i] ? "line-through text-slate-400" : ""}>{item}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-3d p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Export Preview</h3>
              <div className="flex items-center gap-2">
                <OriginAwareMenu
                  label={copied ? "✓ Copied" : "Export / Share"}
                  items={[
                    { label: "Copy Formal Complaint", onClick: copyAll },
                    { label: "Email to Bank Support", onClick: openEmailDraft },
                    { label: "Share via Mobile / WhatsApp", onClick: shareComplaint },
                    { label: "Download .txt File", onClick: downloadTxt },
                    { label: "Download Ombudsman Packet (.zip)", onClick: downloadOmbudsmanZip },
                    { label: "Print Official PDF", onClick: printPdf },
                    { label: "2FA Verify Export (482–916)", onClick: () => setShow2fa((v) => !v) },
                  ]}
                />
                <ButtonToProgress idleLabel="Print PDF" doneLabel="Opened" onRun={printPdf} />
              </div>
            </div>
            {show2fa && (
              <div className="pt-2">
                <AppleOtpVerify
                  expectedCode="482916"
                  title="Verify Account Export"
                  subtitle="Optional PayRakshak 2-step check (demo: 482–916)"
                  onSuccess={() => {
                    setTimeout(() => {
                      printPdf();
                      setShow2fa(false);
                    }, 900);
                  }}
                />
              </div>
            )}
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/70 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 max-h-64 overflow-y-auto">
              {fullText}
            </pre>
          </div>
        </div>
      </div>

      {/* RBI ₹100/Day Compensation & TAT Clause Inserter */}
      <TatTimelineCalculator onInsertClause={insertRbiClause} />
    </div>
  );
}
