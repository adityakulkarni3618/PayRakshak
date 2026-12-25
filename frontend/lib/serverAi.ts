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

let cachedGeminiModel: string | null = null;
let cachedGroqModel: string | null = null;

function defaultGeminiModels(): string[] {
  const explicit = (process.env.GEMINI_MODEL || "").trim();
  const base = ["gemini-flash-latest", "gemini-3-flash-preview", "gemini-2.5-flash"];
  const list = [
    ...(explicit ? [explicit] : []),
    ...(cachedGeminiModel ? [cachedGeminiModel] : []),
    ...base,
  ];
  return Array.from(new Set(list));
}

function defaultGroqModels(): string[] {
  const explicit = (process.env.GROQ_MODEL || "").trim();
  const base = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
  const list = [
    ...(explicit ? [explicit] : []),
    ...(cachedGroqModel ? [cachedGroqModel] : []),
    ...base,
  ];
  return Array.from(new Set(list));
}

async function discoverGeminiFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (!res.ok) return [];
    const json = await res.json();
    const raw: any[] = Array.isArray(json?.models) ? json.models : [];
    const ids = raw
      .filter(
        (m) =>
          Array.isArray(m?.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          typeof m?.name === "string"
      )
      .map((m) => String(m.name).replace(/^models\//, ""))
      .filter((id) => !/tts|image|embedding|aqa|robotics|computer-use|audio|veo|imagen/i.test(id));

    ids.sort((a, b) => {
      const score = (s: string) =>
        (s.includes("flash-latest") ? 50 : 0) +
        (s.includes("flash") ? 30 : 0) +
        (s.includes("lite") ? -5 : 0) +
        (s.includes("preview") ? -2 : 0);
      return score(b) - score(a);
    });
    return ids.slice(0, 3);
  } catch {
    return [];
  }
}

async function discoverGroqChatModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return [];
    const json = await res.json();
    const raw: any[] = Array.isArray(json?.data) ? json.data : [];
    const ids = raw
      .filter((m) => m?.active !== false && typeof m?.id === "string")
      .map((m) => String(m.id))
      .filter((id) => !/whisper|tts|guard|safeguard|orpheus|playai/i.test(id));

    ids.sort((a, b) => {
      const score = (s: string) =>
        (s.includes("llama-3.3") ? 40 : 0) +
        (s.includes("llama-3.1") ? 30 : 0) +
        (s.includes("llama") ? 20 : 0) +
        (s.includes("qwen") || s.includes("gpt-oss") ? 10 : 0);
      return score(b) - score(a);
    });
    return ids.slice(0, 3);
  } catch {
    return [];
  }
}

type AttemptOutcome = {
  ok: boolean;
  model: string;
  status: number | null;
  reason: string;
  data?: any;
};

async function tryGeminiRequest(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  timeoutMs: number
): Promise<AttemptOutcome> {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) {
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = typeof text === "string" ? parseJsonResponse(text) : null;
      if (parsed) {
        cachedGeminiModel = model;
        return { ok: true, model, status: res.status, reason: "OK", data: parsed };
      }
      return { ok: false, model, status: res.status, reason: "EMPTY_OR_INVALID_JSON" };
    }
    const errBody = await res.json().catch(() => null);
    const msg = errBody?.error?.status || errBody?.error?.message || `HTTP_${res.status}`;
    return { ok: false, model, status: res.status, reason: String(msg).slice(0, 120) };
  } catch (e: any) {
    return {
      ok: false,
      model,
      status: null,
      reason: e?.name === "TimeoutError" ? "TIMEOUT" : String(e?.name || "NETWORK_ERROR"),
    };
  }
}

async function runGeminiWithDiscovery(
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs: number
): Promise<AttemptOutcome> {
  const tried = new Set<string>();
  let last: AttemptOutcome = { ok: false, model: defaultGeminiModels()[0], status: null, reason: "UNCHECKED" };
  let sawNotFound = false;

  for (const model of defaultGeminiModels()) {
    tried.add(model);
    last = await tryGeminiRequest(apiKey, model, body, timeoutMs);
    if (last.ok) return last;
    if (last.status === 404) sawNotFound = true;
    else if (last.status === 401 || last.status === 403) return last;
  }

  if (sawNotFound) {
    const discovered = await discoverGeminiFlashModels(apiKey);
    for (const model of discovered) {
      if (tried.has(model)) continue;
      last = await tryGeminiRequest(apiKey, model, body, timeoutMs);
      if (last.ok) return last;
    }
  }
  return last;
}

