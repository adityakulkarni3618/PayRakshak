import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/apiRateLimit";
import { redactSensitiveTokens } from "@/lib/disputeAnalyzer";
import { callGeminiVisionJson } from "@/lib/serverAi";

const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BASE64_CHARS = 5_600_000; // ~4 MB binary image

const VISION_SYSTEM = `You are a UPI payment receipt & screenshot parser for UPIResolve AI (PayRakshak).
Extract visible transaction details accurately from the uploaded payment screenshot (Google Pay, PhonePe, Paytm, BHIM, or bank SMS screenshot).
Rules:
1. Never invent or guess an RRN/UTR, amount, or VPA that is not clearly visible; return null for unseen fields.
2. Never extract or output any UPI PIN, OTP, MPIN, or full bank account number.
3. Return ONLY valid JSON matching:
{
  "amount": string | null (numeric string without currency symbol, e.g. "5000"),
  "rrn": string | null (12-digit UPI Ref / UTR if visible),
  "vpa": string | null (counterparty UPI ID or merchant name),
  "status": "FAILED" | "PENDING" | "SUCCESS" | "UNKNOWN",
  "appName": string | null (e.g. "Google Pay", "PhonePe", "Paytm"),
  "occurredAt": string | null,
  "draftDescription": string (1-2 sentence clean dispute prompt summarizing what the screenshot shows)
}`;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkApiRateLimit(ip, "extract-receipt", 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many receipt scan requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mimeType = typeof body?.mimeType === "string" ? body.mimeType : "";
    const base64Data = typeof body?.imageBase64 === "string" ? body.imageBase64.trim() : "";

    if (!ALLOWED_MIMES.has(mimeType) || !base64Data) {
      return NextResponse.json(
        { error: "Please upload a valid PNG, JPG, or WEBP UPI screenshot." },
        { status: 400 }
      );
    }

    if (base64Data.length > MAX_BASE64_CHARS) {
      return NextResponse.json(
        { error: "Screenshot is larger than 4 MB. Please upload a smaller image." },
        { status: 413 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          visionAvailable: false,
          error:
            "Screenshot OCR requires GEMINI_API_KEY on the server. Paste your bank SMS text or describe the transaction directly below.",
        },
        { status: 503 }
      );
    }

    const res = await callGeminiVisionJson(
      VISION_SYSTEM,
      "Extract visible UPI payment details from this screenshot for an advisory dispute check.",
      base64Data,
      mimeType
    );

    if (!res?.data) {
      return NextResponse.json(
        {
          visionAvailable: true,
          error:
            "Could not extract structured fields from this image. Please type the issue or paste the bank SMS.",
        },
        { status: 422 }
      );
    }

    const d = res.data;
    return NextResponse.json({
      visionAvailable: true,
      engineLabel: res.engineLabel,
      amount: typeof d.amount === "string" ? d.amount.replace(/[^\d.]/g, "") || null : null,
      rrn: typeof d.rrn === "string" ? redactSensitiveTokens(d.rrn) : null,
      vpa: typeof d.vpa === "string" ? redactSensitiveTokens(d.vpa) : null,
      status: ["FAILED", "PENDING", "SUCCESS", "UNKNOWN"].includes(d.status) ? d.status : "UNKNOWN",
      appName: typeof d.appName === "string" ? d.appName : null,
      occurredAt: typeof d.occurredAt === "string" ? d.occurredAt : null,
      draftDescription:
        typeof d.draftDescription === "string" && d.draftDescription.trim()
          ? redactSensitiveTokens(d.draftDescription)
          : "Uploaded UPI payment screenshot for dispute verification.",
    });
  } catch {
    return NextResponse.json({ error: "Unable to process receipt image right now." }, { status: 500 });
  }
}
