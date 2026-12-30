import { redactSensitiveTokens, StructuredComplaintDraft } from "./disputeAnalyzer";
import { buildRbiTatClause, calculateNpciTimeline } from "./tatCalculator";

const VAULT_KEY = "payrakshak_local_case_vault_v1";

export type VaultCaseStage =
  | "PSP_RAISED"
  | "BANK_GRIEVANCE"
  | "NODAL_ESCALATED"
  | "RBI_OMBUDSMAN"
  | "CLOSED_RESOLVED";

export type VaultCaseCategory =
  | "FAILED_TRANSACTION"
  | "DUPLICATE_PAYMENT"
  | "UNAUTHORIZED_TRANSACTION"
  | "REFUND_DELAY"
  | "WRONG_RECIPIENT_TRANSFER";

export type LocalVaultCase = {
  id: string;
  title: string;
  rrn: string;
  amountInr: string;
  bankName: string;
  pspApp: string;
  category: VaultCaseCategory;
  txnDate: string; // YYYY-MM-DD
  stage: VaultCaseStage;
  notes: string;
  updatedAt: string;
};

export const STAGE_LABELS: Record<VaultCaseStage, string> = {
  PSP_RAISED: "1. PSP App Ticket Raised",
  BANK_GRIEVANCE: "2. Issuing Bank Grievance Logged",
  NODAL_ESCALATED: "3. Bank Nodal Officer Escalated",
  RBI_OMBUDSMAN: "4. RBI Integrated Ombudsman (CMS)",
  CLOSED_RESOLVED: "5. Marked Resolved by User",
};

export function loadLocalCases(): LocalVaultCase[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VAULT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function sanitizeVaultCaseInput(
  input: Omit<LocalVaultCase, "id" | "updatedAt">
): LocalVaultCase {
  return {
    id: `LOC-${Date.now().toString(36).toUpperCase()}`,
    title: redactSensitiveTokens(input.title.trim() || "UPI Dispute Case").slice(0, 140),
    rrn: input.rrn.replace(/[^\da-zA-Z-]/g, "").slice(0, 24) || "PENDING-RRN",
    amountInr: input.amountInr.replace(/[^\d.]/g, "").slice(0, 14) || "0",
    bankName: redactSensitiveTokens(input.bankName.trim() || "Issuing Bank").slice(0, 60),
    pspApp: redactSensitiveTokens(input.pspApp.trim() || "UPI App").slice(0, 40),
    category: input.category,
    txnDate: input.txnDate.slice(0, 10) || new Date().toISOString().slice(0, 10),
    stage: input.stage,
    notes: redactSensitiveTokens(input.notes.trim()).slice(0, 500),
    updatedAt: new Date().toISOString(),
  };
}

export function saveLocalCase(entry: LocalVaultCase): LocalVaultCase[] {
  const existing = loadLocalCases().filter((c) => c.id !== entry.id);
  const next = [entry, ...existing].slice(0, 25);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function updateLocalCaseStage(id: string, stage: VaultCaseStage): LocalVaultCase[] {
  const existing = loadLocalCases();
  const next = existing.map((c) =>
    c.id === id ? { ...c, stage, updatedAt: new Date().toISOString() } : c
  );
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function removeLocalCase(id: string): LocalVaultCase[] {
  const next = loadLocalCases().filter((c) => c.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function buildEscalationDraftForCase(
  item: LocalVaultCase,
  nowDate: Date = new Date()
): StructuredComplaintDraft {
  const summary = calculateNpciTimeline(item.txnDate, item.category, nowDate);
  const tatClause = buildRbiTatClause(summary);

  return {
    subject: `Escalation: Unresolved UPI Dispute ₹${item.amountInr} · RRN ${item.rrn} (${item.bankName})`,
    transactionDetails: [
      `Case Tracker Ref: ${item.id}`,
      `Transaction Date: ${item.txnDate}`,
      `Disputed Amount: ₹${item.amountInr}`,
      `UPI Reference (RRN): ${item.rrn}`,
      `Issuing Bank / PSP: ${item.bankName} / ${item.pspApp}`,
      `Current Tracking Stage: ${STAGE_LABELS[item.stage]}`,
    ].join(" | "),
    problemDescription: `${item.title}. ${item.notes || "Transaction remains unresolved past initial turnaround window."}\n\n${tatClause}`,
    expectedResolution:
      item.category === "WRONG_RECIPIENT_TRANSFER"
        ? "Initiate formal Mistaken Credit Recall / Beneficiary Consent Request through the receiving bank per NPCI UPI mistaken-transfer SOP."
        : summary.estimatedCompensationInr > 0
        ? `Confirm reversal/credit status of ₹${item.amountInr} and review applicable RBI TAT delay compensation (estimated ₹${summary.estimatedCompensationInr}).`
        : `Verify transaction switch leg for RRN ${item.rrn} and process reversal/resolution within applicable NPCI TAT.`,
    evidenceChecklist: [
      `Screenshot showing UPI RRN ${item.rrn} and debit entry of ₹${item.amountInr}`,
      "Issuing bank mini-statement or account statement PDF showing no reversal credit",
      "Copy/ticket ID of initial PSP app complaint & bank grievance acknowledgement",
      summary.ombudsmanEligible ? "RBI Integrated Ombudsman (cms.rbi.org.in) escalation packet" : "Bank Grievance / Nodal Desk reference",
    ],
  };
}

export function buildWrongTransferRecallDraft(params: {
  amountInr: string;
  rrn: string;
  txnDate: string;
  intendedVpa: string;
  wrongVpa: string;
  issuingBank: string;
}): StructuredComplaintDraft {
  const amount = params.amountInr.replace(/[^\d.]/g, "") || "0";
  const rrn = params.rrn.replace(/[^\da-zA-Z-]/g, "") || "PENDING-RRN";
  const date = params.txnDate.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const intended = redactSensitiveTokens(params.intendedVpa.trim() || "intended@upi");
  const wrong = redactSensitiveTokens(params.wrongVpa.trim() || "wrong.recipient@upi");
  const bank = redactSensitiveTokens(params.issuingBank.trim() || "Issuing Bank");

  return {
    subject: `Request for Mistaken UPI Credit Recall (Beneficiary Consent) – ₹${amount} · RRN ${rrn}`,
    transactionDetails: `Bank: ${bank} | Date: ${date} | Amount: ₹${amount} | RRN: ${rrn} | Wrong Recipient VPA: ${wrong} | Intended VPA: ${intended}`,
    problemDescription: `I inadvertently transferred ₹${amount} on ${date} (UPI Ref/RRN: ${rrn}) to an unintended UPI ID (${wrong}) instead of the intended beneficiary (${intended}). Under RBI/NPCI UPI mistaken transfer procedures, I request the bank to coordinate with the beneficiary bank to contact the unintended recipient and obtain consent for reversal of the credited amount.`,
    expectedResolution:
      "Formal initiation of Mistaken Credit Recovery / Beneficiary Consent Request via receiving bank, with written ticket reference (ADVISORY_ONLY — subject to beneficiary consent and bank verification).",
    evidenceChecklist: [
      `UPI payment receipt / confirmation showing RRN ${rrn} and timestamp`,
      "Bank statement PDF highlighting the ₹" + amount + " debit entry",
      "Written mistaken-transfer declaration for branch / Nodal Officer record",
      "Intended payee VPA screenshot confirming similarity / typo error",
    ],
  };
}
