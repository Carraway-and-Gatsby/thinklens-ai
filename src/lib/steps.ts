import type { StepId, StepMeta } from "./types";
import { STEP_IDS } from "./types";

/**
 * `short` is the one-word verb shown in the progress tracker. The five read as
 * Clarify → Check → Challenge → Counter → Conclude, which gives learners a
 * memorable name for each move rather than a bare step number.
 */
export const STEPS: StepMeta[] = [
  {
    id: "clarify",
    number: 1,
    title: "Clarify the claim",
    short: "Clarify",
    blurb: "Pin down what is actually being asserted, and in what terms.",
    placeholder: "Say what the claim means in your own words…",
  },
  {
    id: "evidence",
    number: 2,
    title: "Examine evidence",
    short: "Check",
    blurb: "Ask what would count as proof, and how credible the sources are.",
    placeholder: "What evidence supports this, and where did it come from?…",
  },
  {
    id: "assumptions",
    number: 3,
    title: "Challenge assumptions",
    short: "Challenge",
    blurb: "Surface what the claim treats as given rather than proving.",
    placeholder: "What is this claim taking for granted?…",
  },
  {
    id: "counterarguments",
    number: 4,
    title: "Explore counterarguments",
    short: "Counter",
    blurb: "Build the strongest version of the opposing case.",
    placeholder: "How would a thoughtful person argue the other side?…",
  },
  {
    id: "conclusion",
    number: 5,
    title: "Form a better conclusion",
    short: "Conclude",
    blurb: "Restate your position with the nuance you have earned.",
    placeholder: "Where do you land now, and what are you still unsure about?…",
  },
];

export const STEP_COUNT = STEPS.length;

export function stepByIndex(index: number): StepMeta {
  return STEPS[Math.min(Math.max(index, 0), STEPS.length - 1)];
}

export function stepById(id: StepId): StepMeta {
  return STEPS.find((step) => step.id === id) ?? STEPS[0];
}

export function stepIndexOf(id: StepId): number {
  const index = STEP_IDS.indexOf(id);
  return index === -1 ? 0 : index;
}

export function nextStepOf(id: StepId): StepMeta | null {
  const index = stepIndexOf(id);
  return index + 1 < STEPS.length ? STEPS[index + 1] : null;
}
