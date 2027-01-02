import { parseUpiSms } from "./smsParser";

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

export type RecurringAutopayMatch = {
  counterparty: string;
  amount: number;
  occurrences: number;
  dates: string[];
};

export const SAMPLE_STATEMENT_CSV = `external_ref,occurred_at,amount,direction,status,counterparty,reversal_status
RRN635492018841,2026-12-20T14:22:00+05:30,5000.00,SENT,FAILED,friend.gpay@okaxis,PENDING
RRN635492017731,2026-12-20T11:05:00+05:30,2000.00,SENT,SUCCESS,metromart@hdfcbank,NONE
RRN635492017731,2026-12-20T11:06:00+05:30,2000.00,SENT,SUCCESS,metromart@hdfcbank,NONE
RRN635492019902,2026-12-20T02:18:00+05:30,14500.00,SENT,SUCCESS,kyc.refund99@ybl,NONE
RRN635492016610,2026-12-19T19:40:00+05:30,3200.00,SENT,REVERSED,quickride@axisbank,NONE`;

export const SAMPLE_INDIAN_BANK_CSV = `Txn Date,Narration,Chq./Ref.No.,Withdrawal Amt (INR),Deposit Amt (INR)
20/11/2026,"UPI/DR/632419801122/OTTPLAY@OKICICI/Monthly Autopay",632419801122,"499.00",
20/12/2026,"UPI/DR/635419801999/OTTPLAY@OKICICI/Monthly Autopay",635419801999,"499.00",
21/12/2026,"UPI/DR/635492018841/FRIEND.GPAY@OKAXIS/UPI Transfer",635492018841,"5,000.00",
22/12/2026,"UPI/DR/635492017731/METROMART@HDFCBANK/POS Order",635492017731,"2,000.00",
22/12/2026,"UPI/DR/635492017731/METROMART@HDFCBANK/POS Order",635492017731,"2,000.00",`;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function normalizeDate(raw?: string): string {
  if (!raw || !raw.trim()) return new Date().toISOString();
  const s = raw.trim();
  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}:\d{2}(?::\d{2})?))?$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    const time = dmy[4] || "12:00:00";
    const fullTime = time.length === 5 ? `${time}:00` : time;
    return `${yyyy}-${mm}-${dd}T${fullTime}+05:30`;
  }
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

function parseAmount(raw?: string): number {
  if (!raw) return NaN;
  const cleaned = raw.replace(/[₹,\sINR]/gi, "").trim();
  if (!cleaned) return NaN;
  return Number(cleaned);
}

function extractUpiNarrationDetails(narration: string): { ref?: string; counterparty?: string } {
  const out: { ref?: string; counterparty?: string } = {};
  const vpa = narration.match(/([a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32})/);
  if (vpa) out.counterparty = vpa[1].toLowerCase();

  const slashParts = narration.split("/").map((p) => p.trim()).filter(Boolean);
  if (slashParts.length >= 4 && /^UPI$/i.test(slashParts[0])) {
    const maybeRef = slashParts.find((p) => /^\d{10,16}$/.test(p));
    if (maybeRef) out.ref = maybeRef;
    if (!out.counterparty) {
      const candidate = slashParts.find(
        (p) => !/^(UPI|DR|CR|REV|IMPS|NEFT)$/i.test(p) && !/^\d+$/.test(p) && p.length >= 3
      );
      if (candidate) out.counterparty = candidate;
    }
  }

  if (!out.ref) {
    const rrn = narration.match(/\b(\d{12})\b/);
    if (rrn) out.ref = rrn[1];
  }
  return out;
}

/**
 * Parse either PayRakshak's standard CSV OR real Indian bank CSV exports (SBI, HDFC, ICICI, Axis, PSP).
 * Rows imported from CSV are always tagged USER_IMPORTED (never PROVIDER_VERIFIED).
 */
