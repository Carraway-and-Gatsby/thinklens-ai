export const STEP_IDS = [
  "clarify",
  "evidence",
  "assumptions",
  "counterarguments",
  "conclusion",
] as const;

export type StepId = (typeof STEP_IDS)[number];

export interface StepMeta {
  id: StepId;
  /** 1-based position shown in the tracker. */
  number: number;
  title: string;
  /** Compact label for the mobile tracker. */
  short: string;
  blurb: string;
  placeholder: string;
}

export interface Assumption {
  label: string;
  note: string;
}

export interface EvidenceItem {
  label: string;
  /** The kind of credible source to consult — never a fabricated citation. */
  sourceType: string;
}

export interface PatternItem {
  label: string;
  note: string;
}

export interface PerspectiveItem {
  label: string;
  note: string;
}

export interface ScoreBreakdown {
  evidenceUse: number;
  assumptionAwareness: number;
  counterargumentConsideration: number;
  conclusionClarity: number;
}

export interface Analysis {
  assumptions: Assumption[];
  evidenceToVerify: EvidenceItem[];
  patterns: PatternItem[];
  missingPerspectives: PerspectiveItem[];
  /** 0–100, measuring the reasoning process rather than the position taken. */
  score: number;
  breakdown: ScoreBreakdown;
  scoreNote: string;
}

export interface Reflection {
  originalClaim: string;
  keyAssumptions: string[];
  strongestCounterargument: string;
  evidenceStillNeeded: string[];
  improvedConclusion: string;
  score: number;
  breakdown: ScoreBreakdown;
  coachNote: string;
}

/**
 * One coaching prompt. Split into three parts so a learner who does not know
 * where to start still has a way in: `framing` says why this step matters,
 * `question` is the single Socratic ask, `hint` is how to approach answering.
 */
export interface CoachPrompt {
  framing: string;
  question: string;
  hint: string;
}

export interface Turn {
  stepId: StepId;
  /** Only the question is kept as history — framing and hint are scaffolding. */
  question: string;
  answer: string;
  feedback?: string;
}

export type CoachRequest =
  | { action: "start"; claim: string }
  | {
      action: "step";
      claim: string;
      stepId: StepId;
      answer: string;
      transcript: Turn[];
    }
  | { action: "report"; claim: string; transcript: Turn[] };

export interface StartResult {
  prompt: CoachPrompt;
  analysis: Analysis;
}

export interface StepResult {
  feedback: string;
  /** `null` once the learner has answered the final step. */
  nextPrompt: CoachPrompt | null;
  analysis: Analysis;
}

export interface ReportResult {
  reflection: Reflection;
}

export type CoachMode = "live" | "mock";

export type CoachResponse = (StartResult | StepResult | ReportResult) & {
  mode: CoachMode;
};

export interface CoachErrorResponse {
  error: string;
}