async function tryGroqRequest(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  timeoutMs: number
): Promise<AttemptOutcome> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: "json_object" },
        messages,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) {
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      const parsed = typeof text === "string" ? parseJsonResponse(text) : null;
      if (parsed) {
        cachedGroqModel = model;
        return { ok: true, model, status: res.status, reason: "OK", data: parsed };
      }
      return { ok: false, model, status: res.status, reason: "EMPTY_OR_INVALID_JSON" };
    }
    const errBody = await res.json().catch(() => null);
    const msg = errBody?.error?.code || errBody?.error?.message || `HTTP_${res.status}`;
    return { ok: false, model, status: res.status, reason: String(msg).slice(0, 120) };
  } catch (e: any) {
    return {
      ok: false,
      model,
      status: null,
      reason: e?.name === "TimeoutError" ? "TIMEOUT" : String(e?.name || "NETWORK_ERROR"),
    };
  }
}

async function runGroqWithDiscovery(
  apiKey: string,
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  timeoutMs: number
): Promise<AttemptOutcome> {
  const tried = new Set<string>();
  let last: AttemptOutcome = { ok: false, model: defaultGroqModels()[0], status: null, reason: "UNCHECKED" };
  let sawNotFound = false;

  for (const model of defaultGroqModels()) {
    tried.add(model);
    last = await tryGroqRequest(apiKey, model, messages, temperature, timeoutMs);
    if (last.ok) return last;
    if (last.status === 404) sawNotFound = true;
    else if (last.status === 401 || last.status === 403) return last;
  }

  if (sawNotFound) {
    const discovered = await discoverGroqChatModels(apiKey);
    for (const model of discovered) {
      if (tried.has(model)) continue;
      last = await tryGroqRequest(apiKey, model, messages, temperature, timeoutMs);
      if (last.ok) return last;
    }
  }
  return last;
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
    const res = await runGeminiWithDiscovery(
      geminiKey,
      {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      },
      4500
    );
    if (res.ok) {
      return {
        engine: "GEMINI_FLASH",
        engineLabel: "Google Gemini Flash (Live AI)",
        data: res.data,
      };
    }
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    const res = await runGroqWithDiscovery(
      groqKey,
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      0.2,
      4500
    );
    if (res.ok) {
      return {
        engine: "GROQ_LLAMA",
        engineLabel: "Groq Llama AI (Live AI)",
        data: res.data,
      };
    }
  }

  return null;
}

export async function probeServerAi(): Promise<{ gemini: ProviderProbe; groq: ProviderProbe }> {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  const groqKey = (process.env.GROQ_API_KEY || "").trim();

  const gemini: ProviderProbe = geminiKey
    ? {
        configured: true,
        ...(await runGeminiWithDiscovery(
          geminiKey,
          {
            contents: [{ role: "user", parts: [{ text: 'Return {"ok":true}' }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
          },
          3500
        )),
      }
    : {
        configured: false,
        ok: false,
        model: defaultGeminiModels()[0],
        status: null,
        reason: "NOT_CONFIGURED",
      };

  const groq: ProviderProbe = groqKey
    ? {
        configured: true,
        ...(await runGroqWithDiscovery(
          groqKey,
          [{ role: "user", content: 'Return JSON {"ok":true}' }],
          0,
          3500
        )),
      }
    : {
        configured: false,
        ok: false,
        model: defaultGroqModels()[0],
        status: null,
        reason: "NOT_CONFIGURED",
      };

  return { gemini, groq };
}

export async function callGeminiVisionJson(
  systemPrompt: string,
  userPrompt: string,
  base64Data: string,
  mimeType: string
): Promise<LlmResult | null> {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey) return null;

  const res = await runGeminiWithDiscovery(
    geminiKey,
    {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        {
          role: "user",
          parts: [
            { text: userPrompt },
            { inlineData: { mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
    },
    7000
  );

  if (!res.ok) return null;
  return {
    engine: "GEMINI_FLASH",
    engineLabel: "Google Gemini Flash Vision",
    data: res.data,
  };
}
