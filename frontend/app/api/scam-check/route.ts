import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/apiRateLimit";
import { redactSensitiveTokens } from "@/lib/disputeAnalyzer";
import { analyzeScamRiskLocally, localizeScamResult, ScamCheckResult } from "@/lib/scamShield";
import { callServerJsonLlm, getResponseLanguageInstruction } from "@/lib/serverAi";

const SCAM_SYSTEM = `You are the Pre-Payment UPI Scam Shield for PayRakshak (UPIResolve AI).
A user pasted a suspicious SMS, WhatsApp message, VPA handle, or upi://pay QR link BEFORE paying.
Rules:
1. Stay strictly ADVISORY_ONLY: never guarantee a link/payee is safe, and never ask for UPI PINs or OTPs.
2. Remind users that UPI PIN is ONLY for sending money, never for receiving refunds/cashback.
3. Return ONLY valid JSON:
{
  "verdictTitle": string,
  "summary": string (2-3 clear sentences),
  "safeActions": string[] (2-4 concrete safety steps)
}`;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkApiRateLimit(ip, "scam-check", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many scam-check requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const raw = typeof body?.text === "string" ? body.text.trim() : "";
    if (raw.length < 5) {
      return NextResponse.json(
        { error: "Paste a suspicious SMS, WhatsApp message, VPA, or upi://pay link (min 5 chars)." },
        { status: 400 }
      );
    }

    const lang = typeof body?.lang === "string" ? body.lang : "en";
    const sanitized = redactSensitiveTokens(raw.slice(0, 2000));
    const local: ScamCheckResult = localizeScamResult(analyzeScamRiskLocally(sanitized), lang);

    const prompt = `${getResponseLanguageInstruction(lang)}\n\nMessage / QR / VPA to evaluate:\n"${sanitized}"\nDeterministic signals found (${local.riskLevel}, score=${local.riskScore}):\n${local.signals
      .map((s) => `- [${s.code}] (${s.severity}): ${s.explanation}`)
      .join("\n") || "None"}`;

    const llm = await callServerJsonLlm(SCAM_SYSTEM, prompt);
    if (llm?.data && typeof llm.data.summary === "string") {
      return NextResponse.json({
        ...local,
        verdictTitle:
          typeof llm.data.verdictTitle === "string" && llm.data.verdictTitle.trim()
            ? redactSensitiveTokens(llm.data.verdictTitle)
            : local.verdictTitle,
        summary: redactSensitiveTokens(llm.data.summary),
        safeActions:
          Array.isArray(llm.data.safeActions) && llm.data.safeActions.length > 0
            ? llm.data.safeActions.map((x: unknown) => redactSensitiveTokens(String(x))).slice(0, 4)
            : local.safeActions,
        engine: llm.engine,
        engineLabel: llm.engineLabel,
      });
    }

    return NextResponse.json(local);
  } catch {
    return NextResponse.json({ error: "Unable to analyze message right now." }, { status: 500 });
  }
}
