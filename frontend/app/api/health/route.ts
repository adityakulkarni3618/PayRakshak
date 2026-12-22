import { NextResponse } from "next/server";

export async function GET() {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const groqConfigured = Boolean(process.env.GROQ_API_KEY);
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "";

  return NextResponse.json({
    status: "ok",
    ai: {
      geminiConfigured,
      groqConfigured,
      visionReady: geminiConfigured,
      mode: geminiConfigured || groqConfigured ? "HYBRID_LIVE_AI" : "DETERMINISTIC_FALLBACK",
    },
    backendConfigured: Boolean(backendUrl && !backendUrl.includes("localhost")),
  });
}
