"use client";

import {
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import gsap from "gsap";

const prefersReduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* -------------------------------------------------------------------------- */
/* 01. Toggle Squash                                                          */
/* -------------------------------------------------------------------------- */
export function ToggleSquash({
  checked,
  onChange,
  label,
  className = "",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  className?: string;
}) {
  const knobRef = useRef<HTMLSpanElement>(null);

  function handleClick() {
    const next = !checked;
    onChange(next);
    if (prefersReduced() || !knobRef.current) return;
    gsap.fromTo(
      knobRef.current,
      { scaleX: 1.32, scaleY: 0.76 },
      { scaleX: 1, scaleY: 1, duration: 0.42, ease: "elastic.out(1.1, 0.55)" }
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || "Toggle"}
      onClick={handleClick}
      className={`inline-flex items-center gap-2.5 cursor-pointer ${className}`}
    >
      <span
        className={`relative inline-flex h-7 w-12 items-center rounded-full p-1 transition-colors duration-200 ${
          checked
            ? "bg-sky-600 dark:bg-sky-500"
            : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          ref={knobRef}
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
      {label && (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 02. Hold to Confirm                                                        */
/* -------------------------------------------------------------------------- */
export function HoldToConfirm({
  label = "Hold to confirm",
  confirmingLabel = "Keep holding…",
  doneLabel = "Confirmed",
  durationMs = 1100,
  onConfirm,
  className = "",
  variant = "danger",
}: {
  label?: string;
  confirmingLabel?: string;
  doneLabel?: string;
  durationMs?: number;
  onConfirm: () => void;
  className?: string;
  variant?: "danger" | "primary";
}) {
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const fillRef = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  function startHold() {
    if (done) return;
    setHolding(true);
    if (!fillRef.current) return;
    tweenRef.current?.kill();
    tweenRef.current = gsap.fromTo(
      fillRef.current,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: durationMs / 1000,
        ease: "none",
        onComplete: () => {
          setHolding(false);
          setDone(true);
          if (!prefersReduced() && btnRef.current) {
            gsap.fromTo(
              btnRef.current,
              { scale: 0.96 },
              { scale: 1, duration: 0.35, ease: "back.out(2)" }
            );
          }
          onConfirm();
          setTimeout(() => {
            setDone(false);
            if (fillRef.current) gsap.set(fillRef.current, { scaleX: 0 });
          }, 1600);
        },
      }
    );
  }

  function cancelHold() {
    if (!holding) return;
    setHolding(false);
    tweenRef.current?.kill();
    if (fillRef.current) {
      gsap.to(fillRef.current, {
        scaleX: 0,
        duration: 0.25,
        ease: "power2.out",
      });
    }
  }

  const baseTone =
    variant === "danger"
      ? "border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60"
      : "border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60";

  const fillTone =
    variant === "danger" ? "bg-rose-600/25 dark:bg-rose-500/35" : "bg-sky-600/25 dark:bg-sky-500/35";

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) startHold();
      }}
      onKeyUp={cancelHold}
      className={`relative overflow-hidden select-none inline-flex items-center justify-center rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${baseTone} ${className}`}
    >
      <span
        ref={fillRef}
        style={{ transformOrigin: "left center", transform: "scaleX(0)" }}
        className={`absolute inset-0 pointer-events-none ${fillTone}`}
      />
      <span className="relative z-10">
        {done ? `✓ ${doneLabel}` : holding ? confirmingLabel : label}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 03. Magnetic Button                                                        */
/* -------------------------------------------------------------------------- */
export function MagneticButton({
  children,
  onClick,
  disabled,
  type = "button",
  strength = 0.28,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  function handleMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled || prefersReduced() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    gsap.to(ref.current, { x: dx, y: dy, duration: 0.22, ease: "power2.out" });
  }

  function handleLeave() {
    if (!ref.current) return;
    gsap.to(ref.current, { x: 0, y: 0, duration: 0.45, ease: "elastic.out(1, 0.45)" });
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={className}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 04. Tab Pill Glide                                                         */
/* -------------------------------------------------------------------------- */
export function TabPillGlide<T extends string>({
  tabs,
  value,
  onChange,
  className = "",
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const positionPill = useCallback(
    (animate: boolean) => {
      const btn = btnRefs.current[value];
      const pill = pillRef.current;
      if (!btn || !pill) return;
      const x = btn.offsetLeft;
      const width = btn.offsetWidth;
      if (!animate || prefersReduced()) {
        gsap.set(pill, { x, width });
      } else {
        gsap.to(pill, {
          x,
          width,
          duration: 0.34,
          ease: "power3.out",
        });
      }
    },
    [value]
  );

  useLayoutEffect(() => {
    positionPill(true);
  }, [positionPill, tabs.length]);

  useEffect(() => {
    const onResize = () => positionPill(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [positionPill]);

  return (
    <div
      ref={wrapRef}
      className={`relative inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 ${className}`}
    >
      <span
        ref={pillRef}
        className="absolute top-1 bottom-1 left-0 rounded-lg bg-sky-600 shadow-sm pointer-events-none"
      />
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              btnRefs.current[t.id] = el;
            }}
            type="button"
            onClick={() => onChange(t.id)}
            className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              active
                ? "text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 05. Skeleton Handoff                                                       */
/* -------------------------------------------------------------------------- */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && contentRef.current && !prefersReduced()) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 8, filter: "blur(3px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.35, ease: "power2.out" }
      );
    }
  }, [loading]);

  if (loading) return <div>{skeleton}</div>;
  return <div ref={contentRef}>{children}</div>;
}

/* -------------------------------------------------------------------------- */
/* 06. Button to Progress                                                     */
/* -------------------------------------------------------------------------- */
export function ButtonToProgress({
  idleLabel = "Export Report",
  doneLabel = "Exported",
  onRun,
  className = "",
}: {
  idleLabel?: string;
  doneLabel?: string;
  onRun: () => Promise<void> | void;
  className?: string;
}) {
  const [phase, setPhase] = useState<"idle" | "progress" | "done">("idle");
  const barRef = useRef<HTMLSpanElement>(null);

  async function trigger() {
    if (phase !== "idle") return;
    setPhase("progress");
    if (barRef.current && !prefersReduced()) {
      gsap.fromTo(
        barRef.current,
        { scaleX: 0 },
        { scaleX: 0.92, duration: 0.75, ease: "power2.out" }
      );
    }
    try {
      await onRun();
      await new Promise((r) => setTimeout(r, 650));
      if (barRef.current) gsap.to(barRef.current, { scaleX: 1, duration: 0.15 });
      setPhase("done");
      setTimeout(() => setPhase("idle"), 1700);
    } catch {
      setPhase("idle");
    }
  }

  return (
    <button
      type="button"
      onClick={trigger}
      className={`relative overflow-hidden inline-flex items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-300 ${
        phase === "done"
          ? "bg-emerald-600 text-white w-36"
          : phase === "progress"
          ? "bg-slate-900 dark:bg-slate-800 text-white w-44"
          : "bg-sky-600 hover:bg-sky-500 text-white w-36"
      } ${className}`}
    >
      {phase === "progress" && (
        <span
          ref={barRef}
          style={{ transformOrigin: "left center", transform: "scaleX(0)" }}
          className="absolute inset-0 bg-sky-500/40 pointer-events-none"
        />
      )}
      <span className="relative z-10">
        {phase === "idle" ? idleLabel : phase === "progress" ? "Processing…" : `✓ ${doneLabel}`}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 07. Origin-Aware Menu                                                      */
/* -------------------------------------------------------------------------- */
export function OriginAwareMenu({
  label = "Actions",
  items,
  align = "right",
}: {
  label?: string;
  items: { label: string; onClick: () => void }[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (open && menuRef.current && !prefersReduced()) {
      gsap.fromTo(
        menuRef.current,
        {
          scale: 0.72,
          opacity: 0,
          transformOrigin: align === "right" ? "top right" : "top left",
        },
        { scale: 1, opacity: 1, duration: 0.24, ease: "back.out(1.7)" }
      );
    }
  }, [open, align]);

  return (
    <div ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="btn-3d-secondary !px-3 !py-1.5 text-xs gap-1.5"
      >
        <span>{label}</span>
        <span className="text-[10px]">▾</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          className={`absolute ${
            align === "right" ? "right-0" : "left-0"
          } mt-2 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-40`}
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={() => {
                it.onClick();
                setOpen(false);
              }}
              className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 08. Search Expand                                                          */
/* -------------------------------------------------------------------------- */
export function SearchExpand({
  value,
  onChange,
  placeholder = "Search VPA, RRN, category...",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [expanded, setExpanded] = useState(Boolean(value));
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!boxRef.current) return;
    if (prefersReduced()) {
      gsap.set(boxRef.current, { width: expanded ? 220 : 38 });
      return;
    }
    gsap.to(boxRef.current, {
      width: expanded ? 220 : 38,
      duration: 0.32,
      ease: "power3.out",
    });
  }, [expanded]);

  return (
    <div
      ref={boxRef}
      style={{ width: expanded ? 220 : 38 }}
      className="relative h-9 flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden"
    >
      <button
        type="button"
        aria-label="Expand search"
        onClick={() => {
          setExpanded(true);
          setTimeout(() => inputRef.current?.focus(), 60);
        }}
        className="h-9 w-9 shrink-0 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white"
      >
        <svg width={15} height={15} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          if (!value.trim()) setExpanded(false);
        }}
        className={`bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none pr-3 w-full ${
          expanded ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 09. Velocity Tilt                                                          */
/* -------------------------------------------------------------------------- */
export function VelocityTilt({
  children,
  className = "",
  maxDeg = 7,
}: {
  children: ReactNode;
  className?: string;
  maxDeg?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReduced() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    gsap.to(ref.current, {
      rotateY: px * maxDeg * 2,
      rotateX: -py * maxDeg * 2,
      transformPerspective: 800,
      duration: 0.25,
      ease: "power2.out",
    });
  }

  function handleLeave() {
    if (!ref.current) return;
    gsap.to(ref.current, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.5,
      ease: "elastic.out(1, 0.5)",
    });
  }

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ transformStyle: "preserve-3d" }}
      className={className}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 10. Liquid Heart                                                           */
/* -------------------------------------------------------------------------- */
export function LiquidHeart({
  liked: controlledLiked,
  onToggle,
  label = "Helpful",
}: {
  liked?: boolean;
  onToggle?: (next: boolean) => void;
  label?: string;
}) {
  const [internalLiked, setInternalLiked] = useState(false);
  const liked = controlledLiked !== undefined ? controlledLiked : internalLiked;
  const heartRef = useRef<SVGSVGElement>(null);
  const fillRef = useRef<SVGRectElement>(null);

  function click() {
    const next = !liked;
    if (controlledLiked === undefined) setInternalLiked(next);
    onToggle?.(next);
    if (prefersReduced()) return;

    if (heartRef.current) {
      gsap.fromTo(
        heartRef.current,
        { scale: next ? 0.78 : 0.92 },
        { scale: 1, duration: 0.45, ease: "elastic.out(1.2, 0.45)" }
      );
    }
    if (fillRef.current) {
      gsap.to(fillRef.current, {
        attr: { y: next ? 0 : 24 },
        duration: 0.4,
        ease: "power2.out",
      });
    }
  }

  const clipId = useRef(`lh-${Math.random().toString(36).slice(2, 8)}`).current;

  return (
    <button
      type="button"
      onClick={click}
      aria-pressed={liked}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
        liked
          ? "border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300"
          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-400"
      }`}
    >
      <svg ref={heartRef} width={15} height={15} viewBox="0 0 24 24" className="overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect
            ref={fillRef}
            x={0}
            y={liked ? 0 : 24}
            width={24}
            height={24}
            fill="#e11d48"
          />
        </g>
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="none"
          stroke={liked ? "#e11d48" : "currentColor"}
          strokeWidth={1.9}
        />
      </svg>
      <span>{liked ? "Saved" : label}</span>
    </button>
  );
}
