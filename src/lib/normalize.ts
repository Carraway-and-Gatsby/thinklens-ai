import type {
  Analysis,
  Assumption,
  CoachPrompt,
  EvidenceItem,
  PatternItem,
  PerspectiveItem,
  Reflection,
  ScoreBreakdown,
} from "./types";

/**
 * Structured outputs guarantees the shape but not the ranges or list lengths,
 * so everything the model returns passes through here before the UI sees it.
 */

export function clampScore(value: unknown, fallback = 50): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function pair(
  value: unknown,
  keyA: string,
  keyB: string,
): { a: string; b: string } | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const a = text(record[keyA]);
  const b = text(record[keyB]);
  if (!a && !b) return null;
  return { a: a || b, b };
}

function normalizeBreakdown(
  value: unknown,
  fallbackScore: number,
): ScoreBreakdown {
  const record = (value ?? {}) as Record<string, unknown>;
  return {
    evidenceUse: clampScore(record.evidenceUse, fallbackScore),
    assumptionAwareness: clampScore(record.assumptionAwareness, fallbackScore),
    counterargumentConsideration: clampScore(
      record.counterargumentConsideration,
      fallbackScore,
    ),
    conclusionClarity: clampScore(record.conclusionClarity, fallbackScore),
  };
}

/**
 * Returns `null` when the model sent an empty prompt, which is how it signals
 * "there is no next step". Framing and hint are optional scaffolding — a prompt
 * with only a question is still usable, so those fall back to empty strings.
 */
export function normalizePrompt(
  value: unknown,
  fallbackQuestion: string,
): CoachPrompt | null {
  const record = (value ?? {}) as Record<string, unknown>;
  const question = text(record.question);
  const framing = text(record.framing);
  const hint = text(record.hint);

  if (!question && !framing && !hint) return null;

  return {
    framing,
    question: question || fallbackQuestion,
    hint,
  };
}

export function normalizeAnalysis(value: unknown): Analysis {
  const record = (value ?? {}) as Record<string, unknown>;
  const score = clampScore(record.score, 40);

  const assumptions: Assumption[] = list(record.assumptions)
    .map((item) => pair(item, "label", "note"))
    .filter((item): item is { a: string; b: string } => item !== null)
    .slice(0, 5)
    .map(({ a, b }) => ({ label: a, note: b }));

  const evidenceToVerify: EvidenceItem[] = list(record.evidenceToVerify)
    .map((item) => pair(item, "label", "sourceType"))
    .filter((item): item is { a: string; b: string } => item !== null)
    .slice(0, 5)
    .map(({ a, b }) => ({ label: a, sourceType: b }));

  const patterns: PatternItem[] = list(record.patterns)
    .map((item) => pair(item, "label", "note"))
    .filter((item): item is { a: string; b: string } => item !== null)
    .slice(0, 4)
    .map(({ a, b }) => ({ label: a, note: b }));

  const missingPerspectives: PerspectiveItem[] = list(record.missingPerspectives)
    .map((item) => pair(item, "label", "note"))
    .filter((item): item is { a: string; b: string } => item !== null)
    .slice(0, 4)
    .map(({ a, b }) => ({ label: a, note: b }));

  return {
    assumptions,
    evidenceToVerify,
    patterns,
    missingPerspectives,
    score,
    breakdown: normalizeBreakdown(record.breakdown, score),
    scoreNote: text(
      record.scoreNote,
      "This score tracks how you reason, not which side you land on.",
    ),
  };
}

export function normalizeReflection(
  value: unknown,
  fallbackClaim: string,
): Reflection {
  const record = (value ?? {}) as Record<string, unknown>;
  const score = clampScore(record.score, 55);

  const strings = (raw: unknown, max: number): string[] =>
    list(raw)
      .map((item) => text(item))
      .filter(Boolean)
      .slice(0, max);

  return {
    originalClaim: text(record.originalClaim, fallbackClaim),
    keyAssumptions: strings(record.keyAssumptions, 5),
    strongestCounterargument: text(
      record.strongestCounterargument,
      "The session did not settle on a single strongest objection — worth revisiting.",
    ),
    evidenceStillNeeded: strings(record.evidenceStillNeeded, 5),
    improvedConclusion: text(
      record.improvedConclusion,
      "Your position still needs a written form that holds both the supporting evidence and the open questions together.",
    ),
    score,
    breakdown: normalizeBreakdown(record.breakdown, score),
    coachNote: text(
      record.coachNote,
      "Keep asking what evidence would change your mind — that habit does most of the work.",
    ),
  };
}
