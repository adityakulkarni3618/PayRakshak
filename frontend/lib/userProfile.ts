import { redactSensitiveTokens } from "./disputeAnalyzer";
import type { Lang } from "@/components/LangProvider";

export type UserProfileData = {
  fullName: string;
  email?: string;
  role?: string;
  upiVpa: string;
  primaryBank: string;
  preferredPsp: string;
  preferredLanguage: Lang;
  phoneLast4: string;
  twoFactorEnabled: boolean;
  stats?: {
    transactions: number;
    disputes: number;
  };
};

const PROFILE_KEY = "payrakshak_user_profile_v2";
const VPA_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

export const DEFAULT_PROFILE: UserProfileData = {
  fullName: "",
  upiVpa: "",
  primaryBank: "",
  preferredPsp: "Google Pay",
  preferredLanguage: "en",
  phoneLast4: "",
  twoFactorEnabled: false,
};

export function isValidUpiVpa(vpa: string): boolean {
  const trimmed = vpa.trim();
  if (!trimmed) return true; // optional
  return VPA_REGEX.test(trimmed);
}

export function loadLocalProfile(): UserProfileData {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROFILE,
      fullName: typeof parsed?.fullName === "string" ? parsed.fullName : "",
      upiVpa: typeof parsed?.upiVpa === "string" ? parsed.upiVpa : "",
      primaryBank: typeof parsed?.primaryBank === "string" ? parsed.primaryBank : "",
      preferredPsp: typeof parsed?.preferredPsp === "string" ? parsed.preferredPsp : "Google Pay",
      preferredLanguage: ["en", "hi", "mr", "bn"].includes(parsed?.preferredLanguage)
        ? parsed.preferredLanguage
        : "en",
      phoneLast4:
        typeof parsed?.phoneLast4 === "string"
          ? parsed.phoneLast4.replace(/\D/g, "").slice(0, 4)
          : "",
      twoFactorEnabled: Boolean(parsed?.twoFactorEnabled),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveLocalProfile(p: UserProfileData): UserProfileData {
  const clean: UserProfileData = {
    ...p,
    fullName: redactSensitiveTokens(p.fullName).slice(0, 120),
    upiVpa: redactSensitiveTokens(p.upiVpa).trim().slice(0, 100),
    primaryBank: redactSensitiveTokens(p.primaryBank).trim().slice(0, 80),
    preferredPsp: redactSensitiveTokens(p.preferredPsp).trim().slice(0, 40),
    phoneLast4: p.phoneLast4.replace(/\D/g, "").slice(0, 4),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore quota errors
    }
  }
  return clean;
}

export function clearLocalProfile() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Ignore
  }
}

export function formatProfileContextLine(p: UserProfileData): string {
  const parts: string[] = [];
  if (p.fullName.trim()) parts.push(`Complainant: ${p.fullName.trim()}`);
  if (p.upiVpa.trim()) parts.push(`Sender VPA: ${p.upiVpa.trim()}`);
  if (p.primaryBank.trim()) parts.push(`Issuing Bank: ${p.primaryBank.trim()}`);
  if (p.preferredPsp.trim()) parts.push(`UPI App: ${p.preferredPsp.trim()}`);
  if (p.phoneLast4.trim().length === 4) parts.push(`Mobile: ••••••${p.phoneLast4.trim()}`);
  return parts.join(" | ");
}
