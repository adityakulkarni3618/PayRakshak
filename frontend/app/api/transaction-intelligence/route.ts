import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/apiRateLimit";
import { ConsistencyFinding } from "@/lib/consistencyRules";
import { redactSensitiveTokens } from "@/lib/disputeAnalyzer";
import { callServerJsonLlm } from "@/lib/serverAi";

const SYSTEM_PROMPT = `You are the Transaction Intelligence explainer for UPIResolve AI 2.0.
Important constraint:
- Deterministic rule checks have ALREADY been executed.
- Your job is ONLY to explain and interpret those deterministic rule findings in clear, empathetic, plain English.
- NEVER independently declare a transaction fraudulent or say a refund was issued.
- Return ONLY valid JSON:
{
  "summary": string (2-3 sentences interpreting what the ledger and rules show),
  "whatMayHaveHappened": string (1-2 sentences explaining likely banking/UPI switch cause),
  "recommendedCustomerSteps": string[] (2-3 practical verification steps)
}`;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkApiRateLimit(ip, "txn-intel", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }
  try {
    const body = await req.json().catch(() => ({}));
    const txn = body?.transaction;
    const findings: ConsistencyFinding[] = Array.isArray(body?.findings) ? body.findings : [];
    const complaintNote = typeof body?.complaintNote === "string"
      ? redactSensitiveTokens(body.complaintNote.slice(0, 500))
      : "";

    if (!txn) {
      return NextResponse.json({ error: "Transaction payload required." }, { status: 400 });
    }

    const fallbackSummary =
      findings.length > 0
        ? `Deterministic consistency checks flagged ${findings.length} signal(s) on transaction ${txn.externalRef || txn.id} (₹${Number(txn.amount || 0).toLocaleString("en-IN")} to ${txn.counterparty}). Notice that ${txn.dataSource || "SYNTHETIC"} records are not provider-verified and require bank switch confirmation.`
        : `No duplicate or status contradictions were detected locally for ₹${Number(txn.amount || 0).toLocaleString("en-IN")} to ${txn.counterparty}.`;

    const fallbackWhatHappened = findings.some((f) => f.ruleId === "R001_DUPLICATE_EXTERNAL_REF" || f.ruleId === "R002_SIMILAR_TXN_WINDOW")
      ? "Duplicate references or tightly spaced identical debits often occur when a payment retry happens during a slow UPI switch response or when a statement exports duplicate lines."
      : findings.some((f) => f.ruleId === "R003_STATUS_CONTRADICTS_COMPLAINT")
      ? "When a ledger marks a payment SUCCESS while the customer reports failure, the debit may have settled at the PSP while the merchant POS timed out before receiving notification."
      : findings.some((f) => f.ruleId === "R010_STATUS_REVERSAL_CONFLICT")
      ? "A REVERSED status paired with reversal_status=NONE indicates a ledger synchronization mismatch that must be confirmed against your bank passbook."
      : "UPI transfers pass through the sender bank, NPCI switch, and beneficiary bank; temporary lags between these legs require RRN-level verification.";

    const fallbackSteps = findings
      .slice(0, 3)
      .map((f) => `${f.ruleId}: ${f.nextStep}`);

    const userPrompt = `Transaction: amount=INR ${txn.amount}, status=${txn.status}, reversalStatus=${txn.reversalStatus}, counterparty=${txn.counterparty}, ref=${txn.externalRef || "missing"}, source=${txn.dataSource}.
User complaint note: "${complaintNote || "None provided"}"
Deterministic rule findings:
${findings.map((f) => `- [${f.ruleId}] (${f.severity} / ${f.kind}): ${f.explanation}`).join("\n")}`;

    const llm = await callServerJsonLlm(SYSTEM_PROMPT, userPrompt);
    if (llm?.data && typeof llm.data.summary === "string") {
      return NextResponse.json({
        summary: redactSensitiveTokens(llm.data.summary),
        whatMayHaveHappened:
          typeof llm.data.whatMayHaveHappened === "string"
            ? redactSensitiveTokens(llm.data.whatMayHaveHappened)
            : fallbackWhatHappened,
        recommendedCustomerSteps:
          Array.isArray(llm.data.recommendedCustomerSteps) && llm.data.recommendedCustomerSteps.length > 0
            ? llm.data.recommendedCustomerSteps.map((s: unknown) => String(s)).slice(0, 4)
            : fallbackSteps,
        engine: llm.engine,
        engineLabel: llm.engineLabel,
        advisoryOnly: true,
      });
    }

    return NextResponse.json({
      summary: fallbackSummary,
      whatMayHaveHappened: fallbackWhatHappened,
      recommendedCustomerSteps: fallbackSteps.length > 0 ? fallbackSteps : ["Verify RRN status with your issuing bank."],
      engine: "RULE_BASED_ADVISORY",
      engineLabel: "Deterministic Rule Explainer (Local Fallback)",
      advisoryOnly: true,
    });
  } catch {
    return NextResponse.json({ error: "Unable to interpret transaction findings." }, { status: 500 });
  }
}
