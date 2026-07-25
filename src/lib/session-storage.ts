import type { Analysis, CoachPrompt, Reflection, Turn } from "./types";

/** Bumped when the persisted shape changes, so stale sessions are ignored. */
const KEY = "thinklens.session.v2";
/** Sessions older than this are dropped rather than silently resumed. */
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface PersistedSession {
  phase: "session" | "report";
  claim: string;
  turns: Turn[];
  prompt: CoachPrompt | null;
  stepIndex: number;
  analysis: Analysis | null;
  reflection: Reflection | null;
  savedAt: number;
}

export function loadSession(): PersistedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSession;
    if (!parsed?.claim || !Array.isArray(parsed.turns)) return null;
    if (Date.now() - (parsed.savedAt ?? 0) > MAX_AGE_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: Omit<PersistedSession, "savedAt">): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ ...session, savedAt: Date.now() }),
    );
  } catch {
    // Storage can be full or blocked (private mode) — persistence is optional.
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Ignore — nothing depends on the clear succeeding.
  }
}
