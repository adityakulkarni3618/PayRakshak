export type LedgerTxn = {
  id: string;
  externalRef: string;
  occurredAt: string;
  amount: number;
  direction: "SENT" | "RECEIVED";
  status: "SUCCESS" | "FAILED" | "PENDING" | "REVERSED";
  counterparty: string;
  reversalStatus: "NONE" | "PENDING" | "COMPLETED" | "UNKNOWN";
  dataSource: "SYNTHETIC" | "USER_IMPORTED";
};

export type ConsistencyFinding = {
  ruleId: string;
  severity: "HIGH" | "MEDIUM" | "LOW" | "INFO";
  kind:
    | "CONFIRMED_INCONSISTENCY"
    | "POSSIBLE_ANOMALY"
    | "MISSING_INFORMATION"
    | "UNVERIFIED_ALLEGATION";
  explanation: string;
  fields: string[];
  sourceIds: string[];
  nextStep: string;
};

export const SAMPLE_STATEMENT_CSV = `external_ref,occurred_at,amount,direction,status,counterparty,reversal_status
RRN635492018841,2026-12-20T14:22:00+05:30,5000.00,SENT,FAILED,friend.gpay@okaxis,PENDING
RRN635492017731,2026-12-20T11:05:00+05:30,2000.00,SENT,SUCCESS,metromart@hdfcbank,NONE
RRN635492017731,2026-12-20T11:06:00+05:30,2000.00,SENT,SUCCESS,metromart@hdfcbank,NONE
RRN635492019902,2026-12-20T02:18:00+05:30,14500.00,SENT,SUCCESS,kyc.refund99@ybl,NONE
RRN635492016610,2026-12-19T19:40:00+05:30,3200.00,SENT,REVERSED,quickride@axisbank,NONE`;

/**
 * Parse a user-supplied CSV bank/UPI statement.
 * Rows imported from CSV are always tagged USER_IMPORTED (never PROVIDER_VERIFIED).
 */
export function parseTransactionCsv(csvText: string): {
  items: LedgerTxn[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      items: [],
      errors: ["CSV must contain a header row and at least one transaction row."],
    };
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);

  const iRef = idx("external_ref");
  const iDate = idx("occurred_at");
  const iAmt = idx("amount");
  const iDir = idx("direction");
  const iStatus = idx("status");
  const iCp = idx("counterparty");
  const iRev = idx("reversal_status");

  if (iAmt === -1 || iStatus === -1 || iCp === -1) {
    return {
      items: [],
      errors: [
        "Missing required columns. Expected at least: amount, status, counterparty (optional: external_ref, occurred_at, direction, reversal_status).",
      ],
    };
  }

  const items: LedgerTxn[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length && items.length < 200; r++) {
    const cols = lines[r].split(",").map((c) => c.trim());
    const amt = Number(cols[iAmt]);
    if (!Number.isFinite(amt) || amt <= 0) {
      errors.push(`Row ${r + 1}: invalid positive amount "${cols[iAmt] || ""}"`);
      continue;
    }
    const rawStatus = (cols[iStatus] || "PENDING").toUpperCase();
    const status: LedgerTxn["status"] =
      rawStatus === "SUCCESS" || rawStatus === "FAILED" || rawStatus === "REVERSED"
        ? rawStatus
        : "PENDING";

    const rawDir = (iDir >= 0 ? cols[iDir] : "SENT").toUpperCase();
    const direction: LedgerTxn["direction"] = rawDir === "RECEIVED" ? "RECEIVED" : "SENT";

    const rawRev = (iRev >= 0 ? cols[iRev] : "UNKNOWN").toUpperCase();
    const reversalStatus: LedgerTxn["reversalStatus"] =
      rawRev === "NONE" || rawRev === "PENDING" || rawRev === "COMPLETED"
        ? rawRev
        : "UNKNOWN";

    items.push({
      id: `ROW-${r}`,
      externalRef: iRef >= 0 ? cols[iRef] || "" : "",
      occurredAt: iDate >= 0 && cols[iDate] ? cols[iDate] : new Date().toISOString(),
      amount: amt,
      direction,
      status,
      counterparty: cols[iCp] || "Unknown Counterparty",
      reversalStatus,
      dataSource: "USER_IMPORTED",
    });
  }

  return { items, errors };
}

/**
 * Deterministic transaction consistency engine (TypeScript mirror of backend/app/services/consistency.py).
 * Never labels any record as confirmed fraud; emits stable rule IDs, evidence refs, and next steps.
 */
