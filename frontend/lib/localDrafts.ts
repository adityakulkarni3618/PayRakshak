import { redactSensitiveTokens, StructuredComplaintDraft } from "./disputeAnalyzer";

const DRAFT_KEY = "payrakshak_complaint_draft_v2";
const HISTORY_KEY = "payrakshak_copilot_history_v2";

export type SavedCopilotEntry = {
  id: string;
  timestamp: string;
  input: string;
  category: string;
  amount: string;
  status: string;
};

export function loadSavedComplaintDraft(): {
  prompt: string;
  draft: StructuredComplaintDraft;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.draft?.subject) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveComplaintDraft(prompt: string, draft: StructuredComplaintDraft) {
  if (typeof window === "undefined") return;
  try {
    const safeDraft: StructuredComplaintDraft = {
      subject: redactSensitiveTokens(draft.subject),
      transactionDetails: redactSensitiveTokens(draft.transactionDetails),
      problemDescription: redactSensitiveTokens(draft.problemDescription),
      expectedResolution: redactSensitiveTokens(draft.expectedResolution),
      evidenceChecklist: draft.evidenceChecklist.map((x) => redactSensitiveTokens(x)),
    };
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ prompt: redactSensitiveTokens(prompt), draft: safeDraft })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCopilotHistory(): SavedCopilotEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveCopilotEntry(entry: SavedCopilotEntry) {
  if (typeof window === "undefined") return;
  try {
    const safe: SavedCopilotEntry = {
      ...entry,
      input: redactSensitiveTokens(entry.input),
    };
    const existing = loadCopilotHistory().filter((e) => e.input !== safe.input);
    const next = [safe, ...existing].slice(0, 5);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAllLocalDrafts() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}