export function parseTransactionCsv(csvText: string): {
  items: LedgerTxn[];
  errors: string[];
  detectedFormat: "STANDARD_CSV" | "INDIAN_BANK_STATEMENT";
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      items: [],
      errors: ["CSV must contain a header row and at least one transaction row."],
      detectedFormat: "STANDARD_CSV",
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (aliases: string[]) =>
    headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  const iRef = findCol(["external_ref", "ref.no", "ref no", "rrn", "utr", "txn id", "reference"]);
  const iDate = findCol(["occurred_at", "txn date", "transaction date", "value dt", "date"]);
  const iAmt = findCol(["amount", "txn amt"]);
  const iDebit = findCol(["withdrawal", "debit", "dr amt", "paid"]);
  const iCredit = findCol(["deposit", "credit", "cr amt", "received"]);
  const iDir = findCol(["direction", "type", "dr/cr"]);
  const iStatus = findCol(["status", "state"]);
  const iCp = findCol(["counterparty", "narration", "particulars", "description", "merchant", "remark", "to"]);
  const iRev = findCol(["reversal_status", "reversal"]);

  const isIndianBankFormat = iAmt === -1 && (iDebit !== -1 || iCredit !== -1);

  if ((iAmt === -1 && iDebit === -1 && iCredit === -1) || iCp === -1) {
    return {
      items: [],
      errors: [
        "Missing required columns. Expected PayRakshak CSV (amount, status, counterparty) or Indian bank columns (Date, Narration/Particulars, Withdrawal/Debit).",
      ],
      detectedFormat: "STANDARD_CSV",
    };
  }

  const items: LedgerTxn[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length && items.length < 300; r++) {
    const cols = splitCsvLine(lines[r]);
    let amt = iAmt >= 0 ? parseAmount(cols[iAmt]) : NaN;
    let inferredDir: LedgerTxn["direction"] = "SENT";

    if (!Number.isFinite(amt) || amt <= 0) {
      const dr = iDebit >= 0 ? parseAmount(cols[iDebit]) : NaN;
      const cr = iCredit >= 0 ? parseAmount(cols[iCredit]) : NaN;
      if (Number.isFinite(dr) && dr > 0) {
        amt = dr;
        inferredDir = "SENT";
      } else if (Number.isFinite(cr) && cr > 0) {
        amt = cr;
        inferredDir = "RECEIVED";
      }
    }

    if (!Number.isFinite(amt) || amt <= 0) {
      errors.push(`Row ${r + 1}: invalid positive amount`);
      continue;
    }

    const rawCp = cols[iCp] || "Unknown Counterparty";
    const narrationInfo = extractUpiNarrationDetails(rawCp);

    const rawDir = iDir >= 0 ? (cols[iDir] || "").toUpperCase() : "";
    const direction: LedgerTxn["direction"] =
      rawDir === "RECEIVED" || rawDir === "CR" || rawDir === "CREDIT"
        ? "RECEIVED"
        : rawDir === "SENT" || rawDir === "DR" || rawDir === "DEBIT"
        ? "SENT"
        : /\bUPI\/CR\b/i.test(rawCp)
        ? "RECEIVED"
        : inferredDir;

    const rawStatus = iStatus >= 0 ? (cols[iStatus] || "SUCCESS").toUpperCase() : "SUCCESS";
    const status: LedgerTxn["status"] =
      rawStatus === "FAILED" || rawStatus === "PENDING" || rawStatus === "REVERSED"
        ? rawStatus
        : /REV|REVERSAL/i.test(rawCp)
        ? "REVERSED"
        : "SUCCESS";

    const rawRev = iRev >= 0 ? (cols[iRev] || "UNKNOWN").toUpperCase() : "UNKNOWN";
    const reversalStatus: LedgerTxn["reversalStatus"] =
      rawRev === "NONE" || rawRev === "PENDING" || rawRev === "COMPLETED"
        ? rawRev
        : "UNKNOWN";

    const rawRef = iRef >= 0 ? (cols[iRef] || "").replace(/[^A-Za-z0-9_-]/g, "") : "";
    const externalRef = rawRef.length >= 4 ? rawRef.slice(0, 40) : narrationInfo.ref || "";
    const counterparty = (narrationInfo.counterparty || rawCp).slice(0, 120);

    items.push({
      id: `ROW-${r}`,
      externalRef,
      occurredAt: normalizeDate(iDate >= 0 ? cols[iDate] : undefined),
      amount: amt,
      direction,
      status,
      counterparty,
      reversalStatus,
      dataSource: "USER_IMPORTED",
    });
  }

  return {
    items,
    errors,
    detectedFormat: isIndianBankFormat ? "INDIAN_BANK_STATEMENT" : "STANDARD_CSV",
  };
}

/**
 * Exports parsed rows in PayRakshak backend's canonical CSV schema for `/transactions` import.
 */
export function exportNormalizedCsv(items: LedgerTxn[]): string {
  const header = "external_ref,occurred_at,amount,direction,status,counterparty,merchant_ref,reversal_status";
  const rows = items.map((t) => {
    const safeCp = t.counterparty.replace(/,/g, " ");
    const safeRef = t.externalRef || `ROW_${t.id.replace(/[^A-Za-z0-9]/g, "")}`;
    return `${safeRef},${t.occurredAt},${t.amount.toFixed(2)},${t.direction},${t.status},${safeCp},,${t.reversalStatus}`;
  });
  return [header, ...rows].join("\n");
}

/**
 * Detect recurring / UPI AutoPay debit patterns (same counterparty & amount spaced >= 24 hours apart).
 */
