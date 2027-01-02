"use client";

import { useMemo, useState } from "react";
import { useLang } from "@/components/LangProvider";
import {
  ConsistencyFinding,
  detectRecurringAutopayPatterns,
  exportNormalizedCsv,
  LedgerTxn,
  parseTransactionCsv,
  reconcileSmsWithLedger,
  runDeterministicConsistencyChecks,
  SAMPLE_INDIAN_BANK_CSV,
  SAMPLE_STATEMENT_CSV,
} from "@/lib/consistencyRules";

type ExplanationOut = {
  summary: string;
  whatMayHaveHappened: string;
  recommendedCustomerSteps: string[];
  engineLabel: string;
};

function severityBadge(sev: ConsistencyFinding["severity"]) {
  if (sev === "HIGH") return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30";
  if (sev === "MEDIUM") return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30";
  if (sev === "LOW") return "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30";
  return "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/30";
}

export default function TransactionIntelView() {
  const { t } = useLang();
  const [csvText, setCsvText] = useState(SAMPLE_STATEMENT_CSV);
  const [complaintContext, setComplaintContext] = useState("FAILED_TRANSACTION");
  const [manualAmt, setManualAmt] = useState("");
  const [manualRef, setManualRef] = useState("");
  const [manualCp, setManualCp] = useState("");
  const [manualStatus, setManualStatus] = useState<LedgerTxn["status"]>("SUCCESS");
  const [smsAlertText, setSmsAlertText] = useState(
    "Rs.5000.00 debited from A/c XX4821 on 20-Dec to friend.gpay@okaxis UPI Ref RRN635492018841."
  );

  const parsed = useMemo(() => parseTransactionCsv(csvText), [csvText]);
  const [manualRows, setManualRows] = useState<LedgerTxn[]>([]);

  const allTxns = useMemo(
    () => [...manualRows, ...parsed.items],
    [manualRows, parsed.items]
  );

  const smsReconcile = useMemo(
    () => reconcileSmsWithLedger(smsAlertText, allTxns),
    [smsAlertText, allTxns]
  );

  const [selectedId, setSelectedId] = useState<string>("ROW-2");
  const selected = allTxns.find((t) => t.id === selectedId) || allTxns[0] || null;

  const findings = useMemo(() => {
    if (!selected) return [];
    return runDeterministicConsistencyChecks(selected, allTxns, complaintContext);
  }, [selected, allTxns, complaintContext]);

  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState<ExplanationOut | null>(null);

  function addManualTxn(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(manualAmt);
    if (!Number.isFinite(amt) || amt <= 0 || !manualCp.trim()) return;
    const newRow: LedgerTxn = {
      id: `MANUAL-${manualRows.length + 1}`,
      externalRef: manualRef.trim(),
      occurredAt: new Date().toISOString(),
      amount: amt,
      direction: "SENT",
      status: manualStatus,
      counterparty: manualCp.trim(),
      reversalStatus: "NONE",
      dataSource: "USER_IMPORTED",
    };
    setManualRows((prev) => [newRow, ...prev]);
    setSelectedId(newRow.id);
    setManualAmt("");
    setManualRef("");
    setManualCp("");
    setExplanation(null);
  }

  function handleCsvFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
        setExplanation(null);
      }
    };
    reader.readAsText(file);
  }

  async function explainWithAi() {
    if (!selected) return;
    setExplaining(true);
    try {
      const res = await fetch("/api/transaction-intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transaction: selected,
          findings,
          complaintNote: `User complaint context: ${complaintContext}`,
        }),
      });
      const data = await res.json();
      if (res.ok) setExplanation(data);
    } finally {
      setExplaining(false);
    }
  }

  const totalVolume = allTxns.reduce((acc, t) => acc + t.amount, 0);
  const autopayMatches = useMemo(() => detectRecurringAutopayPatterns(allTxns), [allTxns]);

  function downloadNormalizedCsv() {
    if (allTxns.length === 0) return;
    const csv = exportNormalizedCsv(allTxns);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "payrakshak-normalized-statement.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 mb-2">
          {t("analyzer.badge")}
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          {t("analyzer.title")}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {t("analyzer.subtitle")}
        </p>
      </div>

      {/* GLIB-inspired Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Records</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{allTxns.length}</div>
          <div className="text-xs text-slate-500">USER_IMPORTED / CSV</div>
        </div>
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Analyzed Volume</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            ₹{totalVolume.toLocaleString("en-IN")}
          </div>
          <div className="text-xs text-slate-500">INR UPI ledger</div>
        </div>
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Rule Findings (Selected)</div>
          <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">{findings.length}</div>
          <div className="text-xs text-slate-500">Consistency checks</div>
        </div>
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Complaint Context</div>
          <select
            aria-label="Complaint context"
            value={complaintContext}
            onChange={(e) => {
              setComplaintContext(e.target.value);
              setExplanation(null);
            }}
            className="input-3d !py-1 !px-2 mt-1 text-xs font-semibold"
          >
            <option value="FAILED_TRANSACTION">Failed Transaction</option>
            <option value="DUPLICATE_PAYMENT">Duplicate Payment</option>
            <option value="PENDING_TRANSACTION">Pending Transaction</option>
            <option value="UNAUTHORIZED_TRANSACTION">Unauthorized Claim</option>
          </select>
        </div>
      </div>

      {/* Input Controls: Upload/Paste CSV + Add Single Transaction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-3d p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Upload or Paste UPI / Indian Bank CSV Statement
              </h3>
              <span className="text-[11px] font-mono text-sky-700 dark:text-sky-400">
                Auto-detected: {parsed.detectedFormat === "INDIAN_BANK_STATEMENT" ? "Indian Bank Statement (SBI/HDFC/ICICI)" : "PayRakshak Standard CSV"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800">
                Upload .csv
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleCsvFile(e.target.files[0])}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setCsvText(SAMPLE_INDIAN_BANK_CSV);
                  setExplanation(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 hover:bg-amber-500/20"
              >
                Indian Bank CSV Sample
              </button>
              <button
                type="button"
                onClick={() => {
                  setCsvText(SAMPLE_STATEMENT_CSV);
                  setExplanation(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 hover:bg-sky-500/20"
              >
                Standard Sample
              </button>
              <button
                type="button"
                onClick={downloadNormalizedCsv}
                disabled={allTxns.length === 0}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Export Normalized CSV
              </button>
            </div>
          </div>
          <textarea
            aria-label="CSV statement records"
            rows={5}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setExplanation(null);
            }}
            className="input-3d font-mono text-[11px] leading-relaxed"
          />
          {parsed.errors.length > 0 && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              {parsed.errors[0]}
            </p>
          )}
        </div>

        <form onSubmit={addManualTxn} className="lg:col-span-5 card-3d p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Or Add a Transaction Manually
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              className="input-3d text-xs"
              placeholder="Amount (₹) e.g. 5000"
              inputMode="decimal"
              required
              value={manualAmt}
              onChange={(e) => setManualAmt(e.target.value)}
            />
            <select
              className="input-3d text-xs"
              value={manualStatus}
              onChange={(e) => setManualStatus(e.target.value as LedgerTxn["status"])}
            >
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILED">FAILED</option>
              <option value="PENDING">PENDING</option>
              <option value="REVERSED">REVERSED</option>
            </select>
          </div>
          <input
            className="input-3d text-xs"
            placeholder="Counterparty / VPA (e.g. merchant@okaxis)"
            required
            value={manualCp}
            onChange={(e) => setManualCp(e.target.value)}
          />
          <input
            className="input-3d text-xs font-mono"
            placeholder="UPI Ref / RRN (optional, tests R005 if blank)"
            value={manualRef}
            onChange={(e) => setManualRef(e.target.value)}
          />
          <button type="submit" className="btn-3d-secondary w-full text-xs">
            + Add &amp; Inspect Transaction
          </button>
        </form>
      </div>

      {/* Parsed Table + Consistency Findings & AI Explainer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 card-3d overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Select a Transaction to Inspect Rules
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="th">Counterparty / Ref</th>
                  <th className="th">Amount</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {allTxns.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => {
                      setSelectedId(t.id);
                      setExplanation(null);
                    }}
                    className={`cursor-pointer transition-colors ${
                      selected?.id === t.id
                        ? "bg-sky-50/80 dark:bg-sky-950/30"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <td className="td">
                      <div className="font-semibold text-xs text-slate-900 dark:text-white">{t.counterparty}</div>
                      <div className="text-[11px] font-mono text-slate-500">{t.externalRef || "NO RRN"}</div>
                    </td>
                    <td className="td text-xs font-bold">₹{t.amount.toLocaleString("en-IN")}</td>
                    <td className="td">
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 card-3d p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase text-slate-500">
                Deterministic Rule Engine · {selected?.id || "—"}
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {selected ? `${selected.counterparty} (₹${selected.amount.toLocaleString("en-IN")})` : "No transaction selected"}
              </h3>
            </div>
            <button
              type="button"
              disabled={!selected || explaining}
              onClick={explainWithAi}
              className="btn-3d-primary text-xs"
            >
              {explaining ? "Interpreting…" : "✨ Explain Findings with AI"}
            </button>
          </div>

          <ul className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {findings.map((f) => (
              <li key={f.ruleId + f.explanation} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{f.ruleId}</span>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${severityBadge(f.severity)}`}>
                    {f.severity} · {f.kind.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{f.explanation}</p>
                <p className="text-sky-700 dark:text-sky-400 font-medium">Next: {f.nextStep}</p>
              </li>
            ))}
          </ul>

          {explanation && (
            <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-900/60 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                  AI Interpretation of Rule Findings
                </span>
                <span className="text-[10px] font-mono text-sky-700 dark:text-sky-400">
                  {explanation.engineLabel}
                </span>
              </div>
              <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{explanation.summary}</p>
              <p className="text-slate-600 dark:text-slate-400">
                <b>What may have happened:</b> {explanation.whatMayHaveHappened}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* UPI AutoPay / Recurring Mandate Detector */}
      {autopayMatches.length > 0 && (
        <div className="card-3d p-5 space-y-3 border-indigo-200 dark:border-indigo-900/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                R016 · Recurring / UPI AutoPay Mandate Detector
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Detected {autopayMatches.length} Recurring Debit Pattern(s)
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {autopayMatches.map((m) => (
              <div key={m.counterparty + m.amount} className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900/50 space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">
                  {m.counterparty} · ₹{m.amount.toLocaleString("en-IN")} × {m.occurrences} debits
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  Dates: {m.dates.join(", ")}
                </div>
              </div>
            ))}
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="font-semibold text-slate-800 dark:text-slate-200">
              How to Pause or Revoke an Unwanted UPI AutoPay Mandate:
            </div>
            <p>• <b>Google Pay:</b> Profile → Autopay → Select mandate → Pause or Revoke Autopay.</p>
            <p>• <b>PhonePe:</b> Profile → AutoPay Settings → Select merchant → Pause / Delete AutoPay.</p>
            <p>• <b>Paytm / BHIM:</b> Search &ldquo;UPI Automatic Payments / Mandates&rdquo; → Cancel Mandate.</p>
          </div>
        </div>
      )}

      {/* 3-Way SMS / Alert <-> Statement CSV Reconciler */}
      <div className="card-3d p-5 space-y-3 border-sky-200 dark:border-sky-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              3-WAY DETERMINISTIC RECONCILER · BANK SMS ↔ CSV STATEMENT
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              Match Bank Debit SMS Against Imported Statement Entries
            </h3>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              smsReconcile.statusConflict
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
            }`}
          >
            {smsReconcile.matchKind.replace(/_/g, " ")}
          </span>
        </div>

        <textarea
          rows={2}
          aria-label="Paste bank UPI debit SMS alert to reconcile"
          className="input-3d text-xs font-mono"
          value={smsAlertText}
          onChange={(e) => setSmsAlertText(e.target.value)}
          placeholder="Paste bank SMS (e.g. Rs.5000.00 debited to friend@okaxis UPI Ref 635492018841)"
        />

        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white">
            {smsReconcile.summary}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Extracted from SMS: Amount {smsReconcile.parsedAmount ? `₹${smsReconcile.parsedAmount}` : "—"} · RRN{" "}
            {smsReconcile.parsedRef || "—"} · VPA {smsReconcile.parsedVpa || "—"} · Mode:{" "}
            <span className="font-mono">{smsReconcile.executionMode}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
