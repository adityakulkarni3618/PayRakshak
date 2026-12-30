"use client";

import { useMemo, useState } from "react";
import { SearchExpand, TabPillGlide } from "@/components/motion/MicroInteractions";
import { useLang } from "@/components/LangProvider";

type SampleTxn = {
  id: string;
  externalRef: string;
  counterparty: string;
  vpa: string;
  amount: number;
  riskScore: number;
  riskLevel: "HIGH" | "MEDIUM" | "LOW";
  status: "FLAGGED" | "UNDER_REVIEW" | "VERIFIED";
  timestamp: string;
  category: string;
  complaintPrompt: string;
  factors: string[];
  aiExplanation: string;
};

const SYNTHETIC_TRANSACTIONS: SampleTxn[] = [
  {
    id: "TXN-8841",
    externalRef: "RRN635492018841",
    counterparty: "Google Pay P2P Transfer",
    vpa: "friend.gpay@okaxis",
    amount: 5000,
    riskScore: 68,
    riskLevel: "MEDIUM",
    status: "UNDER_REVIEW",
    timestamp: "Today, 14:22 IST",
    category: "Failed Transaction",
    complaintPrompt:
      "I transferred ₹5,000 to my friend through Google Pay. My account was debited, but the receiver hasn't received the money.",
    factors: ["Debit Without Credit", "NPCI T+1 Reversal Pending", "Unverified Source"],
    aiExplanation:
      "Sender ledger shows a ₹5,000 debit while beneficiary credit remains unconfirmed. Requires provider switch verification before reversal.",
  },
  {
    id: "TXN-9902",
    externalRef: "RRN635492019902",
    counterparty: "Unknown Collect Request",
    vpa: "kyc.refund99@ybl",
    amount: 14500,
    riskScore: 92,
    riskLevel: "HIGH",
    status: "FLAGGED",
    timestamp: "Today, 02:18 IST",
    category: "Unauthorized Transaction",
    complaintPrompt:
      "An unknown UPI transaction of ₹14,500 happened to kyc.refund99@ybl (Ref RRN635492019902) at 2:18 AM. I did not authorize this.",
    factors: ["Off-Hours (02:18 IST)", "Unrecognized Collect VPA", "High-Value Anomaly"],
    aiExplanation:
      "Off-hours high-value debit flagged as an unverified unauthorized allegation. Escalate to human fraud review and issuing bank helpline.",
  },
  {
    id: "TXN-7731",
    externalRef: "RRN635492017731",
    counterparty: "Metro Fresh Mart",
    vpa: "metromart@hdfcbank",
    amount: 2000,
    riskScore: 74,
    riskLevel: "HIGH",
    status: "FLAGGED",
    timestamp: "Today, 11:05 IST",
    category: "Duplicate Payment",
    complaintPrompt:
      "₹2,000 deducted twice for one payment at metromart@hdfcbank (Ref RRN635492017731).",
    factors: ["R001 Duplicate Ref", "60s Repeat Pattern", "Settlement Check"],
    aiExplanation:
      "Duplicate external reference RRN635492017731 detected within a 60-second window. Compare settlement entries before refunding.",
  },
  {
    id: "TXN-6610",
    externalRef: "RRN635492016610",
    counterparty: "QuickRide Mobility",
    vpa: "quickride@axisbank",
    amount: 3200,
    riskScore: 44,
    riskLevel: "MEDIUM",
    status: "UNDER_REVIEW",
    timestamp: "Yesterday, 19:40 IST",
    category: "Refund Delay",
    complaintPrompt:
      "I paid ₹3,200 to quickride@axisbank (Ref RRN635492016610) for a cancelled booking, and refund is delayed.",
    factors: ["R010 Status/Reversal Conflict", "T+3 Clearing Window"],
    aiExplanation:
      "Record shows REVERSED while reversal_status=NONE. Human reviewer should confirm credit posting on passbook.",
  },
  {
    id: "TXN-5104",
    externalRef: "RRN635492015104",
    counterparty: "City Pharmacy",
    vpa: "citypharma@sbi",
    amount: 420,
    riskScore: 14,
    riskLevel: "LOW",
    status: "VERIFIED",
    timestamp: "Yesterday, 16:12 IST",
    category: "Completed Payment",
    complaintPrompt:
      "Check status for ₹420 paid to citypharma@sbi (Ref RRN635492015104).",
    factors: ["Known Merchant VPA", "Normal Velocity"],
    aiExplanation:
      "No consistency anomalies detected on synthetic ledger sample.",
  },
];

