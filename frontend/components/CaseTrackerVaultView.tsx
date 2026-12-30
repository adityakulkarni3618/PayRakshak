"use client";

import { useEffect, useMemo, useState } from "react";
import { StructuredComplaintDraft } from "@/lib/disputeAnalyzer";
import { calculateNpciTimeline } from "@/lib/tatCalculator";
import { findBankDirectoryEntry } from "@/lib/bankGrievanceDirectory";
import { UserProfileData } from "@/lib/userProfile";
import {
  buildEscalationDraftForCase,
  buildWrongTransferRecallDraft,
  loadLocalCases,
  LocalVaultCase,
  removeLocalCase,
  sanitizeVaultCaseInput,
  saveLocalCase,
  STAGE_LABELS,
  updateLocalCaseStage,
  VaultCaseCategory,
  VaultCaseStage,
} from "@/lib/localCaseVault";
import { MagneticButton, TabPillGlide } from "@/components/motion/MicroInteractions";

export default function CaseTrackerVaultView({
  userProfile,
  onSendDraftToGenerator,
}: {
  userProfile?: UserProfileData;
  onSendDraftToGenerator: (draft: StructuredComplaintDraft, rawPrompt: string) => void;
}) {
  const [subTab, setSubTab] = useState<"vault" | "wrong_vpa">("vault");
  const [cases, setCases] = useState<LocalVaultCase[]>([]);

  // Quick-add form state
  const [title, setTitle] = useState("GPay Failed Transfer Not Auto-Reversed");
  const [rrn, setRrn] = useState("635492018472");
  const [amountInr, setAmountInr] = useState("5000");
  const [bankName, setBankName] = useState(userProfile?.primaryBank || "HDFC Bank");
  const [pspApp, setPspApp] = useState(userProfile?.preferredPsp || "Google Pay");
  const [category, setCategory] = useState<VaultCaseCategory>("FAILED_TRANSACTION");
  const [txnDate, setTxnDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 4);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState("Debited from bank; receiver confirmed amount was not credited.");

  // Wrong-VPA Mistaken Transfer SOP form
  const [wrongAmount, setWrongAmount] = useState("3500");
  const [wrongRrn, setWrongRrn] = useState("635519204411");
  const [wrongDate, setWrongDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [intendedVpa, setIntendedVpa] = useState("ramesh.kirana@okaxis");
  const [wrongVpa, setWrongVpa] = useState("ramesh.kiran@okaxis");
  const [wrongBank, setWrongBank] = useState(userProfile?.primaryBank || "SBI");

  useEffect(() => {
    const loaded = loadLocalCases();
    if (loaded.length === 0) {
      const seedCase = sanitizeVaultCaseInput({
        title: "Sample: Failed GPay Transfer Beyond T+1 Window",
        rrn: "635492018472",
        amountInr: "5000",
        bankName: userProfile?.primaryBank || "HDFC Bank",
        pspApp: userProfile?.preferredPsp || "Google Pay",
        category: "FAILED_TRANSACTION",
        txnDate: (() => {
          const d = new Date();
          d.setDate(d.getDate() - 4);
          return d.toISOString().slice(0, 10);
        })(),
        stage: "PSP_RAISED",
        notes: "Local demo case — edit or delete anytime. Calculates live NPCI T+1/T+5/T+30 SLA.",
      });
      setCases(saveLocalCase(seedCase));
    } else {
      setCases(loaded);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wrongHandleMeta = useMemo(() => {
    const clean = wrongVpa.trim().toLowerCase();
    const at = clean.indexOf("@");
    const handle = at > 0 && !clean.slice(at + 1).includes(".") ? clean.slice(at + 1) : "";
    const bankMatch = findBankDirectoryEntry(wrongBank);
    return handle ? { vpa: clean, handle, bankMatch } : null;
  }, [wrongVpa, wrongBank]);

  function addCase(e: React.FormEvent) {
    e.preventDefault();
    const item = sanitizeVaultCaseInput({
      title,
      rrn,
      amountInr,
      bankName,
      pspApp,
      category,
      txnDate,
      stage: "PSP_RAISED",
      notes,
    });
    setCases(saveLocalCase(item));
  }

  const totalAccruedPenalty = useMemo(() => {
    return cases
      .filter((c) => c.stage !== "CLOSED_RESOLVED")
      .reduce((acc, c) => acc + calculateNpciTimeline(c.txnDate, c.category).estimatedCompensationInr, 0);
  }, [cases]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 mb-2">
            REAL-WORLD CONSUMER TOOLKIT · OFFLINE SLA VAULT &amp; WRONG-VPA RECOVERY
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Dispute SLA Case Vault &amp; Mistaken Transfer SOP
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track real disputes privately in your browser with live NPCI T+1 / T+5 / T+30 countdowns, ₹100/day delay compensation tracking, and official Wrong-VPA recall letters.
          </p>
        </div>

        <TabPillGlide
          value={subTab}
          onChange={setSubTab}
          tabs={[
            { id: "vault", label: `My SLA Vault (${cases.length})` },
            { id: "wrong_vpa", label: "Wrong-VPA Transfer SOP" },
          ]}
        />
      </div>

      {subTab === "vault" ? (
        <div className="space-y-6">
          {/* Summary KPI strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="card-3d p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Tracked Open Cases
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {cases.filter((c) => c.stage !== "CLOSED_RESOLVED").length}
              </div>
              <div className="text-xs text-slate-500">Saved locally (no UPI PIN/OTP stored)</div>
            </div>
            <div className="card-3d p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Est. RBI Delay Penalty
              </div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                ₹{totalAccruedPenalty.toLocaleString("en-IN")}
              </div>
              <div className="text-xs text-slate-500">Advisory ₹100/day past T+1 auto-reversal</div>
            </div>
            <div className="card-3d p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Ombudsman Eligible
              </div>
              <div className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {
                  cases.filter(
                    (c) =>
                      c.stage !== "CLOSED_RESOLVED" &&
                      calculateNpciTimeline(c.txnDate, c.category).ombudsmanEligible
                  ).length
                }
              </div>
              <div className="text-xs text-slate-500">Cases past 30-day RBI CMS threshold</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Add Dispute Form */}
            <form onSubmit={addCase} className="lg:col-span-5 card-3d p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                + Add UPI Dispute to Private Vault
              </h3>
              <div>
                <label className="label" htmlFor="v-title">Case Title</label>
                <input
                  id="v-title"
                  className="input-3d text-xs"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="label" htmlFor="v-amt">Amount (₹)</label>
                  <input
                    id="v-amt"
                    className="input-3d text-xs"
                    inputMode="decimal"
                    required
                    value={amountInr}
                    onChange={(e) => setAmountInr(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="v-rrn">12-Digit RRN</label>
                  <input
                    id="v-rrn"
                    className="input-3d text-xs font-mono"
                    required
                    value={rrn}
                    onChange={(e) => setRrn(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="label" htmlFor="v-bank">Issuing Bank</label>
                  <input
                    id="v-bank"
                    className="input-3d text-xs"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="v-date">Debit Date</label>
                  <input
                    id="v-date"
                    type="date"
                    className="input-3d text-xs"
                    value={txnDate}
                    onChange={(e) => setTxnDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="label" htmlFor="v-psp">PSP App</label>
                  <input
                    id="v-psp"
                    className="input-3d text-xs"
                    value={pspApp}
                    onChange={(e) => setPspApp(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="v-cat">Dispute Category</label>
                  <select
                    id="v-cat"
                    className="input-3d text-xs"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VaultCaseCategory)}
                  >
                    <option value="FAILED_TRANSACTION">Failed Transfer (Debit no Credit)</option>
                    <option value="DUPLICATE_PAYMENT">Duplicate Debit</option>
                    <option value="REFUND_DELAY">Merchant Refund Delay</option>
                    <option value="UNAUTHORIZED_TRANSACTION">Unauthorized / Scam Debit</option>
                    <option value="WRONG_RECIPIENT_TRANSFER">Wrong Recipient (Mistaken VPA)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="v-notes">Notes (PIN/OTP auto-redacted)</label>
                <textarea
                  id="v-notes"
                  rows={2}
                  className="input-3d text-xs"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <MagneticButton type="submit" className="btn-3d-primary w-full text-xs">
                Save Dispute to Local SLA Vault
              </MagneticButton>
            </form>

            {/* Saved Cases List */}
            <div className="lg:col-span-7 space-y-3">
              {cases.length === 0 ? (
                <div className="card-3d p-6 text-center text-xs text-slate-500">
                  No disputes saved locally yet. Add your UPI RRN and debit date on the left to start tracking RBI SLA deadlines.
                </div>
              ) : (
                cases.map((item) => {
                  const sla = calculateNpciTimeline(item.txnDate, item.category);
                  return (
                    <div key={item.id} className="card-3d p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                              {item.id}
                            </span>
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              RRN: {item.rrn}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                            {item.title}
                          </h4>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            ₹{Number(item.amountInr || 0).toLocaleString("en-IN")} · {item.bankName} ({item.pspApp}) · Debit: {item.txnDate}
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                            item.stage === "CLOSED_RESOLVED"
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                              : sla.ombudsmanEligible
                              ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
                              : sla.autoReversalOverdue
                              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                              : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30"
                          }`}
                        >
                          {item.stage === "CLOSED_RESOLVED" ? "Resolved" : sla.currentStageLabel}
                        </span>
                      </div>

                      {sla.compensationEligibleCategory && sla.estimatedCompensationInr > 0 && item.stage !== "CLOSED_RESOLVED" && (
                        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                          ⏱️ <b>T+1 Reversal Overdue ({sla.overdueDaysBeyondT1} day(s)):</b> Advisory RBI delay penalty estimate is <b>₹{sla.estimatedCompensationInr.toLocaleString("en-IN")}</b> (₹100/day).
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-[11px] font-semibold text-slate-500" htmlFor={`stage-${item.id}`}>
                            Stage:
                          </label>
                          <select
                            id={`stage-${item.id}`}
                            value={item.stage}
                            onChange={(e) => setCases(updateLocalCaseStage(item.id, e.target.value as VaultCaseStage))}
                            className="input-3d !w-auto !py-1 !px-2 text-xs"
                          >
                            {Object.entries(STAGE_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const draft = buildEscalationDraftForCase(item);
                              onSendDraftToGenerator(draft, item.title);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                          >
                            Draft Escalation Letter ➔
                          </button>
                          <button
                            type="button"
                            onClick={() => setCases(removeLocalCase(item.id))}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:text-rose-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Wrong-Recipient Mistaken UPI Transfer SOP & Consent Letter Builder */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 card-3d p-5 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                NPCI MISTAKEN CREDIT RECOVERY SOP (ADVISORY_ONLY)
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Sent Money to the Wrong VPA or Mobile Number?
              </h3>
            </div>

            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <div className="font-bold">⚠️ Anti-Scam Warning for Mistaken Transfers</div>
              <p>
                Banks <b>cannot forcefully reverse</b> a settled UPI transfer without beneficiary bank coordination &amp; consent. Never pay an unknown caller&apos;s &ldquo;refund QR/collect request&rdquo; or enter your UPI PIN to get your money back.
              </p>
            </div>

            <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed list-decimal pl-4">
              <li>
                <b>Save exact evidence:</b> Screenshot the 12-digit UPI RRN, wrong VPA handle, timestamp, and intended payee VPA.
              </li>
              <li>
                <b>Raise ticket inside your PSP app immediately</b> AND email/visit your issuing bank branch requesting a <b>NPCI Mistaken Credit Consent Recall</b> (your bank forwards it to the receiver&apos;s bank).
              </li>
              <li>
                <b>Check receiver bank handle automatically:</b> PayRakshak identifies the beneficiary&apos;s sponsor bank below so your complaint reaches the right Nodal desk.
              </li>
              <li>
                <b>Escalate to RBI Ombudsman (`cms.rbi.org.in`)</b> if your bank fails to log or reply to your recall request within 30 days.
              </li>
            </ol>
          </div>

          <div className="lg:col-span-6 card-3d p-5 space-y-3.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Generate Beneficiary-Bank Consent Recall Request
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="label" htmlFor="wv-amt">Amount Sent (₹)</label>
                <input id="wv-amt" className="input-3d text-xs" value={wrongAmount} onChange={(e) => setWrongAmount(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="wv-rrn">12-Digit RRN</label>
                <input id="wv-rrn" className="input-3d text-xs font-mono" value={wrongRrn} onChange={(e) => setWrongRrn(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="label" htmlFor="wv-bank">Your Bank</label>
                <input id="wv-bank" className="input-3d text-xs" value={wrongBank} onChange={(e) => setWrongBank(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="wv-date">Transfer Date</label>
                <input id="wv-date" type="date" className="input-3d text-xs" value={wrongDate} onChange={(e) => setWrongDate(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="label" htmlFor="wv-int">Intended UPI VPA</label>
                <input id="wv-int" className="input-3d text-xs font-mono" value={intendedVpa} onChange={(e) => setIntendedVpa(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="wv-wrong">Wrong Recipient VPA</label>
                <input id="wv-wrong" className="input-3d text-xs font-mono" value={wrongVpa} onChange={(e) => setWrongVpa(e.target.value)} />
              </div>
            </div>

            {wrongHandleMeta && (
              <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-3 text-xs space-y-1">
                <div className="font-semibold text-sky-900 dark:text-sky-200">
                  Target VPA: {wrongHandleMeta.vpa} (Handle @{wrongHandleMeta.handle})
                </div>
                <div className="text-sky-800 dark:text-sky-300">
                  {wrongHandleMeta.bankMatch
                    ? `Issuing Bank Desk: ${wrongHandleMeta.bankMatch.name} (${wrongHandleMeta.bankMatch.upiChannelTip})`
                    : "Verify the sponsor bank behind @" + wrongHandleMeta.handle + " inside UPI Scam Shield."}
                </div>
              </div>
            )}

            <MagneticButton
              type="button"
              onClick={() => {
                const draft = buildWrongTransferRecallDraft({
                  amountInr: wrongAmount,
                  rrn: wrongRrn,
                  txnDate: wrongDate,
                  intendedVpa,
                  wrongVpa,
                  issuingBank: wrongBank,
                });
                onSendDraftToGenerator(
                  draft,
                  `Mistaken UPI transfer of ₹${wrongAmount} to ${wrongVpa} instead of ${intendedVpa} (RRN ${wrongRrn}).`
                );
              }}
              className="btn-3d-primary w-full text-xs"
            >
              ✨ Generate Recall Letter in Complaint Builder ➔
            </MagneticButton>
          </div>
        </div>
      )}
    </div>
  );
}
