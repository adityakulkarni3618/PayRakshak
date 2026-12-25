import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/apiRateLimit";
import {
  analyzeDisputeLocally,
  DisputeAnalysisResult,
  formatComplaintText,
  localizeDisputeResult,
  redactSensitiveTokens,
  RiskLevel,
} from "@/lib/disputeAnalyzer";
import { callServerJsonLlm, getResponseLanguageInstruction } from "@/lib/serverAi";

const SYSTEM_PROMPT = `You are UPIResolve AI 2.0 (PayRakshak), an advisory-only Indian UPI financial dispute copilot.
Rules:
1. Never claim a refund was issued or a transaction status was altered. Keep transactionStatus as a verification state (e.g. "Requires verification").
2. Never ask for or output UPI PINs, OTPs, CVVs, or passwords.
3. Explain clearly WHY the complaint was classified into the chosen category.
4. Return ONLY valid JSON matching this schema:
{
  "complaintCategory": string,
  "categoryCode": "FAILED_TRANSACTION" | "DUPLICATE_PAYMENT" | "UNAUTHORIZED_TRANSACTION" | "INCORRECT_AMOUNT" | "MERCHANT_NON_DELIVERY" | "REFUND_DELAY" | "PENDING_TRANSACTION" | "OTHER",
  "transactionAmount": string,
  "problemSummary": string,
  "informationRequired": string[],
  "complaintPriority": "LOW" | "MEDIUM" | "HIGH",
  "priorityReason": string,
  "classificationReasoning": string,
  "transactionStatus": string,
  "riskLevel": "LOW" | "MEDIUM" | "HIGH",
  "riskScore": number,
  "riskFactors": [{"code": string, "label": string, "severity": "INFO" | "WARNING" | "HIGH", "detail": string}],
  "suggestedAction": string,
  "complaintDraft": {
    "subject": string,
    "transactionDetails": string,
    "problemDescription": string,
    "expectedResolution": string,
    "evidenceChecklist": string[]
  },
  "nextSteps": string[]
}`;

