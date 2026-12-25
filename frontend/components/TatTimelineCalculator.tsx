"use client";

import { useMemo, useState } from "react";
import { buildRbiTatClause, calculateNpciTimeline } from "@/lib/tatCalculator";

export default function TatTimelineCalculator({
  defaultCategory = "FAILED_TRANSACTION",
  defaultDate,
  onInsertClause,
}: {
  defaultCategory?: string;
  defaultDate?: string;
  onInsertClause?: (clause: string) => void;
}) {
  const [dateStr, setDateStr] = useState(() => {
    if (defaultDate) return defaultDate.slice(0, 10);
    const d = new Date();
    d.setDate(d.getDate() - 3);
    return d.toISOString().slice(0, 10);
  });
  const [cat, setCat] = useState(defaultCategory || "FAILED_TRANSACTION");
  const [copiedClause, setCopiedClause] = useState(false);

  const summary = useMemo(() => calculateNpciTimeline(dateStr, cat), [dateStr, cat]);
  const clause = useMemo(() => buildRbiTatClause(summary), [summary]);

  function copyClause() {
    navigator.clipboard?.writeText(clause).then(() => {
      setCopiedClause(true);
      setTimeout(() => setCopiedClause(false), 1800);
    });
  }

  return (
    <div className="card-3d p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
            NPCI / RBI Turnaround Time (TAT) &amp; ₹100/Day Compensation Calculator
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
            Exact Escalation Deadlines &amp; Delay Compensation Check
          </h3>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            summary.ombudsmanEligible
              ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
              : summary.autoReversalOverdue
              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
          }`}
        >
          {summary.currentStageLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="tat-date">
            Transaction Date
          </label>
          <input
            id="tat-date"
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="input-3d text-xs"
          />
        </div>
        <div>
          <label className="label" htmlFor="tat-cat">
            Dispute Type
          </label>
          <select
            id="tat-cat"
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="input-3d text-xs"
          >
            <option value="FAILED_TRANSACTION">Failed UPI Debit</option>
            <option value="DUPLICATE_PAYMENT">Duplicate Debit</option>
            <option value="REFUND_DELAY">Merchant Refund Delay</option>
            <option value="UNAUTHORIZED_TRANSACTION">Unauthorized Debit</option>
          </select>
        </div>
      </div>

      {/* RBI ₹100/Day Compensation Strip */}
      {summary.compensationEligibleCategory && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-amber-900 dark:text-amber-200">
              {summary.overdueDaysBeyondT1 > 0
                ? `Estimated RBI Delay Compensation: ₹${summary.estimatedCompensationInr.toLocaleString("en-IN")} (${summary.overdueDaysBeyondT1} day(s) × ₹100/day)`
                : "Within RBI T+1 Auto-Reversal Window (₹100/day applies if delayed past T+1)"}
            </div>
            <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
              Advisory estimate per RBI Circular DPSS.CO.PD No.629/02.14.006/2019-20 (subject to bank switch verification).
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onInsertClause && (
              <button
                type="button"
                onClick={() => onInsertClause(clause)}
                className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold"
              >
                Add RBI Clause to Complaint
              </button>
            )}
            <button
              type="button"
              onClick={copyClause}
              className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-semibold text-amber-900 dark:text-amber-200"
            >
              {copiedClause ? "✓ Copied Clause" : "Copy RBI Clause"}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        {summary.milestones.map((m) => (
          <div
            key={m.code}
            className={`p-3 rounded-xl border text-xs space-y-1 ${
              m.reached
                ? "bg-sky-50/70 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900/60"
                : "bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-sky-700 dark:text-sky-400">{m.code}</span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {m.dateLabel}
              </span>
            </div>
            <div className="font-semibold text-slate-900 dark:text-white">{m.label}</div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              {m.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
