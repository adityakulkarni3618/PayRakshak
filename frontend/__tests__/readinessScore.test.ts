import { describe, it, expect } from "vitest";
import { evaluateDisputeReadiness } from "../lib/readinessScore";

describe("Bank-Readiness Completeness Meter", () => {
  it("scores 100 STRONG when RRN, detailed timeline, VPA, amount, and evidence are present without PIN/OTP leaks", () => {
    const res = evaluateDisputeReadiness({
      rrn: "635492018472",
      description: "Transferred ₹5,000 to merchant@okaxis on 20 Dec; account debited but receiver unpaid.",
      counterparty: "merchant@okaxis",
      amount: "5000",
      evidenceCount: 1,
    });
    expect(res.score).toBe(100);
    expect(res.band).toBe("STRONG");
    expect(res.missingHints).toEqual([]);
    expect(res.executionMode).toBe("ADVISORY_ONLY");
  });

  it("flags missing RRN, evidence, and PIN/OTP leak deterministically", () => {
    const res = evaluateDisputeReadiness({
      rrn: "",
      description: "otp 123456 fail",
      counterparty: "",
      amount: 0,
      evidenceCount: 0,
    });
    expect(res.band).toBe("NEEDS_INFO");
    expect(res.score).toBe(0);
    expect(res.missingHints.length).toBe(6);
  });
});
