import { describe, it, expect } from "vitest";
import { fmtDate, money, pretty } from "../lib/api";
import {
  analyzeDisputeLocally,
  localizeDisputeResult,
  redactSensitiveTokens,
} from "../lib/disputeAnalyzer";
import {
  detectRecurringAutopayPatterns,
  exportNormalizedCsv,
  parseTransactionCsv,
  reconcileSmsWithLedger,
  runDeterministicConsistencyChecks,
  SAMPLE_INDIAN_BANK_CSV,
  SAMPLE_STATEMENT_CSV,
} from "../lib/consistencyRules";
import {
  analyzeScamRiskLocally,
  localizeScamResult,
  parseUpiDeepLink,
} from "../lib/scamShield";
import { calculateNpciTimeline } from "../lib/tatCalculator";
import { checkApiRateLimit } from "../lib/apiRateLimit";
import { parseJsonResponse } from "../lib/serverAi";
import {
  buildEscalationDraftForCase,
  buildWrongTransferRecallDraft,
  sanitizeVaultCaseInput,
} from "../lib/localCaseVault";
import {
  DEFAULT_PROFILE,
  formatProfileContextLine,
  isValidUpiVpa,
} from "../lib/userProfile";
import {
  findBankDirectoryEntry,
  findPspChannel,
} from "../lib/bankGrievanceDirectory";
import { STRINGS } from "../lib/i18n";

describe("Frontend API Helpers", () => {
  it("formats currency in INR correctly", () => {
    const formatted = money(1500);
    expect(formatted).toContain("1,500");
  });

  it("formats string labels to title case", () => {
    expect(pretty("FAILED_TRANSACTION")).toBe("Failed transaction");
    expect(pretty("UNAUTHORIZED_TRANSACTION")).toBe("Unauthorized transaction");
  });

  it("handles empty or null string gracefully", () => {
    expect(pretty(null)).toBe("");
    expect(pretty("")).toBe("");
  });

  it("formats dates into readable local strings", () => {
    const d = fmtDate("2026-10-10T10:00:00Z");
    expect(typeof d).toBe("string");
    expect(d.length).toBeGreaterThan(0);
  });
});

