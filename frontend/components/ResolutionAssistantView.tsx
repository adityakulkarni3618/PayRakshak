"use client";

import { useState } from "react";
import { LiquidHeart } from "@/components/motion/MicroInteractions";
import TatTimelineCalculator from "@/components/TatTimelineCalculator";
import BankDirectoryCard from "@/components/BankDirectoryCard";
import type { UserProfileData } from "@/lib/userProfile";

type ChatTurn = {
  id: string;
  question: string;
  answer: string;
  generalGuidance: string;
  bankSpecificNote: string;
  checklist: string[];
  engineLabel: string;
};

const FAQ_CHIPS = [
  "Why was my transaction unsuccessful?",
  "What should I do if money was deducted twice?",
  "How do I raise a complaint?",
  "What information should I provide?",
  "What does pending transaction status mean?",
];

export default function ResolutionAssistantView({
  userProfile,
}: {
  userProfile?: UserProfileData;
}) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "welcome",
      question: "Why was my transaction unsuccessful?",
      answer:
        "A UPI transaction can fail after debit due to network timeouts between your bank, the NPCI switch, and the receiver's bank, or due to daily limit / VPA validation errors. When funds are debited on a failed leg, the switch logs a reversal requirement.",
      generalGuidance:
        "Under RBI Turnaround Time (TAT) guidelines for failed UPI transactions (debit without credit), auto-reversal should occur within T+1 business day.",
      bankSpecificNote:
        "Cut-off hours, lien release speed, and SMS notifications depend on your specific issuing bank's core banking policy.",
      checklist: [
        "Check your bank mini-statement to confirm whether auto-reversal has already posted.",
        "Save the 12-digit UPI RRN before contacting bank support.",
        "Use AI Copilot to draft a formal dispute if T+1 has passed.",
      ],
      engineLabel: "Verified Knowledge Base (Ready)",
    },
  ]);

  async function ask(qText: string) {
    const clean = qText.trim();
    if (clean.length < 3 || busy) return;
    setBusy(true);
    setQuestion("");
    try {
      const res = await fetch("/api/resolution-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          history: turns.map((t) => ({ question: t.question, answer: t.answer })),
          profileContext: userProfile
            ? {
                primaryBank: userProfile.primaryBank,
                preferredPsp: userProfile.preferredPsp,
              }
            : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTurns((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            question: clean,
            answer: data.answer,
            generalGuidance: data.generalGuidance,
            bankSpecificNote: data.bankSpecificNote,
            checklist: data.checklist || [],
            engineLabel: data.engineLabel,
          },
        ]);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 mb-2">
          FEATURE 4 · AI RESOLUTION ASSISTANT
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          Conversational UPI Resolution Guide
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Ask anything about failed transfers, double debits, or complaint rules — distinguishing General NPCI/RBI Guidelines from Bank-Specific Policies.
        </p>
      </div>

      {/* Suggested Question Chips */}
      <div className="flex flex-wrap gap-2">
        {FAQ_CHIPS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => ask(q)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-500 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      <div className="space-y-4">
        {turns.map((t) => (
          <div key={t.id} className="card-3d p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Q: {t.question}
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 shrink-0">
                {t.engineLabel}
              </span>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {t.answer}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50">
                <div className="font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-1">
                  General NPCI / RBI Guidance
                </div>
                <p className="text-slate-700 dark:text-slate-300">{t.generalGuidance}</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50">
                <div className="font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1">
                  Bank-Specific Policy Note
                </div>
                <p className="text-slate-700 dark:text-slate-300">{t.bankSpecificNote}</p>
              </div>
            </div>

            {t.checklist.length > 0 && (
              <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  {t.checklist.map((c, idx) => (
                    <li key={idx}>• {c}</li>
                  ))}
                </ul>
                <LiquidHeart label="Save guide" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Ask Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="card-3d p-4 flex flex-col sm:flex-row gap-3"
      >
        <input
          className="input-3d flex-1 text-sm"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about UPI disputes, timelines, or evidence…"
        />
        <button type="submit" disabled={busy || question.trim().length < 3} className="btn-3d-primary text-xs shrink-0">
          {busy ? "Thinking…" : "Ask Resolution Assistant"}
        </button>
      </form>

      {/* Interactive NPCI / RBI Turnaround Deadline Calculator */}
      <TatTimelineCalculator />

      {/* Official Bank & NPCI Grievance Directory */}
      <BankDirectoryCard userProfile={userProfile} />
    </div>
  );
}