function mergeLlmResponse(
  rawJson: any,
  fallback: DisputeAnalysisResult,
  engine: "GEMINI_FLASH" | "GROQ_LLAMA",
  engineLabel: string
): DisputeAnalysisResult {
  const validRisk: RiskLevel = ["LOW", "MEDIUM", "HIGH"].includes(rawJson?.riskLevel)
    ? rawJson.riskLevel
    : fallback.riskLevel;
  const validPriority: RiskLevel = ["LOW", "MEDIUM", "HIGH"].includes(rawJson?.complaintPriority)
    ? rawJson.complaintPriority
    : fallback.complaintPriority;
  const score = Number(rawJson?.riskScore);

  const rawDraft = rawJson?.complaintDraft;
  const complaintDraft = {
    subject:
      typeof rawDraft?.subject === "string" && rawDraft.subject.trim()
        ? redactSensitiveTokens(rawDraft.subject)
        : fallback.complaintDraft.subject,
    transactionDetails:
      typeof rawDraft?.transactionDetails === "string" && rawDraft.transactionDetails.trim()
        ? redactSensitiveTokens(rawDraft.transactionDetails)
        : fallback.complaintDraft.transactionDetails,
    problemDescription:
      typeof rawDraft?.problemDescription === "string" && rawDraft.problemDescription.trim()
        ? redactSensitiveTokens(rawDraft.problemDescription)
        : fallback.complaintDraft.problemDescription,
    expectedResolution:
      typeof rawDraft?.expectedResolution === "string" && rawDraft.expectedResolution.trim()
        ? redactSensitiveTokens(rawDraft.expectedResolution)
        : fallback.complaintDraft.expectedResolution,
    evidenceChecklist:
      Array.isArray(rawDraft?.evidenceChecklist) && rawDraft.evidenceChecklist.length > 0
        ? rawDraft.evidenceChecklist.map((x: unknown) => String(x)).slice(0, 6)
        : fallback.complaintDraft.evidenceChecklist,
  };

  return {
    ...fallback,
    complaintCategory:
      typeof rawJson?.complaintCategory === "string" && rawJson.complaintCategory.trim()
        ? rawJson.complaintCategory.trim()
        : fallback.complaintCategory,
    categoryCode:
      typeof rawJson?.categoryCode === "string" ? rawJson.categoryCode : fallback.categoryCode,
    transactionAmount:
      typeof rawJson?.transactionAmount === "string" && rawJson.transactionAmount.trim()
        ? rawJson.transactionAmount.trim()
        : fallback.transactionAmount,
    problemSummary:
      typeof rawJson?.problemSummary === "string" && rawJson.problemSummary.trim()
        ? rawJson.problemSummary.trim()
        : fallback.problemSummary,
    informationRequired:
      Array.isArray(rawJson?.informationRequired) && rawJson.informationRequired.length > 0
        ? rawJson.informationRequired.map((x: unknown) => String(x)).slice(0, 5)
        : fallback.informationRequired,
    complaintPriority: validPriority,
    priorityReason:
      typeof rawJson?.priorityReason === "string" && rawJson.priorityReason.trim()
        ? rawJson.priorityReason.trim()
        : fallback.priorityReason,
    classificationReasoning:
      typeof rawJson?.classificationReasoning === "string" && rawJson.classificationReasoning.trim()
        ? rawJson.classificationReasoning.trim()
        : fallback.classificationReasoning,
    transactionStatus:
      typeof rawJson?.transactionStatus === "string" && rawJson.transactionStatus.trim()
        ? rawJson.transactionStatus.trim()
        : fallback.transactionStatus,
    riskLevel: validRisk,
    riskScore: Number.isFinite(score)
      ? Math.max(0, Math.min(100, Math.round(score)))
      : fallback.riskScore,
    riskFactors:
      Array.isArray(rawJson?.riskFactors) && rawJson.riskFactors.length > 0
        ? rawJson.riskFactors.slice(0, 4)
        : fallback.riskFactors,
    suggestedAction:
      typeof rawJson?.suggestedAction === "string" && rawJson.suggestedAction.trim()
        ? rawJson.suggestedAction.trim()
        : fallback.suggestedAction,
    complaintDraft,
    generatedComplaint: formatComplaintText(complaintDraft),
    nextSteps:
      Array.isArray(rawJson?.nextSteps) && rawJson.nextSteps.length > 0
        ? rawJson.nextSteps.map((s: unknown) => String(s)).slice(0, 5)
        : fallback.nextSteps,
    hybridPipeline: {
      ...fallback.hybridPipeline,
      generativeReasoner: engineLabel,
    },
    engine,
    engineLabel,
  };
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkApiRateLimit(ip, "analyze-dispute", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a few seconds before trying again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }
  try {
    const body = await req.json().catch(() => ({}));
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    if (rawText.length < 10) {
      return NextResponse.json(
        { error: "Please enter at least 10 characters describing your UPI issue or bank alert." },
        { status: 400 }
      );
    }

    const lang = typeof body?.lang === "string" ? body.lang : "en";
    const sanitizedText = redactSensitiveTokens(rawText.slice(0, 2000));
    const baseFallback = analyzeDisputeLocally(sanitizedText, {
      amount: typeof body?.amount === "string" ? body.amount : undefined,
      counterparty: typeof body?.counterparty === "string" ? body.counterparty : undefined,
      ref: typeof body?.ref === "string" ? body.ref : undefined,
    });
    const fallback = localizeDisputeResult(baseFallback, lang);

    const userPrompt = `${getResponseLanguageInstruction(lang)}\n\nAnalyze this UPI financial dispute description:\n"${sanitizedText}"\nExtracted metadata: amount=${fallback.extracted.amount || "unknown"}, ref=${fallback.extracted.ref || "unknown"}, counterparty=${fallback.extracted.counterparty || "unknown"}.`;

    const llm = await callServerJsonLlm(SYSTEM_PROMPT, userPrompt);
    if (llm) {
      return NextResponse.json(mergeLlmResponse(llm.data, fallback, llm.engine, llm.engineLabel));
    }

    return NextResponse.json(fallback);
  } catch {
    return NextResponse.json({ error: "Unable to analyze complaint right now." }, { status: 500 });
  }
}
