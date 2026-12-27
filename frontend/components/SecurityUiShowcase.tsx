"use client";

import { useState } from "react";
import AppleOtpVerify from "@/components/AppleOtpVerify";
import { FaceIdPhoneShowcase } from "@/components/FaceIdVault";
import {
  ButtonToProgress,
  HoldToConfirm,
  LiquidHeart,
  MagneticButton,
  OriginAwareMenu,
  SearchExpand,
  SkeletonHandoff,
  TabPillGlide,
  ToggleSquash,
  VelocityTilt,
} from "@/components/motion/MicroInteractions";

export default function SecurityUiShowcase() {
  const [verified, setVerified] = useState(false);
  const [squashOn, setSquashOn] = useState(true);
  const [holdCount, setHoldCount] = useState(0);
  const [glideTab, setGlideTab] = useState<"all" | "flagged" | "review">("all");
  const [skelLoading, setSkelLoading] = useState(false);
  const [searchVal, setSearchVal] = useState("");
  const [menuLast, setMenuLast] = useState("None");

  function triggerSkeletonDemo() {
    setSkelLoading(true);
    setTimeout(() => setSkelLoading(false), 950);
  }

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 px-3 py-0.5 text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
          SECURITY 2FA &amp; GSAP MICRO-INTERACTION CRAFT
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          Apple-Style Folding OTP &amp; 10 Signature UI Micro-Interactions
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Minimal monochrome 2FA verification (PayRakshak account security check — never a bank UPI PIN) plus 10 GSAP spring interactions integrated across the workspace.
        </p>
      </div>

      {/* Apple-Style Folding OTP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6">
          <AppleOtpVerify
            expectedCode="482916"
            onSuccess={() => setVerified(true)}
            title="Authorize Official Dispute Export"
            subtitle="Enter PayRakshak 2-step code (482–916) · Never enter your bank UPI PIN/OTP"
          />
        </div>

        <div className="lg:col-span-6 card-3d p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              How the GSAP Fold Works
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                verified
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-300 dark:border-neutral-700"
              }`}
            >
              {verified ? "2FA Unlocked" : "Awaiting Code"}
            </span>
          </div>
          <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
            <li>• <b>Split Bar (482–916):</b> Real accessible <code>&lt;input autoComplete=&quot;one-time-code&quot;&gt;</code> overlaid on two halves joined at the center dash.</li>
            <li>• <b>Checking Spring:</b> Joined bar coils gently while verifying asynchronously.</li>
            <li>• <b>Valid Code:</b> Left and right halves fold inward at the dash as digits pour into the green checkmark.</li>
            <li>• <b>Wrong Code:</b> Center seam splits open, a red <b>!</b> stands up, and entered digits remain readable for quick editing.</li>
          </ul>
          {verified && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
              ✓ PayRakshak 2-step verification succeeded. Sensitive dossier export unlocked without persisting any entered digits.
            </div>
          )}
        </div>
      </div>

      {/* Apple-Style Face ID Wireframe Scan & Swirling Wave Transition */}
      <FaceIdPhoneShowcase />

      {/* 10 Signature Micro-Interactions Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">01. TOGGLE SQUASH</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Elastic squash-and-stretch spring physics.</p>
          <ToggleSquash checked={squashOn} onChange={setSquashOn} label={squashOn ? "Live AI Enabled" : "Fallback Mode"} />
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">02. HOLD TO CONFIRM</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Prevents accidental destructive actions ({holdCount}x).</p>
          <HoldToConfirm label="Hold to withdraw case" onConfirm={() => setHoldCount((c) => c + 1)} />
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">03. MAGNETIC BUTTON</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Subtle pointer-tracking pull with elastic snap-back.</p>
          <MagneticButton className="btn-3d-primary text-xs">Hover &amp; Move Cursor</MagneticButton>
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">04. TAB PILL GLIDE</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Smooth sliding active indicator across tabs.</p>
          <TabPillGlide
            tabs={[
              { id: "all", label: "All" },
              { id: "flagged", label: "Flagged" },
              { id: "review", label: "Review" },
            ]}
            value={glideTab}
            onChange={setGlideTab}
          />
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">05. SKELETON HANDOFF</div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-600 dark:text-slate-400">Blur-to-sharp crossfade.</span>
            <button type="button" onClick={triggerSkeletonDemo} className="text-xs font-semibold text-sky-600 hover:underline">
              Replay
            </button>
          </div>
          <SkeletonHandoff
            loading={skelLoading}
            skeleton={<div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />}
          >
            <div className="h-10 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 px-3 flex items-center text-xs font-medium text-sky-800 dark:text-sky-200">
              ✓ Rule R001 verification loaded
            </div>
          </SkeletonHandoff>
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">06. BUTTON TO PROGRESS</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Morphs into inline progress → checkmark.</p>
          <ButtonToProgress idleLabel="Generate Dossier" doneLabel="Ready" onRun={() => {}} />
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">07. ORIGIN-AWARE MENU</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Last action: {menuLast}</p>
          <OriginAwareMenu
            align="left"
            label="Export Options"
            items={[
              { label: "Copy Formal Letter", onClick: () => setMenuLast("Copied") },
              { label: "Download .txt", onClick: () => setMenuLast("Downloaded .txt") },
              { label: "Print PDF Dossier", onClick: () => setMenuLast("Opened Print") },
            ]}
          />
        </div>

        <div className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">08. SEARCH EXPAND</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Click icon to expand smoothly; blurs shut if empty.</p>
          <SearchExpand value={searchVal} onChange={setSearchVal} placeholder="Search RRN..." />
        </div>

        <VelocityTilt className="card-3d p-5 space-y-3">
          <div className="text-[11px] font-mono text-slate-400">09. VELOCITY TILT</div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Move your pointer across this card for responsive 3D perspective tilt.
          </p>
          <div className="text-sm font-bold text-sky-600 dark:text-sky-400">NPCI 48h SLA Ready</div>
        </VelocityTilt>

        <div className="card-3d p-5 space-y-3 sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-slate-400">10. LIQUID HEART</div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Springy liquid-fill bookmark reaction used on AI Resolution guidance cards.
            </p>
          </div>
          <LiquidHeart label="Save Resolution Guide" />
        </div>
      </div>
    </div>
  );
}