export function runDeterministicConsistencyChecks(
  target: LedgerTxn,
  allTxns: LedgerTxn[],
  reportedCategoryCode?: string
): ConsistencyFinding[] {
  const out: ConsistencyFinding[] = [];
  const others = allTxns.filter((t) => t.id !== target.id);

  // R001: Duplicate external reference
  const sameRef = others.filter(
    (t) => target.externalRef && t.externalRef && t.externalRef === target.externalRef
  );
  if (sameRef.length > 0) {
    out.push({
      ruleId: "R001_DUPLICATE_EXTERNAL_REF",
      severity: "MEDIUM",
      kind: "POSSIBLE_ANOMALY",
      explanation: `${sameRef.length} other record(s) share external reference ${target.externalRef}. This may indicate a duplicated statement entry or duplicate debit requiring switch verification.`,
      fields: ["external_ref"],
      sourceIds: [target.id, ...sameRef.map((t) => t.id)],
      nextStep: "Verify underlying settlement records with the payment provider before concluding a duplicate charge.",
    });
  }

  // R002: Similar amount & counterparty within 10 minutes
  const targetTs = Date.parse(target.occurredAt);
  const similar = others.filter((t) => {
    if (sameRef.includes(t)) return false;
    if (t.amount !== target.amount || t.counterparty !== target.counterparty || t.direction !== target.direction) {
      return false;
    }
    const ts = Date.parse(t.occurredAt);
    if (!Number.isFinite(targetTs) || !Number.isFinite(ts)) return false;
    return Math.abs(ts - targetTs) <= 10 * 60 * 1000;
  });
  if (similar.length > 0) {
    out.push({
      ruleId: "R002_SIMILAR_TXN_WINDOW",
      severity: "LOW",
      kind: "POSSIBLE_ANOMALY",
      explanation: `${similar.length} other transaction(s) with identical amount (₹${target.amount}) and counterparty occurred within 10 minutes.`,
      fields: ["amount", "counterparty", "occurred_at"],
      sourceIds: [target.id, ...similar.map((t) => t.id)],
      nextStep: "Compare both UPI RRN numbers and confirm with the user whether two separate payments were intended.",
    });
  }

  // R003 / R012: Status contradicts complaint
  if (reportedCategoryCode === "FAILED_TRANSACTION" && target.status === "SUCCESS") {
    out.push({
      ruleId: "R003_STATUS_CONTRADICTS_COMPLAINT",
      severity: "MEDIUM",
      kind: "POSSIBLE_ANOMALY",
      explanation: "The complaint describes a failed payment, but the available ledger record shows SUCCESS.",
      fields: ["status"],
      sourceIds: [target.id],
      nextStep: "Confirm final settlement status with the acquiring bank / NPCI switch before escalating.",
    });
  }
  if (reportedCategoryCode === "PENDING_TRANSACTION" && target.status !== "PENDING") {
    out.push({
      ruleId: "R012_PENDING_CONTRADICTS_RECORD",
      severity: "LOW",
      kind: "POSSIBLE_ANOMALY",
      explanation: `The complaint reports a pending payment, while the record shows ${target.status}.`,
      fields: ["status"],
      sourceIds: [target.id],
      nextStep: "Share the updated terminal ledger status and verify beneficiary credit.",
    });
  }

  // R010: Reversed status vs NONE reversal_status conflict
  if (target.status === "REVERSED" && target.reversalStatus === "NONE") {
    out.push({
      ruleId: "R010_STATUS_REVERSAL_CONFLICT",
      severity: "HIGH",
      kind: "CONFIRMED_INCONSISTENCY",
      explanation: "The record is marked REVERSED while reversal_status is NONE. These fields contradict each other.",
      fields: ["status", "reversal_status"],
      sourceIds: [target.id],
      nextStep: "Re-verify the reversal credit entry directly with the issuing bank statement.",
    });
  }

  // R005: Missing external UPI reference
  if (!target.externalRef) {
    out.push({
      ruleId: "R005_MISSING_REFERENCE",
      severity: "LOW",
      kind: "MISSING_INFORMATION",
      explanation: "No 12-digit UPI reference (RRN) is recorded for this transaction.",
      fields: ["external_ref"],
      sourceIds: [target.id],
      nextStep: "Retrieve the UPI Reference / UTR from Google Pay, PhonePe, Paytm, or bank SMS.",
    });
  }

  // R006: Unverified source (never PROVIDER_VERIFIED)
  out.push({
    ruleId: "R006_UNVERIFIED_SOURCE",
    severity: "INFO",
    kind: "MISSING_INFORMATION",
    explanation: `Record source is ${target.dataSource}, not PROVIDER_VERIFIED. Switch status must be confirmed by the bank or payment provider.`,
    fields: ["data_source"],
    sourceIds: [target.id],
    nextStep: "Confirm authoritative settlement status with your issuing bank or PSP.",
  });

  // R015: Unusual late-night high-value pattern (possible anomaly, never fraud confirmation)
  if (Number.isFinite(targetTs)) {
    const hr = new Date(targetTs).getHours();
    if ((hr >= 0 && hr < 5) && target.amount >= 5000) {
      out.push({
        ruleId: "R015_OFF_HOURS_HIGH_VALUE",
        severity: "MEDIUM",
        kind: "POSSIBLE_ANOMALY",
        explanation: `High-value transfer (₹${target.amount.toLocaleString("en-IN")}) occurred during off-peak hours (00:00–05:00). Unusual timing alone does not prove fraud.`,
        fields: ["occurred_at", "amount"],
        sourceIds: [target.id],
        nextStep: "Verify whether the user initiated this transfer; if unauthorized, escalate to bank fraud desk immediately.",
      });
    }
  }

  return out;
}
