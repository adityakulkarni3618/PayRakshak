"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export type FaceIdPhase = "idle" | "scanning" | "processing" | "unlocked" | "wave" | "home";

export function FaceIdGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8V6a2 2 0 0 1 2-2h2" />
      <path d="M4 16v2a2 2 0 0 0 2 2h2" />
      <path d="M16 4h2a2 2 0 0 1 2 2v2" />
      <path d="M16 20h2a2 2 0 0 0 2-2v-2" />
      <path d="M9 9.5v1" />
      <path d="M15 9.5v1" />
      <path d="M12 9.5v3.5h-1" />
      <path d="M9.5 15.5c.8.8 1.6 1.2 2.5 1.2s1.7-.4 2.5-1.2" />
    </svg>
  );
}

/**
 * Circular PayRakshak swirl emblem (matches the deep-blue unlocked home screen badge).
 */
export function CircularWaveLogo({ size = 84 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="drop-shadow-[0_12px_30px_rgba(56,189,248,0.35)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pr-logo-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
        <linearGradient id="pr-logo-wave" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="55%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
        <clipPath id="pr-logo-clip">
          <circle cx="50" cy="50" r="44" />
        </clipPath>
      </defs>
      <g clipPath="url(#pr-logo-clip)">
        <circle cx="50" cy="50" r="44" fill="url(#pr-logo-top)" />
        <path
          d="M-6 58 C 18 42, 42 74, 68 56 C 84 45, 96 42, 108 48 L 108 108 L -6 108 Z"
          fill="url(#pr-logo-wave)"
        />
        <path
          d="M-6 70 C 24 55, 52 82, 108 60 L 108 108 L -6 108 Z"
          fill="#1d4ed8"
          opacity="0.45"
        />
      </g>
      <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Green wireframe 3D face topology mesh for the Face ID scanning modal.
 */
function GreenWireframeFaceMesh() {
  return (
    <svg viewBox="0 0 160 160" className="w-28 h-28 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="face-scan-beam" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0" />
          <stop offset="50%" stopColor="#4ade80" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </linearGradient>
        <clipPath id="face-oval-clip">
          <ellipse cx="80" cy="80" rx="44" ry="56" />
        </clipPath>
      </defs>

      {/* Outer scanner corner brackets */}
      <g stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" fill="none">
        <path d="M16 40V22a6 6 0 0 1 6-6h18" />
        <path d="M120 16h18a6 6 0 0 1 6 6v18" />
        <path d="M16 120v18a6 6 0 0 0 6 6h18" />
        <path d="M120 144h18a6 6 0 0 0 6-6v-18" />
      </g>

      {/* Wireframe 3D facial mesh */}
      <g clipPath="url(#face-oval-clip)" fill="none" stroke="#4ade80" strokeLinecap="round">
        {/* Cranium & jaw topology contour */}
        <ellipse cx="80" cy="80" rx="42" ry="54" strokeWidth="1.2" opacity="0.95" />
        <ellipse cx="80" cy="80" rx="34" ry="45" strokeWidth="0.85" opacity="0.65" />
        <ellipse cx="80" cy="80" rx="24" ry="33" strokeWidth="0.7" opacity="0.45" />

        {/* Vertical meridians */}
        <line x1="80" y1="24" x2="80" y2="136" strokeWidth="0.9" opacity="0.75" />
        <path d="M62 28 Q56 80 65 132" strokeWidth="0.8" opacity="0.6" />
        <path d="M98 28 Q104 80 95 132" strokeWidth="0.8" opacity="0.6" />
        <path d="M48 40 Q42 80 54 124" strokeWidth="0.75" opacity="0.5" />
        <path d="M112 40 Q118 80 106 124" strokeWidth="0.75" opacity="0.5" />

        {/* Horizontal contour bands */}
        <path d="M42 50 Q80 44 118 50" strokeWidth="0.8" opacity="0.55" />
        <path d="M38 66 Q80 61 122 66" strokeWidth="0.85" opacity="0.65" />
        <path d="M38 82 Q80 86 122 82" strokeWidth="0.8" opacity="0.55" />
        <path d="M42 98 Q80 103 118 98" strokeWidth="0.85" opacity="0.65" />
        <path d="M50 114 Q80 121 110 114" strokeWidth="0.8" opacity="0.6" />

        {/* Brow & eye sockets */}
        <path d="M50 61 Q61 55 72 60" strokeWidth="1.25" opacity="0.9" />
        <path d="M88 60 Q99 55 110 61" strokeWidth="1.25" opacity="0.9" />
        <ellipse cx="62" cy="68" rx="8" ry="4.5" strokeWidth="1.2" opacity="0.95" />
        <ellipse cx="98" cy="68" rx="8" ry="4.5" strokeWidth="1.2" opacity="0.95" />

        {/* Cheekbone & nose bridge triangle lattice */}
        <path d="M72 68 L80 91 L88 68" strokeWidth="1" opacity="0.85" />
        <path d="M74 91 Q80 95 86 91" strokeWidth="1.2" opacity="0.9" />
        <path d="M46 76 L62 68 L74 91 L52 94 Z" strokeWidth="0.7" opacity="0.45" />
        <path d="M114 76 L98 68 L86 91 L108 94 Z" strokeWidth="0.7" opacity="0.45" />

        {/* Mouth mesh */}
        <path d="M64 106 Q80 102 96 106 Q80 116 64 106 Z" strokeWidth="1.15" opacity="0.9" />
        <line x1="64" y1="106" x2="96" y2="106" strokeWidth="0.85" opacity="0.75" />

        {/* Sweeping laser beam */}
        <rect
          className="face-scan-laser"
          x="32"
          y="24"
          width="96"
          height="10"
          fill="url(#face-scan-beam)"
        />
      </g>
    </svg>
  );
}

/**
 * Swirling blue & purple liquid waves overlay for the post-unlock transition.
 */
function SwirlingWavesOverlay({
  waveWrapRef,
  waveLayerARef,
  waveLayerBRef,
}: {
  waveWrapRef: React.RefObject<HTMLDivElement>;
  waveLayerARef: React.RefObject<SVGSVGElement>;
  waveLayerBRef: React.RefObject<SVGSVGElement>;
}) {
  return (
    <div
      ref={waveWrapRef}
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden opacity-0"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-[#071133] via-[#172554] to-[#1e1b4b]" />
      <svg
        ref={waveLayerARef}
        viewBox="0 0 800 500"
        preserveAspectRatio="none"
        className="absolute -left-1/4 -bottom-16 w-[150%] h-[85%]"
      >
        <defs>
          <linearGradient id="swirl-wave-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#4f46e5" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#9333ea" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <path
          d="M0,180 C160,60 320,280 480,150 C620,40 720,170 800,110 L800,500 L0,500 Z"
          fill="url(#swirl-wave-a)"
        />
      </svg>
      <svg
        ref={waveLayerBRef}
        viewBox="0 0 800 500"
        preserveAspectRatio="none"
        className="absolute -right-1/4 -bottom-10 w-[150%] h-[70%]"
      >
        <defs>
          <linearGradient id="swirl-wave-b" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#2563eb" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <path
          d="M0,120 C190,260 350,40 540,190 C670,290 740,120 800,160 L800,500 L0,500 Z"
          fill="url(#swirl-wave-b)"
        />
      </svg>
    </div>
  );
}

/**
 * Reusable Apple-style Face ID modal card:
 * scanning wireframe mesh -> green rotating processing circle -> green checkmark -> swirling wave callback.
 */
export function FaceIdModal({
  open,
  contained = false,
  onCancel,
  onComplete,
  onPhaseChange,
}: {
  open: boolean;
  contained?: boolean;
  onCancel: () => void;
  onComplete?: () => void;
  onPhaseChange?: (phase: FaceIdPhase) => void;
}) {
  const [phase, setPhase] = useState<FaceIdPhase>("idle");

  const cardRef = useRef<HTMLDivElement>(null);
  const meshRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const ringArcRef = useRef<SVGCircleElement>(null);
  const checkRef = useRef<HTMLDivElement>(null);
  const checkPathRef = useRef<SVGPathElement>(null);
  const waveWrapRef = useRef<HTMLDivElement>(null);
  const waveARef = useRef<SVGSVGElement>(null);
  const waveBRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!open) {
      setPhase("idle");
      onPhaseChange?.("idle");
      return;
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      setPhase("scanning");
      onPhaseChange?.("scanning");

      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { scale: 0.86, opacity: 0, y: 12 },
          { scale: 1, opacity: 1, y: 0, duration: reduced ? 0.05 : 0.35, ease: "back.out(1.6)" }
        );
      }

      if (!reduced && meshRef.current) {
        gsap.fromTo(
          meshRef.current.querySelector(".face-scan-laser"),
          { attr: { y: 24 } },
          { attr: { y: 122 }, duration: 1.05, repeat: 2, yoyo: true, ease: "sine.inOut" }
        );
        gsap.to(meshRef.current, {
          scale: 1.04,
          duration: 0.7,
          repeat: 3,
          yoyo: true,
          ease: "sine.inOut",
        });
      }

      const tProcess = setTimeout(() => {
        setPhase("processing");
        onPhaseChange?.("processing");

        if (meshRef.current) {
          gsap.to(meshRef.current, {
            scale: 0.65,
            opacity: 0,
            duration: reduced ? 0.05 : 0.28,
            ease: "power2.in",
          });
        }
        if (ringRef.current) {
          gsap.fromTo(
            ringRef.current,
            { scale: 0.65, opacity: 0 },
            { scale: 1, opacity: 1, duration: reduced ? 0.05 : 0.32, ease: "back.out(1.5)" }
          );
        }
        if (!reduced && ringArcRef.current) {
          gsap.to(ringArcRef.current, {
            rotation: 360,
            transformOrigin: "50% 50%",
            duration: 0.9,
            repeat: -1,
            ease: "none",
          });
        }
      }, reduced ? 250 : 1550);

      const tUnlock = setTimeout(() => {
        setPhase("unlocked");
        onPhaseChange?.("unlocked");

        if (ringRef.current) {
          gsap.to(ringRef.current, {
            scale: 0.8,
            opacity: 0,
            duration: reduced ? 0.05 : 0.2,
          });
        }
        if (checkRef.current) {
          gsap.fromTo(
            checkRef.current,
            { scale: 0.5, opacity: 0 },
            { scale: 1, opacity: 1, duration: reduced ? 0.05 : 0.4, ease: "back.out(1.8)" }
          );
        }
        if (checkPathRef.current) {
          const len = checkPathRef.current.getTotalLength();
          gsap.set(checkPathRef.current, { strokeDasharray: len, strokeDashoffset: len });
          gsap.to(checkPathRef.current, {
            strokeDashoffset: 0,
            duration: reduced ? 0.05 : 0.36,
            delay: 0.08,
            ease: "power2.out",
          });
        }
      }, reduced ? 500 : 2750);

      const tWave = setTimeout(() => {
        setPhase("wave");
        onPhaseChange?.("wave");

        if (cardRef.current) {
          gsap.to(cardRef.current, {
            scale: 0.92,
            opacity: 0,
            duration: reduced ? 0.05 : 0.35,
            ease: "power2.in",
          });
        }
        if (waveWrapRef.current) {
          gsap.fromTo(
            waveWrapRef.current,
            { opacity: 0 },
            { opacity: 1, duration: reduced ? 0.05 : 0.35, ease: "power2.out" }
          );
        }
        if (!reduced && waveARef.current && waveBRef.current) {
          gsap.fromTo(
            waveARef.current,
            { y: 120, x: -30 },
            { y: -20, x: 30, duration: 0.95, ease: "power2.inOut" }
          );
          gsap.fromTo(
            waveBRef.current,
            { y: 150, x: 40 },
            { y: -10, x: -30, duration: 0.95, ease: "power2.inOut" }
          );
        }
      }, reduced ? 700 : 3550);

      const tDone = setTimeout(() => {
        setPhase("home");
        onPhaseChange?.("home");
        onComplete?.();
      }, reduced ? 900 : 4450);

      return () => {
        clearTimeout(tProcess);
        clearTimeout(tUnlock);
        clearTimeout(tWave);
        clearTimeout(tDone);
      };
    });

    return () => {
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const wrapperClass = contained
    ? "absolute inset-0 z-20 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
    : "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4";

  return (
    <div className={wrapperClass} role="dialog" aria-modal="true" aria-label="Face ID verification">
      <SwirlingWavesOverlay waveWrapRef={waveWrapRef} waveLayerARef={waveARef} waveLayerBRef={waveBRef} />

      <div
        ref={cardRef}
        className="relative z-40 w-60 rounded-[28px] bg-[#101216] border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.65)] px-6 py-7 flex flex-col items-center text-center text-white"
      >
        <div className="relative w-28 h-28 flex items-center justify-center mb-4">
          {/* Scanning wireframe mesh */}
          <div
            ref={meshRef}
            className={`absolute inset-0 flex items-center justify-center ${
              phase === "scanning" ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <GreenWireframeFaceMesh />
          </div>

          {/* Processing emerald progress ring */}
          <div
            ref={ringRef}
            className="absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none"
          >
            <svg viewBox="0 0 100 100" className="w-24 h-24">
              <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(34,197,94,0.18)" strokeWidth="4.5" />
              <circle
                ref={ringArcRef}
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#22c55e"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="110 140"
              />
            </svg>
          </div>

          {/* Unlocked checkmark */}
          <div
            ref={checkRef}
            className="absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none"
          >
            <div className="w-20 h-20 rounded-full bg-[#22c55e] flex items-center justify-center shadow-[0_0_32px_rgba(34,197,94,0.45)]">
              <svg viewBox="0 0 24 24" className="w-10 h-10 text-white" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path ref={checkPathRef} d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
          </div>
        </div>

        <div className="text-sm font-semibold tracking-tight text-white/95">
          {phase === "scanning" && "Scanning"}
          {phase === "processing" && "Processing"}
          {(phase === "unlocked" || phase === "wave" || phase === "home") && "Unlocked"}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className={`mt-4 text-xs font-medium text-slate-400 hover:text-white transition-colors ${
            phase === "unlocked" || phase === "wave" || phase === "home"
              ? "opacity-0 pointer-events-none"
              : "opacity-100"
          }`}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * Interactive Apple-style iPhone Simulator showcase for the 2FA & UI Craft section:
 * Blue/purple wavy login sheet -> Continue with Face ID -> Dark Face ID wireframe scan ->
 * Processing circle -> Unlocked checkmark -> Swirling blue/purple waves -> Deep blue PayRakshak home.
 */
export function FaceIdPhoneShowcase() {
  const [modalOpen, setModalOpen] = useState(false);
  const [unlockedHome, setUnlockedHome] = useState(false);
  const [phase, setPhase] = useState<FaceIdPhase>("idle");
  const homeLogoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!unlockedHome || !homeLogoRef.current) return;
    gsap.fromTo(
      homeLogoRef.current,
      { scale: 0.72, opacity: 0, y: 18 },
      { scale: 1, opacity: 1, y: 0, duration: 0.65, ease: "elastic.out(1, 0.7)" }
    );
  }, [unlockedHome]);

  function startFaceId() {
    setUnlockedHome(false);
    setModalOpen(true);
  }

  function handleReset() {
    setModalOpen(false);
    setUnlockedHome(false);
    setPhase("idle");
  }

  const steps: Array<{ id: FaceIdPhase; label: string }> = [
    { id: "scanning", label: "01. Green Wireframe Scan" },
    { id: "processing", label: "02. Processing Ring" },
    { id: "unlocked", label: "03. Unlocked Tick" },
    { id: "wave", label: "04. Blue/Purple Wave Sweep" },
    { id: "home", label: "05. Deep Blue Home Logo" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      {/* Interactive Mobile Frame */}
      <div className="lg:col-span-6 flex justify-center">
        <div className="relative w-full max-w-[330px] h-[590px] rounded-[44px] border-[7px] border-slate-900 dark:border-slate-700 bg-[#081238] shadow-[0_24px_60px_rgba(15,23,42,0.45)] overflow-hidden select-none">
          {/* Dynamic Island & status bar */}
          <div className="relative z-30 flex items-center justify-between px-6 pt-3 pb-2 text-[11px] font-semibold text-white/90">
            <span>12:22</span>
            <div className="h-5 w-24 rounded-full bg-black/95 border border-white/10" />
            <span className="tracking-tight">5G</span>
          </div>

          {!unlockedHome ? (
            <div className="relative flex flex-col h-[calc(100%-36px)]">
              {/* Deep blue & violet wavy login hero */}
              <div className="relative px-6 pt-5 pb-8 text-white">
                <div className="flex items-center gap-2 mb-5">
                  <CircularWaveLogo size={28} />
                  <span className="font-bold text-base tracking-tight">PayRakshak</span>
                </div>
                <h4 className="text-2xl font-bold tracking-tight">Welcome Back</h4>
                <p className="text-xs text-blue-200/80 mt-1">
                  Pick up right where you left off.
                </p>
              </div>

              {/* Rounded white bottom sheet */}
              <div className="relative flex-1 rounded-t-[28px] bg-white px-5 pt-6 pb-5 text-slate-900 shadow-inner flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-2">
                    <span className="text-slate-400">✉</span>
                    <span>customer@payrakshak.in</span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500 flex items-center justify-between">
                    <span>••••••••••••</span>
                    <span className="text-[10px] font-medium text-slate-400">Passkey ready</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-semibold text-blue-600">Forgot password?</span>
                  </div>

                  <button
                    type="button"
                    onClick={startFaceId}
                    className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 shadow-sm transition-colors"
                  >
                    Log In
                  </button>

                  <button
                    type="button"
                    onClick={startFaceId}
                    className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold py-2.5 flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98]"
                  >
                    <FaceIdGlyph className="h-4 w-4 text-blue-600" />
                    <span>Continue with Face ID</span>
                  </button>
                </div>

                <div className="pt-3 text-center space-y-2">
                  <div className="text-[10px] text-slate-400">Biometric UI preview · Never stores facial data</div>
                  <div className="mx-auto h-1 w-24 rounded-full bg-slate-900/20" />
                </div>
              </div>
            </div>
          ) : (
            /* Deep blue home screen with centered circular logo */
            <div className="relative h-[calc(100%-36px)] bg-gradient-to-b from-[#071133] via-[#0c1d52] to-[#111b44] flex flex-col items-center justify-between px-6 py-10 text-white">
              <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300/80">
                Biometric Vault Active
              </div>

              <div ref={homeLogoRef} className="flex flex-col items-center gap-4 text-center">
                <CircularWaveLogo size={96} />
                <div>
                  <div className="text-2xl font-bold tracking-tight">PayRakshak</div>
                  <div className="text-xs text-blue-200/80 mt-1">
                    Advisory Workspace · Verified Session Check
                  </div>
                </div>
              </div>

              <div className="w-full flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-medium text-blue-200/85 hover:text-white transition-colors px-4 py-1.5 rounded-full border border-white/15 hover:border-white/30"
                >
                  Log out
                </button>
                <div className="h-1 w-24 rounded-full bg-white/25" />
              </div>
            </div>
          )}

          {/* Contained Face ID modal & swirling wave transition */}
          <FaceIdModal
            open={modalOpen}
            contained
            onCancel={handleReset}
            onPhaseChange={setPhase}
            onComplete={() => {
              setModalOpen(false);
              setUnlockedHome(true);
            }}
          />
        </div>
      </div>

      {/* Interactive Timeline & Controls */}
      <div className="lg:col-span-6 card-3d p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
              FACE ID BIOMETRIC VAULT · GSAP + SVG MORPH
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Face Mesh Scan &amp; Swirling Wave Transition
            </h3>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              unlockedHome
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30"
            }`}
          >
            {unlockedHome ? "Unlocked" : phase === "idle" ? "Ready" : phase.toUpperCase()}
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Click <b>Continue with Face ID</b> inside the preview to trigger the dark biometric sheet:
          green 3D wireframe mesh scanning morphs into the rotating processing circle, draws the
          emerald checkmark, and sweeps swirling blue/purple waves into the deep-blue PayRakshak vault home.
        </p>

        <div className="space-y-2">
          {steps.map((s) => {
            const active = phase === s.id || (unlockedHome && s.id === "home");
            return (
              <div
                key={s.id}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition-colors ${
                  active
                    ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold"
                    : "bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                <span>{s.label}</span>
                <span className="font-mono text-[10px]">{active ? "ACTIVE" : "•"}</span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={startFaceId}
            className="btn-3d-primary text-xs px-4 py-2 flex items-center gap-2"
          >
            <FaceIdGlyph className="h-4 w-4" />
            <span>{unlockedHome ? "Replay Face ID Flow" : "Continue with Face ID"}</span>
          </button>
          {unlockedHome && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Reset Screen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
