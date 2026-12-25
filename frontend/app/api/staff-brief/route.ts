import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/apiRateLimit";
import { redactSensitiveTokens } from "@/lib/disputeAnalyzer";
import { callServerJsonLlm } from "@/lib/serverAi";

const STAFF_SYSTEM = `You are an AI Support Reviewer Co-Pilot for PayRakshak (UPIResolve AI).
Your job is to prepare an objective, concise advisory brief for a human support agent reviewing a UPI dispute case.
Rules:
1. Stay strictly ADVISORY_ONLY: never recommend auto-refunding or declare fraud confirmed.
2. Summarize the case facts, highlight consistency rule findings and missing information, and draft a polite customer message if more information is needed.
3. Never output or request UPI PINs, OTPs, or passwords.
4. Return ONLY valid JSON:
{
  "executiveSummary": string,
  "keyRisksAndConflicts": string[],
  "missingItems": string[],
  "suggestedCustomerRequest": string,
  "recommendedHumanStep": string
}`;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkApiRateLimit(ip, "staff-brief", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const caseId = typeof body?.case_id === "string" ? body.case_id : "CASE";
    const status = typeof body?.status === "string" ? body.status : "UNDER_REVIEW";
    const category = typeof body?.effective_category === "string" ? body.effective_category : "UNCLASSIFIED";
    const description = typeof body?.description === "string" ? redactSensitiveTokens(body.description.slice(0, 1200)) : "";
    const findings: any[] = Array.isArray(body?.findings) ? body.findings : [];
    const missing: string[] = Array.isArray(body?.missing_information)
      ? body.missing_information.map((x: unknown) => String(x))
      : [];
    const recAction = typeof body?.recommended_action === "string" ? body.recommended_action : "UNDER_REVIEW";
    const evidenceCount = Number(body?.evidence_count || 0);

    const fallback = {
      executiveSummary: `Case ${caseId} (${category}, status: ${status}) has ${findings.length} deterministic rule finding(s) and ${evidenceCount} uploaded evidence file(s). Current advisory recommendation: ${recAction}.`,
      keyRisksAndConflicts:
        findings.length > 0
          ? findings.slice(0, 4).map((f) => `[${f.rule_id || "RULE"}] ${f.explanation || ""}`)
          : ["No rule conflicts detected in available ledger data."],
      missingItems:
        missing.length > 0
          ? missing
          : evidenceCount === 0
          ? ["Customer supporting evidence screenshot or bank statement excerpt"]
          : ["Verify final NPCI / bank switch status before human resolution"],
      suggestedCustomerRequest:
        missing.length > 0
          ? `Hello, to help verify case ${caseId}, please share: ${missing.join("; ")}. (Never share your UPI PIN or OTP.)`
          : `Hello, we are verifying transaction reference details for case ${caseId}. Please upload your bank statement line or PSP status screenshot if available.`,
      recommendedHumanStep: `Review uploaded evidence (${evidenceCount}) and confirm ${recAction.replace(/_/g, " ").toLowerCase()} with your payment provider logs before transitioning case status.`,
      engine: "RULE_BASED_ADVISORY",
      engineLabel: "Deterministic Reviewer Brief (Local Fallback)",
      executionMode: "ADVISORY_ONLY",
    };

    const prompt = `Case ID: ${caseId}
Status: ${status}
Category: ${category}
Customer Description: "${description}"
Evidence Files Count: ${evidenceCount}
Recommended Action: ${recAction}
Missing Information: ${missing.join(", ") || "None"}
Rule Findings:
${findings.map((f) => `- ${f.rule_id} (${f.severity}): ${f.explanation}`).join("\n") || "None"}`;

    const llm = await callServerJsonLlm(STAFF_SYSTEM, prompt);
    if (llm?.data && typeof llm.data.executiveSummary === "string") {
      return NextResponse.json({
        executiveSummary: redactSensitiveTokens(llm.data.executiveSummary),
        keyRisksAndConflicts: Array.isArray(llm.data.keyRisksAndConflicts)
          ? llm.data.keyRisksAndConflicts.map((x: unknown) => redactSensitiveTokens(String(x))).slice(0, 5)
          : fallback.keyRisksAndConflicts,
        missingItems: Array.isArray(llm.data.missingItems)
          ? llm.data.missingItems.map((x: unknown) => redactSensitiveTokens(String(x))).slice(0, 5)
          : fallback.missingItems,
        suggestedCustomerRequest:
          typeof llm.data.suggestedCustomerRequest === "string"
            ? redactSensitiveTokens(llm.data.suggestedCustomerRequest)
            : fallback.suggestedCustomerRequest,
        recommendedHumanStep:
          typeof llm.data.recommendedHumanStep === "string"
            ? redactSensitiveTokens(llm.data.recommendedHumanStep)
            : fallback.recommendedHumanStep,
        engine: llm.engine,
        engineLabel: llm.engineLabel,
        executionMode: "ADVISORY_ONLY",
      });
    }

    return NextResponse.json(fallback);
  } catch {
    return NextResponse.json({ error: "Unable to generate reviewer brief." }, { status: 500 });
  }
}
