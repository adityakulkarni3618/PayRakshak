export type TatMilestone = {
  code: "T0" | "T1" | "T5" | "T30";
  label: string;
  dateLabel: string;
  description: string;
  reached: boolean;
};

export type TatSummary = {
  milestones: TatMilestone[];
  currentStageLabel: string;
  autoReversalOverdue: boolean;
  ombudsmanEligible: boolean;
  overdueDaysBeyondT1: number;
  estimatedCompensationInr: number;
  compensationEligibleCategory: boolean;
};

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

function fmtDay(d: Date): string {
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Computes RBI / NPCI Turnaround Time (TAT) dispute milestones & ₹100/day delay compensation
 * under RBI Circular DPSS.CO.PD No.629/02.14.006/2019-20.
 */
export function calculateNpciTimeline(
  txnDateStr: string,
  categoryCode = "FAILED_TRANSACTION",
  nowDate: Date = new Date()
): TatSummary {
  const parsed = new Date(txnDateStr);
  const base = Number.isNaN(parsed.getTime()) ? nowDate : parsed;

  const t1 = addDays(base, 1);
  const t5 = addDays(base, 5);
  const t30 = addDays(base, 30);

  const isFailedOrDup =
    categoryCode === "FAILED_TRANSACTION" || categoryCode === "DUPLICATE_PAYMENT";

  const reachedT1 = nowDate.getTime() >= t1.getTime();
  const reachedT5 = nowDate.getTime() >= t5.getTime();
  const reachedT30 = nowDate.getTime() >= t30.getTime();

  const msBeyondT1 = Math.max(0, nowDate.getTime() - t1.getTime());
  const overdueDaysBeyondT1 = isFailedOrDup ? Math.floor(msBeyondT1 / (1000 * 60 * 60 * 24)) : 0;
  const estimatedCompensationInr = overdueDaysBeyondT1 * 100;

  const milestones: TatMilestone[] = [
    {
      code: "T0",
      label: "T+0 · Transaction Initiated",
      dateLabel: fmtDay(base),
      description: "Debit occurred; save the 12-digit UPI RRN and avoid repeating payment.",
      reached: true,
    },
    {
      code: "T1",
      label: isFailedOrDup
        ? "T+1 Day · RBI Auto-Reversal Window"
        : "T+1 Day · Initial PSP Dispute Filing",
      dateLabel: fmtDay(t1),
      description: isFailedOrDup
        ? "Failed UPI debits without beneficiary credit should auto-reverse by T+1 day (₹100/day delay compensation applies thereafter)."
        : "Raise an in-app dispute ticket with your RRN and order details.",
      reached: reachedT1,
    },
    {
      code: "T5",
      label: "T+5 Days · Bank Grievance Escalation",
      dateLabel: fmtDay(t5),
      description:
        "If unresolved after 5 days, escalate with the generated formal complaint to your bank's Nodal Officer.",
      reached: reachedT5,
    },
    {
      code: "T30",
      label: "T+30 Days · RBI Integrated Ombudsman",
      dateLabel: fmtDay(t30),
      description:
        "Eligible to escalate to cms.rbi.org.in if the bank fails to resolve or rejects unsatisfactorily.",
      reached: reachedT30,
    },
  ];

  let currentStageLabel = "Within T+1 Auto-Reversal Window";
  if (reachedT30) {
    currentStageLabel = "RBI Ombudsman Escalation Eligible (30+ days)";
  } else if (reachedT5) {
    currentStageLabel = "Escalate to Issuing Bank Nodal / Grievance Cell";
  } else if (reachedT1) {
    currentStageLabel = isFailedOrDup
      ? "T+1 Auto-Reversal Window Passed — File Bank Dispute"
      : "T+1 Passed — Submit Formal Complaint with RRN";
  }

  return {
    milestones,
    currentStageLabel,
    autoReversalOverdue: isFailedOrDup && reachedT1,
    ombudsmanEligible: reachedT30,
    overdueDaysBeyondT1,
    estimatedCompensationInr,
    compensationEligibleCategory: isFailedOrDup,
  };
}

export function buildRbiTatClause(summary: TatSummary): string {
  if (!summary.compensationEligibleCategory || summary.overdueDaysBeyondT1 <= 0) {
    return "Kindly confirm settlement status and initiate auto-reversal within the RBI Turnaround Time (T+1 day) framework.";
  }
  return `As the transaction remains unresolved ${summary.overdueDaysBeyondT1} day(s) beyond the RBI T+1 auto-reversal deadline, please also review ₹${summary.estimatedCompensationInr.toLocaleString(
    "en-IN"
  )} (₹100/day) delay compensation applicability under the RBI Harmonisation of TAT Circular (DPSS.CO.PD No.629/02.14.006/2019-20).`;
}
