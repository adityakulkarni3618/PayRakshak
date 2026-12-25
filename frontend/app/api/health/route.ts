import { NextRequest, NextResponse } from "next/server";
import { probeServerAi } from "@/lib/serverAi";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const geminiConfigured = Boolean((process.env.GEMINI_API_KEY || "").trim());
  const groqConfigured = Boolean((process.env.GROQ_API_KEY || "").trim());
  const backendUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  const shouldProbe = req.nextUrl.searchParams.get("probe") === "1";

  const payload: Record<string, unknown> = {
    status: "ok",
    ai: {
      geminiConfigured,
      groqConfigured,
      visionReady: geminiConfigured,
      mode: geminiConfigured || groqConfigured ? "HYBRID_LIVE_AI" : "DETERMINISTIC_FALLBACK",
    },
    backendConfigured: Boolean(backendUrl && !backendUrl.includes("localhost")),
  };

  if (shouldProbe) {
    payload.probe = await probeServerAi();
  }

  return NextResponse.json(payload);
}
