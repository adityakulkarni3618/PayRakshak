"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Lang, useLang } from "@/components/LangProvider";
import { ToggleSquash } from "@/components/motion/MicroInteractions";
import AppleOtpVerify from "@/components/AppleOtpVerify";
import {
  clearLocalProfile,
  DEFAULT_PROFILE,
  isValidUpiVpa,
  loadLocalProfile,
  saveLocalProfile,
  UserProfileData,
} from "@/lib/userProfile";

const BANKS = [
  "",
  "State Bank of India (SBI)",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank",
  "Bank of Baroda",
  "Union Bank of India",
  "Canara Bank",
  "IndusInd Bank",
  "Yes Bank",
];

const PSPS = ["Google Pay", "PhonePe", "Paytm", "BHIM UPI", "Amazon Pay", "Cred UPI", "Other"];

export default function ProfileView({
  authenticated = false,
  onProfileChange,
}: {
  authenticated?: boolean;
  onProfileChange?: (p: UserProfileData) => void;
}) {
  const { setLang } = useLang();
  const [profile, setProfile] = useState<UserProfileData>(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(authenticated);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [showOtpVerify, setShowOtpVerify] = useState(false);

  // Password change state (authenticated backend mode)
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    const local = loadLocalProfile();
    if (!authenticated) {
      setProfile(local);
      setLoading(false);
      return;
    }

    api<any>("/api/v1/auth/profile")
      .then((d) => {
        const loaded: UserProfileData = {
          fullName: d.full_name || "",
          email: d.email,
          role: d.role,
          upiVpa: d.upi_vpa || "",
          primaryBank: d.primary_bank || "",
          preferredPsp: d.preferred_psp || "Google Pay",
          preferredLanguage: (d.preferred_language || "en") as Lang,
          phoneLast4: d.masked_phone ? String(d.masked_phone).slice(-4) : "",
          twoFactorEnabled: Boolean(d.two_factor_enabled),
          stats: d.stats,
        };
        setProfile(loaded);
        saveLocalProfile(loaded);
        onProfileChange?.(loaded);
      })
      .catch(() => {
        setProfile(local);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!isValidUpiVpa(profile.upiVpa)) {
      setMsg({ kind: "error", text: "Invalid UPI VPA format (expected e.g. name@okicici)." });
      return;
    }
    if (profile.phoneLast4 && !/^\d{4}$/.test(profile.phoneLast4)) {
      setMsg({ kind: "error", text: "Enter either 4 digits or leave Mobile Last 4 empty." });
      return;
    }

    setSaving(true);
    const savedLocal = saveLocalProfile(profile);
    setLang(savedLocal.preferredLanguage);
    onProfileChange?.(savedLocal);

    if (!authenticated) {
      setMsg({
        kind: "ok",
        text: "Profile saved locally. Your Copilot & Complaint Generator will now personalize automatically.",
      });
      setSaving(false);
      return;
    }

    try {
      const updated = await api<any>("/api/v1/auth/profile", {
        method: "PATCH",
        body: {
          full_name: savedLocal.fullName || undefined,
          upi_vpa: savedLocal.upiVpa || null,
          primary_bank: savedLocal.primaryBank || null,
          preferred_psp: savedLocal.preferredPsp || null,
          preferred_language: savedLocal.preferredLanguage,
          phone_last4: savedLocal.phoneLast4 || null,
          two_factor_enabled: savedLocal.twoFactorEnabled,
        },
      });
      const synced: UserProfileData = {
        ...savedLocal,
        fullName: updated.full_name,
        email: updated.email,
        role: updated.role,
        stats: updated.stats,
      };
      setProfile(synced);
      saveLocalProfile(synced);
      onProfileChange?.(synced);
      setMsg({ kind: "ok", text: "Profile synced to PayRakshak account." });
    } catch (err: any) {
      setMsg({ kind: "error", text: err?.message || "Could not update profile." });
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwBusy(true);
    try {
      await api("/api/v1/auth/change-password", {
        body: { current_password: curPw, new_password: newPw },
      });
      setCurPw("");
      setNewPw("");
      setPwMsg({ kind: "ok", text: "Password updated successfully." });
    } catch (err: any) {
      setPwMsg({ kind: "error", text: err?.message || "Failed to update password." });
    } finally {
      setPwBusy(false);
    }
  }

  const initials = (profile.fullName || profile.email || "U")
    .split(/\s+/)
    .map((s) => s[0]?.toUpperCase())
    .slice(0, 2)
    .join("");

  if (loading) {
    return (
      <div className="card-3d p-6 space-y-3 animate-pulse">
        <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-28 bg-slate-200 dark:bg-slate-800 rounded" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="card-3d p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-sky-600 text-white font-bold text-lg flex items-center justify-center shadow-sm">
            {initials || "PR"}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {profile.fullName || "UPI User Profile"}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
                {profile.role || (authenticated ? "CUSTOMER" : "WORKSPACE PROFILE")}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {profile.email || "Used locally to personalize AI complaints & bank-specific guidance (no PINs stored)."}
            </p>
          </div>
        </div>

        {profile.stats && (
          <div className="flex items-center gap-4 text-xs">
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-center">
              <div className="font-bold text-base text-slate-900 dark:text-white">
                {profile.stats.transactions}
              </div>
              <div className="text-slate-500">Transactions</div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-center">
              <div className="font-bold text-base text-slate-900 dark:text-white">
                {profile.stats.disputes}
              </div>
              <div className="text-slate-500">Disputes</div>
            </div>
          </div>
        )}
      </div>

      {/* Main Profile Form */}
      <form onSubmit={save} className="card-3d p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              UPI &amp; Dispute Preferences
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically pre-fills formal complaints and tailors Resolution Assistant bank guidance.
            </p>
          </div>
          {!authenticated && (
            <button
              type="button"
              onClick={() => {
                clearLocalProfile();
                setProfile(DEFAULT_PROFILE);
                onProfileChange?.(DEFAULT_PROFILE);
                setMsg({ kind: "ok", text: "Cleared local profile settings." });
              }}
              className="text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
            >
              Reset Profile
            </button>
          )}
        </div>

        {msg && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
              msg.kind === "ok"
                ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                : "border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200"
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="prof-name">
              Full Name
            </label>
            <input
              id="prof-name"
              className="input-3d text-sm"
              placeholder="e.g. Aditya Kulkarni"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
            />
          </div>

          <div>
            <label className="label" htmlFor="prof-vpa">
              Primary UPI ID / VPA
            </label>
            <input
              id="prof-vpa"
              className="input-3d text-sm font-mono"
              placeholder="e.g. aditya@okicici"
              value={profile.upiVpa}
              onChange={(e) => setProfile({ ...profile, upiVpa: e.target.value })}
            />
          </div>

          <div>
            <label className="label" htmlFor="prof-bank">
              Primary Issuing Bank
            </label>
            <select
              id="prof-bank"
              className="input-3d text-sm"
              value={profile.primaryBank}
              onChange={(e) => setProfile({ ...profile, primaryBank: e.target.value })}
            >
              <option value="">Select issuing bank (optional)</option>
              {BANKS.filter(Boolean).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="prof-psp">
              Preferred UPI App
            </label>
            <select
              id="prof-psp"
              className="input-3d text-sm"
              value={profile.preferredPsp}
              onChange={(e) => setProfile({ ...profile, preferredPsp: e.target.value })}
            >
              {PSPS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="prof-lang">
              Preferred Language
            </label>
            <select
              id="prof-lang"
              className="input-3d text-sm"
              value={profile.preferredLanguage}
              onChange={(e) =>
                setProfile({ ...profile, preferredLanguage: e.target.value as Lang })
              }
            >
              <option value="en">English (EN)</option>
              <option value="hi">हिन्दी (HI)</option>
              <option value="mr">मराठी (MR)</option>
              <option value="bn">বাংলা (BN)</option>
            </select>
          </div>

          <div>
            <label className="label" htmlFor="prof-phone">
              Mobile Last 4 Digits (Masked)
            </label>
            <input
              id="prof-phone"
              className="input-3d text-sm font-mono"
              maxLength={4}
              inputMode="numeric"
              placeholder="e.g. 4321 (optional)"
              value={profile.phoneLast4}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  phoneLast4: e.target.value.replace(/\D/g, "").slice(0, 4),
                })
              }
            />
          </div>
        </div>

        {/* 2FA Preference + Optional Apple OTP Check */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToggleSquash
              checked={profile.twoFactorEnabled}
              onChange={(next) => {
                setProfile({ ...profile, twoFactorEnabled: next });
                if (next) setShowOtpVerify(true);
              }}
              label="Require 2-Step Account Verification before sensitive dossier export"
            />
            <button
              type="button"
              onClick={() => setShowOtpVerify((v) => !v)}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              {showOtpVerify ? "Hide 2FA Check" : "Test 2FA Verification (482–916)"}
            </button>
          </div>

          {showOtpVerify && (
            <div className="pt-2">
              <AppleOtpVerify
                expectedCode="482916"
                title="Verify 2-Step Enrollment"
                subtitle="Enter PayRakshak code 482–916 to confirm 2FA preference"
                onSuccess={() => {
                  setProfile((p) => ({ ...p, twoFactorEnabled: true }));
                }}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            🛡️ Never enter UPI PINs, bank OTPs, or full bank account numbers.
          </span>
          <button type="submit" disabled={saving} className="btn-3d-primary text-xs">
            {saving ? "Saving…" : "Save Profile"}
          </button>
        </div>
      </form>

      {/* Authenticated Password Change */}
      {authenticated && (
        <form onSubmit={handlePasswordChange} className="card-3d p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Account Security · Change Password
          </h3>
          {pwMsg && (
            <div
              className={`rounded-lg border px-4 py-2 text-xs font-medium ${
                pwMsg.kind === "ok"
                  ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                  : "border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200"
              }`}
            >
              {pwMsg.text}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="cur-pw">
                Current Password
              </label>
              <input
                id="cur-pw"
                type="password"
                required
                className="input-3d text-sm"
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="new-pw">
                New Password (min 10 chars)
              </label>
              <input
                id="new-pw"
                type="password"
                required
                minLength={10}
                className="input-3d text-sm"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={pwBusy} className="btn-3d-secondary text-xs">
              {pwBusy ? "Updating…" : "Update Password"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
