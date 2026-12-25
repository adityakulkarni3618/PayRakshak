import { NextRequest, NextResponse } from "next/server";
import { checkApiRateLimit, getClientIp } from "@/lib/apiRateLimit";
import { redactSensitiveTokens } from "@/lib/disputeAnalyzer";
import { callServerJsonLlm, getResponseLanguageInstruction } from "@/lib/serverAi";

const SYSTEM_PROMPT = `You are the AI Resolution Assistant for UPIResolve AI 2.0 (PayRakshak).
Answer user questions about UPI disputes, failed transactions, duplicate debits, pending statuses, and complaint filing in India.
Rules:
1. Explicitly distinguish between General NPCI/RBI Guidelines vs Bank-Specific Policies.
2. Never ask for or output UPI PINs, OTPs, or passwords.
3. Never promise an automatic refund; stay advisory-only.
4. Return ONLY valid JSON:
{
  "answer": string (clear 2-4 sentence explanation),
  "generalGuidance": string (standard NPCI / RBI rule, e.g. T+1 auto-reversal),
  "bankSpecificNote": string (what depends on the user's specific bank or PSP app),
  "checklist": string[] (2-4 practical things to check or prepare)
}`;

function fallbackResolutionAnswer(q: string) {
  const lower = q.toLowerCase();

  if (/twice|duplicate|double|two times/i.test(lower)) {
    return {
      answer:
        "If money was deducted twice for one UPI payment, do not panic—check whether both debits have separate 12-digit UPI Reference Numbers (RRN). Often one leg fails at the NPCI switch and reverses automatically, while two settled RRNs require a duplicate-charge dispute.",
      generalGuidance:
        "Under NPCI UPI dispute rules, failed debits should auto-reverse within T+1 business day; unresolved duplicate settlements can be disputed through your PSP app or bank.",
      bankSpecificNote:
        "Exact refund posting timelines (typically 1–5 business days) and in-app dispute buttons vary by issuing bank and PSP (Google Pay, PhonePe, Paytm, BHIM).",
      checklist: [
        "Note both 12-digit RRN numbers from your bank SMS or UPI app.",
        "Confirm with the merchant that only one order was fulfilled.",
        "Raise a dispute on the duplicate RRN if not reversed after T+1 day.",
      ],
    };
  }

  if (/pending|processing|stuck/i.test(lower)) {
    return {
      answer:
        "A 'Pending' UPI status means the NPCI switch has not yet received final confirmation from either the remitter or beneficiary bank. Avoid retrying the payment immediately so you don't accidentally cause a duplicate debit.",
      generalGuidance:
        "NPCI recommends waiting for terminal switch settlement (usually within 30–60 minutes, or T+1 day for bank reconciliation) before raising a failed-transaction ticket.",
      bankSpecificNote:
        "Some banks mark pending debits as 'Hold/Lien' temporarily before releasing funds; check your bank's net-banking or passbook status directly.",
      checklist: [
        "Wait 30–60 minutes and refresh transaction history.",
        "Check if your bank balance was actually debited or only held.",
        "Save the RRN if the status stays Pending beyond 24 hours.",
      ],
    };
  }

  if (/information|provide|details|documents|evidence/i.test(lower)) {
    return {
      answer:
        "Providing complete transaction metadata helps support agents and bank switches reconcile your case without back-and-forth delays. Never include your UPI PIN, MPIN, or OTP.",
      generalGuidance:
        "Standard NPCI/bank dispute tickets require the 12-digit RRN/UTR, transaction date & time, exact amount, and counterparty VPA.",
      bankSpecificNote:
        "Individual banks may additionally ask for a passbook PDF excerpt, merchant cancellation email, or cybercrime acknowledgement number (for unauthorized claims).",
      checklist: [
        "12-digit UPI Reference Number (RRN / UTR)",
        "Exact transaction amount, date, and timestamp",
        "UPI app screenshot & bank debit SMS alert",
        "Merchant order ID (for shopping/delivery disputes)",
      ],
    };
  }

  if (/raise|file|complaint|how do i/i.test(lower)) {
    return {
      answer:
        "Start by raising an in-app dispute on the exact transaction inside your UPI app (Google Pay, PhonePe, Paytm, BHIM). If unresolved, escalate to your issuing bank's UPI grievance cell with your RRN and generated PayRakshak complaint.",
      generalGuidance:
        "If a bank does not resolve your complaint within 30 days (or rejects it unsatisfactorily), you can escalate to the RBI Integrated Ombudsman at cms.rbi.org.in.",
      bankSpecificNote:
        "Each bank has its own Nodal Officer email/web form and SLA portal; check your bank's official Grievance Redressal page.",
      checklist: [
        "Step 1: Raise ticket inside your UPI PSP app using the transaction ID.",
        "Step 2: Submit the generated complaint + RRN to your issuing bank.",
        "Step 3: Escalate to RBI Ombudsman (cms.rbi.org.in) if unresolved.",
      ],
    };
  }

  return {
    answer:
      "A UPI transaction can fail after debit due to network timeouts between your bank, the NPCI switch, and the receiver's bank, or due to daily limit / VPA validation errors. When funds are debited on a failed leg, the switch logs a reversal requirement.",
    generalGuidance:
      "Under RBI Turnaround Time (TAT) guidelines for failed UPI transactions (debit without credit), auto-reversal should occur within T+1 calendar/business day; delays beyond T+1 may qualify for bank review.",
    bankSpecificNote:
      "Cut-off hours, lien release speed, and automated SMS notifications depend on your specific issuing bank's core banking system.",
    checklist: [
      "Check your bank mini-statement to confirm whether reversal already posted.",
      "Keep the 12-digit RRN handy before contacting bank support.",
      "Use our AI Copilot to draft a formal dispute complaint if T+1 has passed.",
    ],
  };
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkApiRateLimit(ip, "resolution-chat", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many questions right now. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }
  try {
    const body = await req.json().catch(() => ({}));
    const rawQ = typeof body?.question === "string" ? body.question.trim() : "";
    if (rawQ.length < 3) {
      return NextResponse.json({ error: "Please enter a question." }, { status: 400 });
    }
    const cleanQ = redactSensitiveTokens(rawQ.slice(0, 1000));
    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-6) : [];
    const historyBlock = rawHistory
      .filter((h: any) => typeof h?.question === "string" && typeof h?.answer === "string")
      .map(
        (h: any) =>
          `User: ${redactSensitiveTokens(h.question.slice(0, 300))}\nAssistant: ${redactSensitiveTokens(
            h.answer.slice(0, 400)
          )}`
      )
      .join("\n\n");

    const pBank =
      typeof body?.profileContext?.primaryBank === "string"
        ? redactSensitiveTokens(body.profileContext.primaryBank.trim().slice(0, 80))
        : "";
    const pPsp =
      typeof body?.profileContext?.preferredPsp === "string"
        ? redactSensitiveTokens(body.profileContext.preferredPsp.trim().slice(0, 40))
        : "";
    const profileLine =
      pBank || pPsp
        ? `User profile preferences: Issuing Bank=${pBank || "unspecified"}, UPI App=${pPsp || "unspecified"}. Tailor the Bank-Specific Policy Note accordingly.`
        : "";

    const lang = typeof body?.lang === "string" ? body.lang : "en";
    const fb = fallbackResolutionAnswer(cleanQ);
    if (pBank || pPsp) {
      fb.bankSpecificNote = `For ${[pPsp, pBank].filter(Boolean).join(" / ")}: open the transaction detail screen inside ${
        pPsp || "your UPI app"
      } to raise an in-app ticket with your RRN, or contact ${pBank || "your issuing bank"}'s official UPI grievance cell if T+1 has elapsed.`;
    }
    if (lang === "hi") {
      fb.answer =
        "यदि UPI से पैसे कटने के बाद भुगतान विफल या लंबित दिखता है, तो तुरंत दोबारा भुगतान न करें। अपने बैंक स्टेटमेंट और 12-अंकीय RRN की जांच करें।";
      fb.generalGuidance =
        "RBI / NPCI नियमों के अनुसार विफल UPI डेबिट (क्रेडिट के बिना) का ऑटो-रिवर्सल T+1 कार्य दिवस के भीतर होना चाहिए; देरी पर ₹100/दिन मुआवज़ा नियम लागू हो सकता है।";
      fb.bankSpecificNote = `${
        pBank || "आपका बैंक"
      } और ${pPsp || "आपका UPI ऐप"} अपनी आंतरिक नीतियों के अनुसार RRN सत्यापन और नोडल शिकायत निपटान समय तय करते हैं।`;
    } else if (lang === "mr") {
      fb.answer =
        "जर UPI मधून पैसे वजा झाल्यानंतर व्यवहार अयशस्वी किंवा प्रलंबित दिसत असेल, तर लगेच पुन्हा पेमेंट करू नका. तुमचे बँक स्टेटमेंट आणि 12-अंकी RRN तपासा.";
      fb.generalGuidance =
        "RBI / NPCI नियमांनुसार अयशस्वी UPI डेबिट (क्रेडिटशिवाय) T+1 दिवसांत आपोआप परत होणे आवश्यक आहे; विलंबासाठी ₹100/दिवस भरपाई नियम लागू होऊ शकतो.";
      fb.bankSpecificNote = `${
        pBank || "तुमची बँक"
      } आणि ${pPsp || "तुमचे UPI अॅप"} यांच्या अंतर्गत धोरणानुसार RRN पडताळणी व तक्रार निवारण कालावधी ठरतो.`;
    }

    const promptParts = [
      getResponseLanguageInstruction(lang),
      profileLine,
      historyBlock ? `Prior conversation:\n${historyBlock}` : "",
      `Question about UPI disputes:\n"${cleanQ}"`,
    ].filter(Boolean);

    const llm = await callServerJsonLlm(SYSTEM_PROMPT, promptParts.join("\n\n"));

    if (llm?.data && typeof llm.data.answer === "string") {
      return NextResponse.json({
        answer: redactSensitiveTokens(llm.data.answer),
        generalGuidance:
          typeof llm.data.generalGuidance === "string"
            ? redactSensitiveTokens(llm.data.generalGuidance)
            : fb.generalGuidance,
        bankSpecificNote:
          typeof llm.data.bankSpecificNote === "string"
            ? redactSensitiveTokens(llm.data.bankSpecificNote)
            : fb.bankSpecificNote,
        checklist:
          Array.isArray(llm.data.checklist) && llm.data.checklist.length > 0
            ? llm.data.checklist.map((x: unknown) => String(x)).slice(0, 5)
            : fb.checklist,
        engine: llm.engine,
        engineLabel: llm.engineLabel,
      });
    }

    return NextResponse.json({
      ...fb,
      engine: "RULE_BASED_ADVISORY",
      engineLabel: "Verified Knowledge Base (Local Fallback)",
    });
  } catch {
    return NextResponse.json({ error: "Unable to answer right now." }, { status: 500 });
  }
}