const CATEGORY_DISTRIBUTION = [
  { label: "Failed Transaction", count: 42, pct: 38, color: "bg-sky-600" },
  { label: "Duplicate Payment", count: 24, pct: 22, color: "bg-amber-500" },
  { label: "Unauthorized Claim", count: 18, pct: 16, color: "bg-rose-500" },
  { label: "Refund Delay", count: 16, pct: 15, color: "bg-indigo-500" },
  { label: "Merchant Non-Delivery", count: 10, pct: 9, color: "bg-emerald-500" },
];

function scoreColors(level: SampleTxn["riskLevel"]) {
  if (level === "HIGH") {
    return {
      pill: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
      stroke: "#e11d48",
      text: "text-rose-600 dark:text-rose-400",
    };
  }
  if (level === "MEDIUM") {
    return {
      pill: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
      stroke: "#d97706",
      text: "text-amber-600 dark:text-amber-400",
    };
  }
  return {
    pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    stroke: "#059669",
    text: "text-emerald-600 dark:text-emerald-400",
  };
}

function statusPill(status: SampleTxn["status"]) {
  if (status === "FLAGGED") {
    return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30";
  }
  if (status === "UNDER_REVIEW") {
    return "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30";
  }
  return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
}

export default function RiskDashboardPreview({
  onSendToAi,
}: {
  onSendToAi: (promptText: string) => void;
}) {
  const { t } = useLang();
  const [filter, setFilter] = useState<"ALL" | SampleTxn["status"]>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(SYNTHETIC_TRANSACTIONS[1].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYNTHETIC_TRANSACTIONS.filter((t) => {
      if (filter !== "ALL" && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.counterparty.toLowerCase().includes(q) ||
        t.vpa.toLowerCase().includes(q) ||
        t.externalRef.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const selected =
    filtered.find((t) => t.id === selectedId) ||
    filtered[0] ||
    SYNTHETIC_TRANSACTIONS[0];
  const sc = scoreColors(selected.riskLevel);
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (selected.riskScore / 100) * circumference;

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 mb-2">
          {t("risk.badge")}
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          {t("risk.title")}
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {t("risk.subtitle")}
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Transaction Anomalies</div>
          <div className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {SYNTHETIC_TRANSACTIONS.filter((t) => t.status === "FLAGGED").length}
          </div>
          <div className="text-xs text-slate-500">Synthetic flagged alerts</div>
        </div>
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Duplicate Ref Warnings</div>
          <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">1</div>
          <div className="text-xs text-slate-500">R001 · RRN635492017731</div>
        </div>
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Unresolved Complaints</div>
          <div className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
            {SYNTHETIC_TRANSACTIONS.filter((t) => t.status !== "VERIFIED").length}
          </div>
          <div className="text-xs text-slate-500">Awaiting human review</div>
        </div>
        <div className="card-3d p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Target SLA Benchmark</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">48 Hours</div>
          <div className="text-xs text-slate-500">NPCI turnaround guideline</div>
        </div>
      </div>

      {/* Category Distribution + Anomaly Highlights (Finexa / Chargeflow inspired) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 card-3d p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Dispute Category Distribution (Synthetic Sample)
            </h3>
            <span className="text-[11px] font-mono text-slate-400">110 cases</span>
          </div>
          <div className="space-y-3 pt-1">
            {CATEGORY_DISTRIBUTION.map((c) => (
              <div key={c.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{c.label}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {c.count} ({c.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${c.color}`} style={{ width: `${c.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 card-3d p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Active Pattern &amp; Anomaly Warnings
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20">
              <div className="font-bold text-rose-800 dark:text-rose-300">
                Off-Hours High-Value Transfer · TXN-9902
              </div>
              <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                ₹14,500 debited at 02:18 IST to an unrecognized VPA (`kyc.refund99@ybl`). Prioritized for human verification.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20">
              <div className="font-bold text-amber-800 dark:text-amber-300">
                Repeated Payment &amp; Duplicate RRN Warning · TXN-7731
              </div>
              <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                Two ₹2,000 debits linked to `metromart@hdfcbank` within 60 seconds sharing `RRN635492017731`.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-sky-200 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/20">
              <div className="font-bold text-sky-800 dark:text-sky-300">
                Status / Reversal Field Conflict · TXN-6610
              </div>
              <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                Marked `REVERSED` while `reversal_status=NONE` (`R010_STATUS_REVERSAL_CONFLICT`). Verify bank credit line.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Cluster & Handle Risk Breakdown (SYNTHETIC Demo) */}
      <div className="card-3d p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              PSP Handle &amp; Split-Debit Cluster Signals (Synthetic Demo)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Groups synthetic alerts by sponsor handle &amp; rule cluster (`R017` split debits, `R018` switch failure bursts) — advisory only.
            </p>
          </div>
          <span className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-mono text-[10px]">
            SYNTHETIC · ADVISORY_ONLY
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {[
            { handle: "@ybl (Yes Bank / PhonePe)", rule: "R015 + Phishing Lure Cluster", exposed: "₹14,500", status: "Flagged" },
            { handle: "@hdfcbank (HDFC Direct)", rule: "R001 + R017 Split/Repeat Window", exposed: "₹4,000", status: "Flagged" },
            { handle: "@okaxis (Axis / GPay)", rule: "R018 Switch Reversal Watch", exposed: "₹5,000", status: "Under Review" },
          ].map((c) => (
            <div key={c.handle} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-mono font-bold text-slate-900 dark:text-white">{c.handle}</div>
              <div className="text-slate-600 dark:text-slate-400">{c.rule}</div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{c.exposed}</span>
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">{c.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Split View: Ledger Table + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-3d overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/50">
            <TabPillGlide
              tabs={[
                { id: "ALL", label: "ALL" },
                { id: "FLAGGED", label: "FLAGGED" },
                { id: "UNDER_REVIEW", label: "UNDER REVIEW" },
                { id: "VERIFIED", label: "VERIFIED" },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <SearchExpand
              value={query}
              onChange={setQuery}
              placeholder="Search VPA, RRN, category..."
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-950/30">
                  <th className="th">Transaction</th>
                  <th className="th">Risk</th>
                  <th className="th">Amount</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const active = t.id === selected.id;
                  const c = scoreColors(t.riskLevel);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedId(t.id)}
                      className={`cursor-pointer transition-colors ${
                        active
                          ? "bg-sky-50/80 dark:bg-sky-950/30"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <td className="td">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
                          {t.counterparty}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {t.vpa} · {t.timestamp}
                        </div>
                      </td>
                      <td className="td">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold ${c.pill}`}>
                          {t.riskScore}% {t.riskLevel}
                        </span>
                      </td>
                      <td className="td font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        ₹{t.amount.toLocaleString("en-IN")}
                      </td>
                      <td className="td">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${statusPill(t.status)}`}>
                          {t.status.replace(/_/g, " ")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right AI Transaction Explanation Drawer */}
        <div className="lg:col-span-5 card-3d p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  AI Transaction Explanation · {selected.id}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {selected.counterparty}
                </h3>
              </div>

              <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r={radius} fill="none" stroke="currentColor" strokeWidth="7" className="text-slate-200 dark:text-slate-800" />
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke={sc.stroke}
                    strokeWidth="7"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-sm font-bold ${sc.text}`}>{selected.riskScore}%</span>
                  <span className="text-[9px] font-semibold uppercase text-slate-500">Risk</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">Amount</div>
                <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                  ₹{selected.amount.toLocaleString("en-IN")}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500 dark:text-slate-400">UPI Reference</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                  {selected.externalRef}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Risk &amp; Consistency Signals
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selected.factors.map((f) => (
                  <span
                    key={f}
                    className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/60 text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-sky-800 dark:text-sky-300">AI Explanation: </span>
              {selected.aiExplanation}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSendToAi(selected.complaintPrompt)}
            className="btn-3d-primary w-full text-xs"
          >
            ⚡ Open in AI Copilot ➔
          </button>
        </div>
      </div>
    </div>
  );
}
