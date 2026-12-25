/**
 * Server-only LLM gateway for Gemini Flash (Text + Vision) & Groq.
 * Never import this file in client components; API keys remain strictly server-side.
 */

export type LlmResult = {
  engine: "GEMINI_FLASH" | "GROQ_LLAMA";
  engineLabel: string;
  data: any;
};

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
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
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
        signal: AbortSignal.timeout(9500),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            engine: "GEMINI_FLASH",
            engineLabel: "Google Gemini Flash (Live AI)",
            data: JSON.parse(text),
          };
        }
      }
    } catch {
      // Fall through cleanly to Groq or deterministic fallback
    }
  }

  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const model = process.env.GROQ_MODEL || "llama-3.3-70b-instant";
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
        signal: AbortSignal.timeout(9500),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (text) {
          return {
            engine: "GROQ_LLAMA",
            engineLabel: "Groq Llama AI (Live AI)",
            data: JSON.parse(text),
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic fallback
    }
  }

  return null;
}

export async function callGeminiVisionJson(
  systemPrompt: string,
  userPrompt: string,
  base64Data: string,
  mimeType: string
): Promise<LlmResult | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) return null;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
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
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return {
      engine: "GEMINI_FLASH",
      engineLabel: "Google Gemini Flash Vision",
      data: JSON.parse(text),
    };
  } catch {
    return null;
  }
}
