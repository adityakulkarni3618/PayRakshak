import { describe, it, expect } from "vitest";
import { fmtDate, money, pretty } from "../lib/api";
import { analyzeDisputeLocally, redactSensitiveTokens } from "../lib/disputeAnalyzer";
import {
  parseTransactionCsv,
  runDeterministicConsistencyChecks,
  SAMPLE_STATEMENT_CSV,
} from "../lib/consistencyRules";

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
});
