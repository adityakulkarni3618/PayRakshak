"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export type OtpStatus = "idle" | "checking" | "success" | "error";

export interface AppleOtpVerifyProps {
  /** Expected code for built-in verification when onVerify is omitted (demo default: "482916") */
  expectedCode?: string;
  /** Optional async or sync verifier. Return true for valid, false for invalid. */
  onVerify?: (code: string) => Promise<boolean> | boolean;
  /** Callback fired after the fold-into-tick success animation finishes */
  onSuccess?: () => void;
  title?: string;
  subtitle?: string;
  showDemoHint?: boolean;
}

/**
 * Minimal Apple-style 6-digit OTP verification (482–916) powered by React + GSAP.
 * - Real <input> supporting paste & mobile SMS autofill (autoComplete="one-time-code").
 * - Monochrome B&W design; colour appears strictly for verdict (green tick / red "!").
 * - Never persists or logs entered digits.
 */
export default function AppleOtpVerify({
  expectedCode = "482916",
  onVerify,
  onSuccess,
  title = "Enter verification code",
  subtitle = "PayRakshak account 2-step check (never enter a bank UPI PIN or bank OTP)",
  showDemoHint = true,
}: AppleOtpVerifyProps) {
  const [digits, setDigits] = useState("");
  const [status, setStatus] = useState<OtpStatus>("idle");
  const [focused, setFocused] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const leftHalfRef = useRef<HTMLDivElement>(null);
  const rightHalfRef = useRef<HTMLDivElement>(null);
  const dashRef = useRef<HTMLDivElement>(null);
  const tickWrapRef = useRef<HTMLDivElement>(null);
  const tickPathRef = useRef<SVGPathElement>(null);
  const bangRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const reducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  function killAnimations() {
    tlRef.current?.kill();
    tlRef.current = null;
    gsap.killTweensOf([
      barRef.current,
      leftHalfRef.current,
      rightHalfRef.current,
      dashRef.current,
      tickWrapRef.current,
      tickPathRef.current,
      bangRef.current,
    ]);
  }

  function resetVisuals() {
    killAnimations();
    gsap.set([leftHalfRef.current, rightHalfRef.current], {
      x: 0,
      scaleX: 1,
      scaleY: 1,
      rotateY: 0,
      opacity: 1,
      clearProps: "transform",
    });
    gsap.set(barRef.current, { scaleX: 1, scaleY: 1, x: 0 });
    gsap.set(dashRef.current, { scale: 1, opacity: 1 });
    gsap.set(tickWrapRef.current, { scale: 0, opacity: 0 });
    if (tickPathRef.current) {
      const len = tickPathRef.current.getTotalLength?.() || 36;
      gsap.set(tickPathRef.current, {
        strokeDasharray: len,
        strokeDashoffset: len,
      });
    }
    gsap.set(bangRef.current, { scaleY: 0, opacity: 0, y: 8 });
  }

  useEffect(() => {
    resetVisuals();
    return () => killAnimations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runVerification(code: string) {
    setStatus("checking");
    const rm = reducedMotion();

    // ⏳ Wind up the joined bar like a spring while checking
    if (!rm && barRef.current) {
      tlRef.current = gsap
        .timeline({ repeat: -1, yoyo: true })
        .to(barRef.current, {
          scaleX: 0.93,
          scaleY: 1.05,
          duration: 0.24,
          ease: "power2.inOut",
        });
    }

    let ok = false;
    try {
      await new Promise((r) => setTimeout(r, 650));
      ok = onVerify ? await onVerify(code) : code === expectedCode;
    } catch {
      ok = false;
    }

    killAnimations();

    if (ok) {
      setStatus("success");
      if (rm) {
        gsap.set([leftHalfRef.current, rightHalfRef.current, dashRef.current], { opacity: 0 });
        gsap.set(tickWrapRef.current, { scale: 1, opacity: 1 });
        if (tickPathRef.current) gsap.set(tickPathRef.current, { strokeDashoffset: 0 });
        onSuccess?.();
        return;
      }

      // ✅ Right code: halves fold at the dash and digits pour into the tick
      const len = tickPathRef.current?.getTotalLength?.() || 36;
      if (tickPathRef.current) {
        gsap.set(tickPathRef.current, { strokeDasharray: len, strokeDashoffset: len });
      }

      const tl = gsap.timeline({
        onComplete: () => {
          onSuccess?.();
        },
      });
      tlRef.current = tl;

      tl.to(barRef.current, { scaleX: 1, scaleY: 1, duration: 0.14, ease: "power2.out" })
        .to(
          dashRef.current,
          { scale: 0, opacity: 0, duration: 0.15, ease: "power2.in" },
          "<"
        )
        .to(
          leftHalfRef.current,
          {
            x: 34,
            scaleX: 0.15,
            rotateY: 65,
            opacity: 0,
            duration: 0.34,
            ease: "power3.in",
          },
          "<0.04"
        )
        .to(
          rightHalfRef.current,
          {
            x: -34,
            scaleX: 0.15,
            rotateY: -65,
            opacity: 0,
            duration: 0.34,
            ease: "power3.in",
          },
          "<"
        )
        .to(
          tickWrapRef.current,
          { scale: 1, opacity: 1, duration: 0.28, ease: "back.out(2.4)" },
          "-=0.1"
        )
        .to(
          tickPathRef.current,
          { strokeDashoffset: 0, duration: 0.32, ease: "power2.out" },
          "-=0.18"
        );
    } else {
      setStatus("error");
      if (rm) {
        gsap.set(bangRef.current, { scaleY: 1, opacity: 1, y: 0 });
        return;
      }

      // ❗ Wrong code: seam opens, red "!" stands up, digits stay readable
      const tl = gsap.timeline();
      tlRef.current = tl;

      tl.to(barRef.current, { scaleX: 1, scaleY: 1, duration: 0.12, ease: "power2.out" })
        .to(dashRef.current, { scale: 0, opacity: 0, duration: 0.12 }, "<")
        .to(leftHalfRef.current, { x: -16, duration: 0.22, ease: "power3.out" }, "<")
        .to(rightHalfRef.current, { x: 16, duration: 0.22, ease: "power3.out" }, "<")
        .to(
          bangRef.current,
          { scaleY: 1, opacity: 1, y: 0, duration: 0.28, ease: "back.out(2.6)" },
          "-=0.12"
        )
        .to(
          barRef.current,
          {
            keyframes: [
              { x: -6, duration: 0.05 },
              { x: 6, duration: 0.05 },
              { x: -4, duration: 0.05 },
              { x: 3, duration: 0.05 },
              { x: 0, duration: 0.06 },
            ],
            ease: "power1.inOut",
          },
          "-=0.2"
        );
    }
  }

  function handleChange(raw: string) {
    const clean = raw.replace(/\D/g, "").slice(0, 6);
    if (status === "error" || status === "success") {
      setStatus("idle");
      resetVisuals();
    }
    setDigits(clean);
    if (clean.length === 6) {
      runVerification(clean);
    }
  }

  function handleReset(prefill = "") {
    setDigits(prefill);
    setStatus("idle");
    resetVisuals();
    if (prefill.length === 6) {
      setTimeout(() => runVerification(prefill), 40);
    } else {
      inputRef.current?.focus();
    }
  }

  const leftDigits = [0, 1, 2].map((i) => digits[i] ?? "");
  const rightDigits = [3, 4, 5].map((i) => digits[i] ?? "");

  const borderTone =
    status === "success"
      ? "border-emerald-500/60"
      : status === "error"
      ? "border-rose-500/70"
      : focused
      ? "border-neutral-900 dark:border-white"
      : "border-neutral-300 dark:border-neutral-700";

  return (
    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 sm:p-8 text-neutral-900 dark:text-neutral-100 shadow-sm">
      <div className="max-w-sm mx-auto text-center space-y-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
            <span className="h-1.5 w-1.5 rounded-full bg-neutral-900 dark:bg-white" />
            2-Step Security Check
          </div>
          <h3 className="text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
            {title}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>
        </div>

        {/* Interactive OTP Stage */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="relative flex items-center justify-center py-3 cursor-text select-none"
          style={{ perspective: "700px" }}
        >
          {/* Real accessible input supporting paste + SMS one-time-code autofill */}
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            value={digits}
            disabled={status === "checking"}
            aria-label="6-digit verification code"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => handleChange(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
              if (pasted) {
                e.preventDefault();
                handleChange(pasted);
              }
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-text z-20"
          />

          {/* Joined spring bar */}
          <div
            ref={barRef}
            className="relative flex items-center justify-center min-h-[60px]"
          >
            {/* Left Half (482) */}
            <div
              ref={leftHalfRef}
              style={{ transformOrigin: "right center" }}
              className={`flex items-center rounded-l-xl border border-r-0 px-1.5 sm:px-2.5 py-2 bg-neutral-50 dark:bg-neutral-900 transition-colors ${borderTone}`}
            >
              {leftDigits.map((d, idx) => {
                const isActiveSlot = focused && digits.length === idx && status === "idle";
                return (
                  <div
                    key={idx}
                    className={`w-7 sm:w-9 h-10 flex items-center justify-center font-mono text-lg sm:text-xl font-semibold tabular-nums rounded-md transition-colors ${
                      status === "error"
                        ? "text-rose-600 dark:text-rose-400"
                        : isActiveSlot
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-950"
                        : d
                        ? "text-neutral-950 dark:text-white"
                        : "text-neutral-300 dark:text-neutral-700"
                    }`}
                  >
                    {d || "•"}
                  </div>
                );
              })}
            </div>

            {/* Center Seam: Dash -> Folding Pivot / Red "!" */}
            <div className="relative w-7 h-14 flex items-center justify-center z-10">
              <div
                ref={dashRef}
                className="w-3 h-[2px] rounded-full bg-neutral-400 dark:bg-neutral-600"
              />
              <div
                ref={bangRef}
                style={{ transformOrigin: "bottom center" }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <span className="inline-flex h-8 w-5 items-center justify-center rounded-full bg-rose-600 text-white font-mono text-base font-bold shadow-sm">
                  !
                </span>
              </div>
            </div>

            {/* Right Half (916) */}
            <div
              ref={rightHalfRef}
              style={{ transformOrigin: "left center" }}
              className={`flex items-center rounded-r-xl border border-l-0 px-1.5 sm:px-2.5 py-2 bg-neutral-50 dark:bg-neutral-900 transition-colors ${borderTone}`}
            >
              {rightDigits.map((d, idx) => {
                const globalIdx = idx + 3;
                const isActiveSlot = focused && digits.length === globalIdx && status === "idle";
                return (
                  <div
                    key={idx}
                    className={`w-7 sm:w-9 h-10 flex items-center justify-center font-mono text-lg sm:text-xl font-semibold tabular-nums rounded-md transition-colors ${
                      status === "error"
                        ? "text-rose-600 dark:text-rose-400"
                        : isActiveSlot
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-950"
                        : d
                        ? "text-neutral-950 dark:text-white"
                        : "text-neutral-300 dark:text-neutral-700"
                    }`}
                  >
                    {d || "•"}
                  </div>
                );
              })}
            </div>

            {/* Green Checkmark (Revealed at center when halves fold in) */}
            <div
              ref={tickWrapRef}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <div className="h-12 w-12 rounded-full bg-emerald-600 flex items-center justify-center shadow-md">
                <svg
                  width={24}
                  height={24}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path ref={tickPathRef} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Verdict Status Line (Strictly monochrome until verdict) */}
        <div className="min-h-[20px] text-xs font-medium">
          {status === "idle" && (
            <span className="text-neutral-500 dark:text-neutral-400">
              Type, paste, or autofill the 6-digit code
            </span>
          )}
          {status === "checking" && (
            <span className="text-neutral-700 dark:text-neutral-300 font-mono">
              Verifying code…
            </span>
          )}
          {status === "success" && (
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              Verified — access unlocked
            </span>
          )}
          {status === "error" && (
            <span className="text-rose-600 dark:text-rose-400 font-semibold">
              Code didn&apos;t match — edit digits or try again
            </span>
          )}
        </div>

        {/* Quick Demo Controls */}
        {showDemoHint && (
          <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => handleReset(expectedCode)}
              className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-900 font-mono"
            >
              Test Valid ({expectedCode.slice(0, 3)}–{expectedCode.slice(3)})
            </button>
            <button
              type="button"
              onClick={() => handleReset("111222")}
              className="px-2.5 py-1 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-900 font-mono"
            >
              Test Wrong (111–222)
            </button>
            <button
              type="button"
              onClick={() => handleReset("")}
              className="px-2.5 py-1 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            >
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
