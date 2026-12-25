/**
 * Server-only LLM gateway for Gemini Flash (Text + Vision) & Groq.
 * Never import this file in client components; API keys remain strictly server-side.
 */

export type LlmResult = {
  engine: "GEMINI_FLASH" | "GROQ_LLAMA";
  engineLabel: string;
  data: any;
};

export type ProviderProbe = {
  configured: boolean;
  ok: boolean;
  model: string;
  status: number | null;
  reason: string;
};

export function parseJsonResponse(raw: string): any | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences or prose around JSON object
    const unfenced = trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(unfenced);
    } catch {
      const start = unfenced.indexOf("{");
      const end = unfenced.lastIndexOf("}");
      if (start >= 0 && end > start) {
        try {
          return JSON.parse(unfenced.slice(start, end + 1));
        } catch {
          return null;
        }
      }
      return null;
    }
  }
}

function getGeminiCandidateModels(): string[] {
  const explicit = (process.env.GEMINI_MODEL || "").trim();
  if (explicit) return [explicit];
  return ["gemini-2.5-flash", "gemini-2.0-flash"];
}

export function getResponseLanguageInstruction(lang?: string): string {
  if (lang === "hi") {
    return "Language requirement: Write all natural-language descriptive fields (such as summary, explanations, problemSummary, transactionStatus, suggestedAction, nextSteps, safeActions, answer, generalGuidance, bankSpecificNote) in clear Hindi (Devanagari script). Keep JSON keys and enum codes (e.g. FAILED_TRANSACTION, HIGH, MEDIUM, LOW, ADVISORY_ONLY) in English.";
  }
  if (lang === "mr") {
    return "Language requirement: Write all natural-language descriptive fields (such as summary, explanations, problemSummary, transactionStatus, suggestedAction, nextSteps, safeActions, answer, generalGuidance, bankSpecificNote) in clear Marathi (Devanagari script). Keep JSON keys and enum codes (e.g. FAILED_TRANSACTION, HIGH, MEDIUM, LOW, ADVISORY_ONLY) in English.";
  }
  if (lang === "bn") {
    return "Language requirement: Write all natural-language descriptive fields in clear Bengali. Keep JSON keys and enum codes in English.";
  }
  return "Language requirement: Write all descriptive fields in clear English.";
}

export async function callServerJsonLlm(
  systemPrompt: string,
  userPrompt: string
): Promise<LlmResult | null> {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (geminiKey) {
    for (const model of getGeminiCandidateModels()) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (res.ok) {
          const json = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          const parsed = typeof text === "string" ? parseJsonResponse(text) : null;
          if (parsed) {
            return {
              engine: "GEMINI_FLASH",
              engineLabel: "Google Gemini Flash (Live AI)",
              data: parsed,
            };
          }
        }
      } catch {
        // Try next candidate model or fall through cleanly to Groq
      }
    }
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    try {
      const model = (process.env.GROQ_MODEL || "llama-3.3-70b-instant").trim();
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        const parsed = typeof text === "string" ? parseJsonResponse(text) : null;
        if (parsed) {
          return {
            engine: "GROQ_LLAMA",
            engineLabel: "Groq Llama AI (Live AI)",
            data: parsed,
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic fallback
    }
  }

  return null;
}

export async function probeServerAi(): Promise<{ gemini: ProviderProbe; groq: ProviderProbe }> {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  const groqKey = (process.env.GROQ_API_KEY || "").trim();

  let geminiProbe: ProviderProbe = {
    configured: Boolean(geminiKey),
    ok: false,
    model: getGeminiCandidateModels()[0],
    status: null,
    reason: geminiKey ? "UNCHECKED" : "NOT_CONFIGURED",
  };

  if (geminiKey) {
    for (const model of getGeminiCandidateModels()) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: 'Return {"ok":true}' }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          geminiProbe = { configured: true, ok: true, model, status: res.status, reason: "OK" };
          break;
        }
        const errBody = await res.json().catch(() => null);
        const msg = errBody?.error?.status || errBody?.error?.message || `HTTP_${res.status}`;
        geminiProbe = {
          configured: true,
          ok: false,
          model,
          status: res.status,
          reason: String(msg).slice(0, 120),
        };
      } catch (e: any) {
        geminiProbe = {
          configured: true,
          ok: false,
          model,
          status: null,
          reason: e?.name === "TimeoutError" ? "TIMEOUT" : String(e?.name || "NETWORK_ERROR"),
        };
      }
    }
  }

  const groqModel = (process.env.GROQ_MODEL || "llama-3.3-70b-instant").trim();
  let groqProbe: ProviderProbe = {
    configured: Boolean(groqKey),
    ok: false,
    model: groqModel,
    status: null,
    reason: groqKey ? "UNCHECKED" : "NOT_CONFIGURED",
  };

  if (groqKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: groqModel,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: 'Return JSON {"ok":true}' }],
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        groqProbe = { configured: true, ok: true, model: groqModel, status: res.status, reason: "OK" };
      } else {
        const errBody = await res.json().catch(() => null);
        const msg = errBody?.error?.code || errBody?.error?.message || `HTTP_${res.status}`;
        groqProbe = {
          configured: true,
          ok: false,
          model: groqModel,
          status: res.status,
          reason: String(msg).slice(0, 120),
        };
      }
    } catch (e: any) {
      groqProbe = {
        configured: true,
        ok: false,
        model: groqModel,
        status: null,
        reason: e?.name === "TimeoutError" ? "TIMEOUT" : String(e?.name || "NETWORK_ERROR"),
      };
    }
  }

  return { gemini: geminiProbe, groq: groqProbe };
}

export async function callGeminiVisionJson(
  systemPrompt: string,
  userPrompt: string,
  base64Data: string,
  mimeType: string
): Promise<LlmResult | null> {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey) return null;

  for (const model of getGeminiCandidateModels()) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: "user",
              parts: [
                { text: userPrompt },
                {
                  inlineData: {
                    mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(7000),
      });

      if (!res.ok) continue;
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = typeof text === "string" ? parseJsonResponse(text) : null;
      if (!parsed) continue;
      return {
        engine: "GEMINI_FLASH",
        engineLabel: "Google Gemini Flash Vision",
        data: parsed,
      };
    } catch {
      // Try next candidate model
    }
  }
  return null;
}
