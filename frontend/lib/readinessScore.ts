export type ReadinessItem = {
  id: string;
  label: string;
  passed: boolean;
  points: number;
};

export type ReadinessResult = {
  score: number;
  band: "STRONG" | "MODERATE" | "NEEDS_INFO";
  items: ReadinessItem[];
  missingHints: string[];
  executionMode: "ADVISORY_ONLY";
};

const SECRET_PIN_OTP_RE = /\b(?:upi\s*pin|mpin|otp|cvv|password)\s*(?:is|:|=)?\s*\d{4,6}\b/i;

/**
 * Computes a deterministic 0–100 Bank-Readiness Completeness Score before a customer files
 * a UPI complaint with their PSP/bank/NPCI, helping avoid rejections for missing proof.
 */
export function evaluateDisputeReadiness(input: {
  rrn?: string | null;
  description?: string | null;
  counterparty?: string | null;
  amount?: string | number | null;
  evidenceCount?: number;
}): ReadinessResult {
  const rrn = (input.rrn || "").trim();
  const desc = (input.description || "").trim();
  const cp = (input.counterparty || "").trim();
  const amtNum = Number(String(input.amount ?? "").replace(/[^\d.]/g, ""));
  const evCount = Math.max(0, Number(input.evidenceCount || 0));

  const hasRrn = /[a-zA-Z0-9]{8,24}/.test(rrn) || /\b\d{12}\b/.test(desc);
  const hasDetailedDesc = desc.length >= 25;
  const hasCounterparty = cp.length >= 3 || /[a-z0-9._-]{2,}@[a-z0-9]{2,}/i.test(desc);
  const hasAmount = Number.isFinite(amtNum) && amtNum > 0;
  const hasEvidence = evCount > 0;
  const noPinOtpLeak = !SECRET_PIN_OTP_RE.test(desc);

  const items: ReadinessItem[] = [
    { id: "rrn", label: "12-digit UPI RRN / Ref ID", passed: hasRrn, points: 25 },
    { id: "desc", label: "Clear timeline & problem (>= 25 chars)", passed: hasDetailedDesc, points: 25 },
    { id: "cp", label: "Counterparty / Beneficiary VPA", passed: hasCounterparty, points: 15 },
    { id: "amt", label: "Exact disputed INR amount", passed: hasAmount, points: 15 },
    { id: "ev", label: "Supporting screenshot / statement PDF", passed: hasEvidence, points: 15 },
    { id: "sec", label: "No UPI PIN / OTP exposed", passed: noPinOtpLeak, points: 5 },
  ];

  const score = items.reduce((s, it) => s + (it.passed ? it.points : 0), 0);
  const band: ReadinessResult["band"] =
    score >= 80 ? "STRONG" : score >= 55 ? "MODERATE" : "NEEDS_INFO";

  return {
    score,
    band,
    items,
    missingHints: items.filter((i) => !i.passed).map((i) => i.label),
    executionMode: "ADVISORY_ONLY",
  };
}
