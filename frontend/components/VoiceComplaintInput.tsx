"use client";

import { useEffect, useRef, useState } from "react";
import { redactSensitiveTokens } from "@/lib/disputeAnalyzer";

type VoiceLang = "en-IN" | "hi-IN" | "mr-IN";

const VOICE_LANGS: { code: VoiceLang; label: string }[] = [
  { code: "en-IN", label: "EN" },
  { code: "hi-IN", label: "HI" },
  { code: "mr-IN", label: "MR" },
];

export default function VoiceComplaintInput({
  disabled,
  onTranscript,
}: {
  disabled?: boolean;
  onTranscript: (spokenText: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-IN");
  const [statusMsg, setStatusMsg] = useState("");
  const recRef = useRef<any>(null);

  useEffect(() => {
    const w = window as any;
    const SpeechRec = w?.SpeechRecognition || w?.webkitSpeechRecognition;
    setSupported(Boolean(SpeechRec));
    return () => {
      try {
        recRef.current?.stop?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  function toggleListening() {
    if (!supported || disabled) return;
    if (listening) {
      recRef.current?.stop?.();
      setListening(false);
      return;
    }

    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;

    setStatusMsg("");
    setListening(true);

    rec.onresult = (event: any) => {
      const raw = event?.results?.[0]?.[0]?.transcript || "";
      const safe = redactSensitiveTokens(raw);
      if (safe) {
        setStatusMsg(`Captured (${voiceLang}): "${safe}"`);
        onTranscript(safe);
      }
      setListening(false);
    };

    rec.onerror = (event: any) => {
      setListening(false);
      setStatusMsg(
        event?.error === "not-allowed"
          ? "Microphone permission denied."
          : "Voice capture stopped — try speaking clearly or type below."
      );
    };

    rec.onend = () => {
      setListening(false);
    };

    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5">
        {VOICE_LANGS.map((l) => (
          <button
            key={l.code}
            type="button"
            disabled={!supported || listening}
            onClick={() => setVoiceLang(l.code)}
            className={`px-1.5 py-1 rounded text-[10px] font-mono font-semibold transition-colors ${
              voiceLang === l.code
                ? "bg-sky-600 text-white"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
            title={`Voice input language: ${l.code}`}
          >
            {l.label}
          </button>
        ))}
        <button
          type="button"
          disabled={!supported || disabled}
          onClick={toggleListening}
          title={
            supported
              ? "Speak your UPI issue in English, Hindi, or Marathi"
              : "Voice input requires Chrome / Edge Web Speech API"
          }
          className={`ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
            !supported
              ? "text-slate-400 cursor-not-allowed"
              : listening
              ? "bg-rose-600 text-white animate-pulse"
              : "text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          }`}
        >
          <span>{listening ? "● Listening…" : "🎙️ Speak"}</span>
        </button>
      </div>
      {statusMsg && (
        <span className="text-[11px] text-slate-500 dark:text-slate-400 max-w-full sm:max-w-[260px] truncate">
          {statusMsg}
        </span>
      )}
    </div>
  );
}