export function detectRecurringAutopayPatterns(allTxns: LedgerTxn[]): RecurringAutopayMatch[] {
  const groups = new Map<string, LedgerTxn[]>();
  for (const t of allTxns) {
    if (t.direction !== "SENT") continue;
    const key = `${t.counterparty.trim().toLowerCase()}|${t.amount.toFixed(2)}`;
    const arr = groups.get(key) || [];
    arr.push(t);
    groups.set(key, arr);
  }

  const matches: RecurringAutopayMatch[] = [];
  for (const [, list] of groups) {
    if (list.length < 2) continue;
    const times = list
      .map((t) => Date.parse(t.occurredAt))
      .filter((ts) => Number.isFinite(ts))
      .sort((a, b) => a - b);
    if (times.length < 2) continue;
    const spanHours = (times[times.length - 1] - times[0]) / (1000 * 60 * 60);
    if (spanHours >= 24) {
      matches.push({
        counterparty: list[0].counterparty,
        amount: list[0].amount,
        occurrences: list.length,
        dates: list.map((t) => t.occurredAt.slice(0, 10)),
      });
    }
  }
  return matches;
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

  // R016: Recurring / UPI AutoPay Mandate pattern (spaced >= 24h apart)
  const recurring = others.filter((t) => {
    if (t.direction !== "SENT" || target.direction !== "SENT") return false;
    if (t.amount !== target.amount || t.counterparty.toLowerCase() !== target.counterparty.toLowerCase()) {
      return false;
    }
    const ts = Date.parse(t.occurredAt);
    if (!Number.isFinite(targetTs) || !Number.isFinite(ts)) return false;
    return Math.abs(ts - targetTs) >= 24 * 60 * 60 * 1000;
  });
  if (recurring.length > 0) {
    out.push({
      ruleId: "R016_RECURRING_AUTOPAY_PATTERN",
      severity: "INFO",
      kind: "POSSIBLE_ANOMALY",
      explanation: `${recurring.length} recurring debit(s) of ₹${target.amount.toLocaleString("en-IN")} to ${target.counterparty} detected across multiple days — possible active UPI AutoPay mandate.`,
      fields: ["amount", "counterparty", "occurred_at"],
      sourceIds: [target.id, ...recurring.map((t) => t.id)],
      nextStep: "Check UPI AutoPay / Mandates inside Google Pay, PhonePe, Paytm, or BHIM and pause or revoke if unintended.",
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
    if (hr >= 0 && hr < 5 && target.amount >= 5000) {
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

  // R017: Split-payment smurfing cluster (multiple debits to same counterparty within 30 mins totaling >= ₹5,000)
  if (target.direction === "SENT" && Number.isFinite(targetTs)) {
    const splitCluster = others.filter((t) => {
      if (t.direction !== "SENT") return false;
      if (t.counterparty.toLowerCase() !== target.counterparty.toLowerCase()) return false;
      if (t.amount === target.amount && Math.abs(Date.parse(t.occurredAt) - targetTs) <= 10 * 60 * 1000) {
        return false; // Already covered by R002 exact-amount 10m window
      }
      const ts = Date.parse(t.occurredAt);
      return Number.isFinite(ts) && Math.abs(ts - targetTs) <= 30 * 60 * 1000;
    });
    const combinedAmount = target.amount + splitCluster.reduce((sum, t) => sum + t.amount, 0);
    if (splitCluster.length >= 1 && combinedAmount >= 5000) {
      out.push({
        ruleId: "R017_SPLIT_PAYMENT_SMURFING",
        severity: "MEDIUM",
        kind: "POSSIBLE_ANOMALY",
        explanation: `${splitCluster.length + 1} split debits to ${target.counterparty} within 30 minutes total ₹${combinedAmount.toLocaleString("en-IN")}. Multiple partial transfers can indicate threshold splitting or retry mistakes.`,
        fields: ["amount", "counterparty", "occurred_at"],
        sourceIds: [target.id, ...splitCluster.map((t) => t.id)],
        nextStep: "Review all transfers in this 30-minute window as a single cluster with the user and issuing bank.",
      });
    }
  }

  // R018: Repeated failure / pending burst to the same handle or same day (possible PSP switch degradation)
  if ((target.status === "FAILED" || target.status === "PENDING") && Number.isFinite(targetTs)) {
    const targetDay = new Date(targetTs).toISOString().slice(0, 10);
    const sameDayFails = others.filter((t) => {
      if (t.status !== "FAILED" && t.status !== "PENDING") return false;
      const ts = Date.parse(t.occurredAt);
      return Number.isFinite(ts) && new Date(ts).toISOString().slice(0, 10) === targetDay;
    });
    if (sameDayFails.length >= 1) {
      out.push({
        ruleId: "R018_REPEATED_FAILURE_BURST",
        severity: "LOW",
        kind: "POSSIBLE_ANOMALY",
        explanation: `${sameDayFails.length + 1} failed or pending UPI attempts detected on ${targetDay}. This may reflect temporary PSP/bank switch congestion rather than payee refusal.`,
        fields: ["status", "occurred_at"],
        sourceIds: [target.id, ...sameDayFails.map((t) => t.id)],
        nextStep: "Pause repeat payment retries and verify T+1 auto-reversal entries for earlier debits before trying again.",
      });
    }
  }

  return out;
}

export type SmsReconcileResult = {
  matchKind: "EXACT_RRN_MATCH" | "AMOUNT_VPA_MATCH" | "MISSING_IN_LEDGER" | "UNPARSED_SMS";
  parsedAmount?: string;
  parsedRef?: string;
  parsedVpa?: string;
  matchedTxns: LedgerTxn[];
  statusConflict: boolean;
  summary: string;
  executionMode: "ADVISORY_ONLY";
};

/**
 * 3-Way Deterministic Reconciler: compares a pasted bank SMS/WhatsApp debit alert
 * against loaded CSV statement entries by RRN first, then amount/counterparty.
 */
export function reconcileSmsWithLedger(smsText: string, txns: LedgerTxn[]): SmsReconcileResult {
  const parsed = parseUpiSms(smsText);
  if (!parsed) {
    return {
      matchKind: "UNPARSED_SMS",
      matchedTxns: [],
      statusConflict: false,
      summary: "Could not extract amount, VPA, or RRN from the pasted SMS alert.",
      executionMode: "ADVISORY_ONLY",
    };
  }

  const normRef = (parsed.ref || "").toUpperCase();
  const amtNum = parsed.amount ? Number(parsed.amount) : NaN;
  const normVpa = (parsed.vpa || "").toLowerCase();

  if (normRef) {
    const rrnHits = txns.filter((t) => (t.externalRef || "").toUpperCase().includes(normRef));
    if (rrnHits.length > 0) {
      const hasConflict =
        rrnHits.length > 1 || rrnHits.some((t) => t.status === "FAILED" || t.status === "REVERSED");
      return {
        matchKind: "EXACT_RRN_MATCH",
        parsedAmount: parsed.amount,
        parsedRef: parsed.ref,
        parsedVpa: parsed.vpa,
        matchedTxns: rrnHits,
        statusConflict: hasConflict,
        summary:
          rrnHits.length > 1
            ? `Exact RRN ${parsed.ref} appears ${rrnHits.length} times in your statement — inspect for duplicate debit/entry.`
            : rrnHits[0].status === "FAILED" || rrnHits[0].status === "REVERSED"
            ? `SMS shows ${parsed.type || "DEBIT"} while CSV entry ${rrnHits[0].id} is marked ${rrnHits[0].status} — verify reversal posting.`
            : `Exact RRN ${parsed.ref} matched ledger entry ${rrnHits[0].id} (₹${rrnHits[0].amount.toLocaleString("en-IN")}, ${rrnHits[0].status}).`,
        executionMode: "ADVISORY_ONLY",
      };
    }
  }

  const amountHits = txns.filter((t) => {
    if (!Number.isFinite(amtNum) || Math.abs(t.amount - amtNum) > 0.01) return false;
    if (normVpa && !t.counterparty.toLowerCase().includes(normVpa.split("@")[0])) return false;
    return true;
  });

  if (amountHits.length > 0) {
    return {
      matchKind: "AMOUNT_VPA_MATCH",
      parsedAmount: parsed.amount,
      parsedRef: parsed.ref,
      parsedVpa: parsed.vpa,
      matchedTxns: amountHits,
      statusConflict: amountHits.length > 1 || amountHits.some((t) => t.status !== "SUCCESS"),
      summary: `Matched ${amountHits.length} ledger row(s) by ₹${amtNum.toLocaleString("en-IN")}${parsed.vpa ? ` & ${parsed.vpa}` : ""}; confirm RRN (${parsed.ref || "missing in SMS"}) manually.`,
      executionMode: "ADVISORY_ONLY",
    };
  }

  return {
    matchKind: "MISSING_IN_LEDGER",
    parsedAmount: parsed.amount,
    parsedRef: parsed.ref,
    parsedVpa: parsed.vpa,
    matchedTxns: [],
    statusConflict: true,
    summary: `No matching ledger entry found in loaded CSV rows for ${parsed.amount ? `₹${parsed.amount}` : "this alert"}${parsed.ref ? ` (RRN ${parsed.ref})` : ""}. Bank statement may still be pending settlement or cut-off.`,
    executionMode: "ADVISORY_ONLY",
  };
}