describe("UPIResolve AI 2.0 Dispute Copilot & Consistency Engine", () => {
  it("categorizes the ₹5,000 Google Pay failed transfer demo example accurately", () => {
    const res = analyzeDisputeLocally(
      "I transferred ₹5,000 to my friend through Google Pay. My account was debited, but the receiver hasn't received the money."
    );
    expect(res.complaintCategory).toBe("Failed Transaction");
    expect(res.categoryCode).toBe("FAILED_TRANSACTION");
    expect(res.transactionAmount).toBe("₹5,000");
    expect(res.problemSummary).toBe("Amount debited, receiver not credited");
    expect(res.transactionStatus).toBe("Requires verification");
    expect(res.suggestedAction).toBe("Verify transaction status with the payment provider");
    expect(res.executionMode).toBe("ADVISORY_ONLY");
    expect(res.classificationReasoning.length).toBeGreaterThan(20);
    expect(res.complaintDraft.evidenceChecklist.length).toBeGreaterThanOrEqual(3);
  });

  it("redacts accidental UPI PIN or OTP tokens", () => {
    const cleaned = redactSensitiveTokens("My UPI PIN: 123456 failed with OTP 8910");
    expect(cleaned).not.toContain("123456");
    expect(cleaned).not.toContain("8910");
    expect(cleaned).toContain("[REDACTED]");
  });

  it("parses CSV statements as USER_IMPORTED and flags duplicate RRN + status conflicts", () => {
    const parsed = parseTransactionCsv(SAMPLE_STATEMENT_CSV);
    expect(parsed.items.length).toBe(5);
    expect(parsed.items.every((t) => t.dataSource === "USER_IMPORTED")).toBe(true);

    const dupFindings = runDeterministicConsistencyChecks(parsed.items[1], parsed.items);
    const dupIds = dupFindings.map((f) => f.ruleId);
    expect(dupIds).toContain("R001_DUPLICATE_EXTERNAL_REF");

    const revFindings = runDeterministicConsistencyChecks(parsed.items[4], parsed.items);
    expect(revFindings.map((f) => f.ruleId)).toContain("R010_STATUS_REVERSAL_CONFLICT");
  });

  it("computes NPCI T+1 / T+5 / T+30 turnaround milestones accurately", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    const recent = calculateNpciTimeline("2026-12-20T10:00:00Z", "FAILED_TRANSACTION", now);
    expect(recent.autoReversalOverdue).toBe(true);
    expect(recent.overdueDaysBeyondT1).toBe(1);
    expect(recent.estimatedCompensationInr).toBe(100);
    expect(recent.ombudsmanEligible).toBe(false);
    expect(recent.milestones).toHaveLength(4);

    const old = calculateNpciTimeline("2026-11-10T10:00:00Z", "FAILED_TRANSACTION", now);
    expect(old.ombudsmanEligible).toBe(true);
  });

  it("enforces per-IP sliding-window API rate limits cleanly", () => {
    const ip = `test-${Date.now()}`;
    expect(checkApiRateLimit(ip, "unit", 2, 60_000).allowed).toBe(true);
    expect(checkApiRateLimit(ip, "unit", 2, 60_000).allowed).toBe(true);
    const blocked = checkApiRateLimit(ip, "unit", 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("validates UPI VPAs and formats safe profile signatures", () => {
    expect(isValidUpiVpa("aditya@okicici")).toBe(true);
    expect(isValidUpiVpa("invalid-vpa")).toBe(false);
    expect(isValidUpiVpa("")).toBe(true);

    const line = formatProfileContextLine({
      ...DEFAULT_PROFILE,
      fullName: "Aditya K",
      upiVpa: "aditya@okicici",
      primaryBank: "HDFC Bank",
      preferredPsp: "Google Pay",
      phoneLast4: "4321",
    });
    expect(line).toContain("Aditya K");
    expect(line).toContain("aditya@okicici");
    expect(line).toContain("HDFC Bank");
    expect(line).toContain("••••••4321");
  });

  it("looks up official bank and PSP grievance channels reliably", () => {
    const hdfc = findBankDirectoryEntry("HDFC Bank");
    expect(hdfc?.officialDomain).toBe("hdfcbank.com");
    const sbi = findBankDirectoryEntry("SBI");
    expect(sbi?.id).toBe("sbi");
    expect(findBankDirectoryEntry("")).toBeNull();

    const gpay = findPspChannel("Google Pay");
    expect(gpay?.officialHelpUrl).toContain("support.google.com");
  });

  it("provides complete EN/HI/MR/BN translations for all UI keys", () => {
    const keys = Object.keys(STRINGS.en);
    expect(keys.length).toBeGreaterThan(40);
    for (const locale of ["hi", "mr", "bn"] as const) {
      for (const k of keys) {
        expect(STRINGS[locale][k]).toBeTruthy();
      }
    }
  });

  it("normalizes Indian bank CSV narrations and detects recurring UPI AutoPay mandates", () => {
    const parsed = parseTransactionCsv(SAMPLE_INDIAN_BANK_CSV);
    expect(parsed.detectedFormat).toBe("INDIAN_BANK_STATEMENT");
    expect(parsed.items.length).toBe(5);
    expect(parsed.items[0].counterparty).toBe("ottplay@okicici");
    expect(parsed.items[0].externalRef).toBe("632419801122");
    expect(parsed.items.every((t) => t.dataSource === "USER_IMPORTED")).toBe(true);

    const autopay = detectRecurringAutopayPatterns(parsed.items);
    expect(autopay.length).toBe(1);
    expect(autopay[0].amount).toBe(499);

    const r16 = runDeterministicConsistencyChecks(parsed.items[0], parsed.items);
    expect(r16.map((f) => f.ruleId)).toContain("R016_RECURRING_AUTOPAY_PATTERN");

    const normalized = exportNormalizedCsv(parsed.items);
    expect(normalized).toContain("external_ref,occurred_at,amount,direction,status,counterparty");
  });

  it("flags PIN-to-receive UPI scams and decodes upi://pay QR links safely", () => {
    const highRisk = analyzeScamRiskLocally(
      "Enter your UPI PIN to receive ₹4,500 cashback from refund.kyc@ybl via bit.ly/claim and AnyDesk"
    );
    expect(highRisk.riskLevel).toBe("HIGH");
    expect(highRisk.executionMode).toBe("ADVISORY_ONLY");
    expect(highRisk.signals.map((s) => s.code)).toContain("SCAM_PIN_TO_RECEIVE");
    expect(highRisk.signals.map((s) => s.code)).toContain("SCAM_REMOTE_ACCESS_APP");

    const qr = parseUpiDeepLink("upi://pay?pa=store@okaxis&pn=Store&am=1250&tn=Bill1");
    expect(qr?.pa).toBe("store@okaxis");
    expect(qr?.am).toBe("1250");
  });

  it("localizes dispute and scam outputs into Hindi and Marathi while keeping ADVISORY_ONLY", () => {
    const baseDispute = analyzeDisputeLocally("I transferred ₹5,000 through UPI, amount debited but receiver not credited");
    const hiDispute = localizeDisputeResult(baseDispute, "hi");
    const mrDispute = localizeDisputeResult(baseDispute, "mr");

    expect(hiDispute.executionMode).toBe("ADVISORY_ONLY");
    expect(mrDispute.executionMode).toBe("ADVISORY_ONLY");
    expect(hiDispute.complaintCategory).not.toBe(baseDispute.complaintCategory);
    expect(mrDispute.complaintCategory).not.toBe(baseDispute.complaintCategory);
    expect(hiDispute.nextSteps.length).toBeGreaterThan(0);
    expect(mrDispute.nextSteps.length).toBeGreaterThan(0);

    const baseScam = analyzeScamRiskLocally("Enter UPI PIN to receive ₹2,000 refund");
    const hiScam = localizeScamResult(baseScam, "hi");
    const mrScam = localizeScamResult(baseScam, "mr");

    expect(hiScam.executionMode).toBe("ADVISORY_ONLY");
    expect(mrScam.executionMode).toBe("ADVISORY_ONLY");
    expect(hiScam.verdictTitle).not.toBe(baseScam.verdictTitle);
    expect(mrScam.verdictTitle).not.toBe(baseScam.verdictTitle);
  });

  it("parses plain and markdown-fenced JSON responses safely", () => {
    expect(parseJsonResponse('{"ok":true,"n":1}')).toEqual({ ok: true, n: 1 });
    expect(parseJsonResponse('```json\n{"category":"FAILED"}\n```')).toEqual({ category: "FAILED" });
    expect(parseJsonResponse("not json")).toBeNull();
  });

  it("sanitizes vault case inputs and generates escalation & mistaken-transfer recall drafts", () => {
    const cleanCase = sanitizeVaultCaseInput({
      title: "Failed payment PIN 445566 OTP 991122",
      rrn: "635492018472",
      amountInr: "₹5,000",
      bankName: "HDFC Bank",
      pspApp: "Google Pay",
      category: "FAILED_TRANSACTION",
      txnDate: "2026-12-01",
      stage: "PSP_RAISED",
      notes: "Asked for upi pin 123456 in SMS",
    });
    expect(cleanCase.notes).not.toContain("123456");
    expect(cleanCase.amountInr).toBe("5000");

    const esc = buildEscalationDraftForCase(cleanCase, new Date("2026-12-10T10:00:00Z"));
    expect(esc.subject).toContain("635492018472");
    expect(esc.problemDescription).toContain("DPSS.CO.PD");

    const recall = buildWrongTransferRecallDraft({
      amountInr: "3500",
      rrn: "635519204411",
      txnDate: "2026-12-20",
      intendedVpa: "ramesh.kirana@okaxis",
      wrongVpa: "ramesh.kiran@okaxis",
      issuingBank: "SBI",
    });
    expect(recall.subject).toContain("Mistaken UPI Credit Recall");
    expect(recall.expectedResolution).toContain("ADVISORY_ONLY");
    expect(recall.problemDescription).toContain("635519204411");
  });

  it("flags R017 split-payment clusters and R018 repeated switch failure bursts safely", () => {
    const t1 = {
      id: "S1",
      externalRef: "635500000001",
      occurredAt: "2026-12-20T10:00:00Z",
      amount: 3200,
      direction: "SENT" as const,
      status: "FAILED" as const,
      counterparty: "shop@okaxis",
      reversalStatus: "NONE" as const,
      dataSource: "USER_IMPORTED" as const,
    };
    const t2 = {
      id: "S2",
      externalRef: "635500000002",
      occurredAt: "2026-12-20T10:15:00Z",
      amount: 2400,
      direction: "SENT" as const,
      status: "PENDING" as const,
      counterparty: "shop@okaxis",
      reversalStatus: "UNKNOWN" as const,
      dataSource: "USER_IMPORTED" as const,
    };
    const findings = runDeterministicConsistencyChecks(t1, [t1, t2]);
    const ruleIds = findings.map((f) => f.ruleId);
    expect(ruleIds).toContain("R017_SPLIT_PAYMENT_SMURFING");
    expect(ruleIds).toContain("R018_REPEATED_FAILURE_BURST");
  });

  it("reconciles bank debit SMS alerts against statement CSV rows cleanly", () => {
    const parsed = parseTransactionCsv(SAMPLE_STATEMENT_CSV);
    const exact = reconcileSmsWithLedger(
      "Rs.5000.00 debited to friend.gpay@okaxis UPI Ref RRN635492018841.",
      parsed.items
    );
    expect(exact.matchKind).toBe("EXACT_RRN_MATCH");
    expect(exact.statusConflict).toBe(true);
    expect(exact.executionMode).toBe("ADVISORY_ONLY");

    const missing = reconcileSmsWithLedger(
      "Rs.9999.00 debited to unknown@okicici UPI Ref 999999999999.",
      parsed.items
    );
    expect(missing.matchKind).toBe("MISSING_IN_LEDGER");
  });
});
