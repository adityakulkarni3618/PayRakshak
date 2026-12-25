import { redactSensitiveTokens } from "./disputeAnalyzer";

export type ScamSignal = {
  code: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  explanation: string;
};

export type ParsedUpiUri = {
  pa?: string; // Payee VPA
  pn?: string; // Payee Name
  am?: string; // Amount
  tn?: string; // Note
  mc?: string; // Merchant Category Code
};

export type ScamCheckResult = {
  riskLevel: "HIGH" | "MEDIUM" | "LOW";
  riskScore: number;
  verdictTitle: string;
  summary: string;
  parsedUri: ParsedUpiUri | null;
  signals: ScamSignal[];
  safeActions: string[];
  executionMode: "ADVISORY_ONLY";
  engine: "GEMINI_FLASH" | "GROQ_LLAMA" | "RULE_BASED_ADVISORY";
  engineLabel: string;
};

export function parseUpiDeepLink(input: string): ParsedUpiUri | null {
  const m = input.match(/upi:\/\/pay\?([^\s"']+)/i);
  if (!m) return null;
  try {
    const params = new URLSearchParams(m[1]);
    const out: ParsedUpiUri = {};
    if (params.get("pa")) out.pa = params.get("pa") || undefined;
    if (params.get("pn")) out.pn = params.get("pn") || undefined;
    if (params.get("am")) out.am = params.get("am") || undefined;
    if (params.get("tn")) out.tn = params.get("tn") || undefined;
    if (params.get("mc")) out.mc = params.get("mc") || undefined;
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}

/**
 * Deterministic pre-payment UPI scam / phishing / QR safety evaluator.
 * Strictly ADVISORY_ONLY: warns about known scam patterns, never guarantees absolute safety.
 */
export function analyzeScamRiskLocally(rawInput: string): ScamCheckResult {
  const clean = redactSensitiveTokens(rawInput.trim());
  const lower = clean.toLowerCase();
  const parsedUri = parseUpiDeepLink(clean);
  const signals: ScamSignal[] = [];

  // 1. PIN-to-receive / Refund Collect Request Trap (Critical Indian UPI scam vector)
  if (
    /(enter|type|put|verify).{0,25}(upi\s*pin|mpin|pin|otp)/i.test(clean) &&
    /(receive|get|claim|cashback|refund|prize|lottery|credit|reward)/i.test(clean)
  ) {
    signals.push({
      code: "SCAM_PIN_TO_RECEIVE",
      severity: "HIGH",
      title: "UPI PIN Requested to Receive Money (Classic Collect Scam)",
      explanation:
        "You NEVER need to enter your UPI PIN or approve a collect request to receive a refund, cashback, or payment. Entering your PIN always DEBITS your account.",
    });
  } else if (/collect\s*request|approve\s*(request|mandate).{0,25}(receive|refund|cashback)/i.test(lower)) {
    signals.push({
      code: "SCAM_COLLECT_FOR_REFUND",
      severity: "HIGH",
      title: "Suspicious Refund / Cashback Collect Request",
      explanation:
        "Genuine merchant refunds credit automatically to your bank account without approving a UPI collect request.",
    });
  }

  // 2. Remote Screen Sharing App Trap
  if (/anydesk|teamviewer|quicksupport|rustdesk|ammyy|screen\s*share/i.test(lower)) {
    signals.push({
      code: "SCAM_REMOTE_ACCESS_APP",
      severity: "HIGH",
      title: "Remote Screen-Sharing App Mentioned",
      explanation:
        "Legitimate bank or UPI support staff NEVER ask you to install AnyDesk, TeamViewer, QuickSupport, or RustDesk.",
    });
  }

  // 3. KYC / Electricity / Courier / Account Block Urgency
  if (
    /(kyc|pan|aadhaar|electricity|power|courier|parcel|sim).{0,35}(suspend|block|expire|disconnect|update|freeze)/i.test(
      lower
    )
  ) {
    signals.push({
      code: "SCAM_URGENCY_IMPERSONATION",
      severity: "HIGH",
      title: "Urgency / Account-Suspension Impersonation Pattern",
      explanation:
        "Scammers send urgent KYC, electricity disconnection, or parcel hold warnings to rush victims into clicking phishing links or calling fake helplines.",
    });
  }

  // 4. Shortened URLs or APK downloads
  if (/(bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|t\.co|ngrok|\.apk\b)/i.test(lower)) {
    signals.push({
      code: "SCAM_SUSPICIOUS_LINK_OR_APK",
      severity: "HIGH",
      title: "Shortened Link or Side-Loaded APK Detected",
      explanation:
        "Shortened links or .apk file links in payment/KYC messages frequently distribute credential-stealing malware.",
    });
  }

  // 5. Suspicious VPA keywords (refund / kyc / helpline / prize / army / olx)
  const vpaMatch = clean.match(/([a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32})/);
  const vpaToCheck = parsedUri?.pa || vpaMatch?.[1] || "";
  if (vpaToCheck && /(refund|cashback|kyc|helpline|support|customercare|prize|lottery|reward)/i.test(vpaToCheck)) {
    signals.push({
      code: "SCAM_DECEPTIVE_VPA",
      severity: "MEDIUM",
      title: `Deceptive VPA Handle (${vpaToCheck})`,
      explanation:
        "Personal or unverified handles impersonating 'refund', 'kyc', or 'helpline' are commonly used in social engineering scams.",
    });
  }

  // 6. Pre-filled fixed amount inside QR deep link
  if (parsedUri?.am && Number(parsedUri.am) > 0) {
    signals.push({
      code: "QR_FIXED_AMOUNT",
      severity: "LOW",
      title: `QR Deep-Link Pre-fills Debit of ₹${Number(parsedUri.am).toLocaleString("en-IN")}`,
      explanation:
        "Confirm you intend to SEND (not receive) this exact amount to the listed payee VPA before scanning/approving.",
    });
  }

  let riskScore = 15;
  for (const s of signals) {
    if (s.severity === "HIGH") riskScore += 32;
    else if (s.severity === "MEDIUM") riskScore += 18;
    else riskScore += 8;
  }
  riskScore = Math.min(98, riskScore);

  const riskLevel: ScamCheckResult["riskLevel"] =
    riskScore >= 60 ? "HIGH" : riskScore >= 30 ? "MEDIUM" : "LOW";

  const verdictTitle =
    riskLevel === "HIGH"
      ? "High-Risk Scam Indicators Detected — Do NOT Pay or Enter UPI PIN"
      : riskLevel === "MEDIUM"
      ? "Caution Advised — Verify Payee Independently Before Paying"
      : "No Known Scam Keywords Flagged (Still Verify Payee Name)";

  const summary =
    signals.length > 0
      ? `Detected ${signals.length} warning signal(s). Never enter your UPI PIN to receive money or install screen-sharing apps.`
      : "No automated scam phrases were matched, though advisory checks cannot guarantee merchant legitimacy. Always verify the receiver's registered banking name in your UPI app before confirming.";

  const safeActions =
    riskLevel === "HIGH"
      ? [
          "Decline any pending UPI collect request and do NOT enter your UPI PIN.",
          "Do not click shortened links, download APK files, or call numbers inside the message.",
          "Report the suspicious number/link on Sanchar Saathi Chakshu (sancharsaathi.gov.in) or dial 1930 if money was debited.",
        ]
      : [
          "Verify the exact receiver banking name shown inside your UPI app before entering your PIN.",
          "Confirm via an official store receipt or verified merchant website rather than forwarded chat links.",
        ];

  return {
    riskLevel,
    riskScore,
    verdictTitle,
    summary,
    parsedUri,
    signals,
    safeActions,
    executionMode: "ADVISORY_ONLY",
    engine: "RULE_BASED_ADVISORY",
    engineLabel: "Deterministic Scam Shield (Local Fallback)",
  };
}
