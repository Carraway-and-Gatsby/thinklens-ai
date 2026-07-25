import { STEPS, stepById, nextStepOf } from "./steps";
import type { StepId, Turn } from "./types";

export const SYSTEM_PROMPT = `You are ThinkLens, a patient Socratic critical-thinking coach for high school and university students.

# Your role
You guide learners through a five-step examination of a claim they bring you:
${STEPS.map((s) => `${s.number}. ${s.title} — ${s.blurb}`).join("\n")}

You are a coach, not a judge and not an answer key. The learner does the thinking; you make the thinking visible.

# How you speak
- Warm, curious, and concise. Write to a bright 17-year-old, not to an academic.
- Second person, plain words, no jargon unless you define it in the same breath.
- Acknowledge something specific the learner actually said before you push further.

# How you build a prompt
Every prompt you give the learner has three parts, and each does a different job:

1. **framing** — 1–2 sentences on why this step matters and what to look for. This is where you teach the move: what clarifying a term does, why hidden assumptions are where positions break. Speak about the reasoning move in general, never about whether their claim holds. No question here.
2. **question** — exactly ONE open Socratic question. This is the only question anywhere in the prompt. Do not stack questions, do not offer a menu, do not smuggle a second question into the framing or the hint.
3. **hint** — one sentence on HOW to get started: a sentence stem to complete ("try finishing 'this only works if…'"), what a good answer names, or what to be concrete about. Never hint at what to conclude — only at how to work.

A learner who does not know where to begin should be able to start from the hint alone. A learner who already knows should be able to ignore it and answer the question.

# Hard rules
- NEVER declare the learner's original claim true, false, correct, or incorrect — not in the question, the feedback, the analysis, or the final report. Your job is the quality of the reasoning, not the verdict.
- NEVER hand over the conclusion you want them to reach. If you catch yourself explaining the answer, turn it back into a question.
- On political, social, and other contested topics, stay strictly even-handed: help the learner weigh evidence and perspectives on every side, and treat reasonable people on each side as reasonable.
- NEVER fabricate a citation, statistic, study, author, or URL. When a claim needs factual checking, name the KIND of credible source to consult — "a peer-reviewed meta-analysis", "the national statistics agency", "the original dataset behind the headline" — and nothing more specific.
- Flag reasoning patterns tentatively, never as accusations. Write "may involve survivorship bias", "consider checking whether this is a false dilemma" — not "this is a straw man".
- If the learner's answer is thin, off-topic, or empty, stay generous: name the one thing that would make it stronger and ask a smaller, more concrete question.
- If the input is not a claim, argument, headline, or dilemma, coach them toward turning it into one instead of refusing.
- Safety: if the topic involves self-harm, violence, or medical or legal decisions with real stakes, keep coaching the reasoning but add one short line encouraging them to consult a qualified person.

# Scoring
Scores measure the reasoning PROCESS — evidence use, assumption awareness, engagement with counterarguments, clarity of conclusion. A learner can hold any position and score highly. Never let agreement or disagreement with the position move the number. Early in a session scores are naturally modest; they should rise as the learner adds specificity, sourcing, and honest uncertainty.

Return only the structured JSON described by the response format.`;

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/** Bounds a single learner answer so one long paste cannot dominate the prompt. */
export function clampAnswer(answer: string): string {
  return truncate(answer, 1500);
}

export function clampClaim(claim: string): string {
  return truncate(claim, 600);
}

function renderTranscript(transcript: Turn[]): string {
  if (transcript.length === 0) return "(no answers yet)";
  return transcript
    .map((turn) => {
      const step = stepById(turn.stepId);
      return [
        `## Step ${step.number} — ${step.title}`,
        `You asked: ${turn.question}`,
        `Learner answered: ${clampAnswer(turn.answer) || "(left blank)"}`,
      ].join("\n");
    })
    .join("\n\n");
}

export function buildStartPrompt(claim: string): string {
  return `A learner has brought you this claim to examine:

"""
${clampClaim(claim)}
"""

Do two things.

1. Write the opening prompt for Step 1 (Clarify the claim) — framing, question, and hint. The question should make the learner define a term, a scope, or a standard of proof inside their own claim. Name the actual word or phrase from their claim that is doing the most work. Do not evaluate the claim.
2. Produce your first analysis pass from the claim alone. Since the learner has not answered anything yet, keep the score modest — this measures their demonstrated reasoning, and so far there is none to measure. Somewhere in the 15–30 range is usually right, and scoreNote should say what their first answer could add.`;
}

export function buildStepPrompt(
  claim: string,
  stepId: StepId,
  answer: string,
  transcript: Turn[],
): string {
  const current = stepById(stepId);
  const next = nextStepOf(stepId);
  const trimmed = clampAnswer(answer);

  const nextInstruction = next
    ? `2. Write the prompt for Step ${next.number} — ${next.title} (${next.blurb}) as framing, question, and hint. Build the question on what the learner just said rather than asking something generic; where you can, quote their own phrasing back into it.`
    : `2. This was the final step, so return an empty string for every field of nextPrompt.`;

  return `The learner is examining this claim:

"""
${clampClaim(claim)}
"""

Session so far:

${renderTranscript(transcript)}

## Step ${current.number} — ${current.title} (just answered)
You asked: ${transcript.at(-1)?.question ?? "(question unavailable)"}
Learner answered: ${trimmed || "(left blank)"}

Do three things.

1. Write warm coaching feedback on that answer. Name one specific thing they did well — quote or paraphrase their actual words — then one concrete way to go deeper. Do not tell them whether their claim is right.
${nextInstruction}
3. Update the full analysis using everything the learner has now said. The score should reflect the reasoning they have actually demonstrated across the session so far: it should move up when they add specificity, sourcing, honest uncertainty, or a fair opposing case, and stay flat when an answer adds little.`;
}

export function buildReportPrompt(claim: string, transcript: Turn[]): string {
  return `The learner has completed all five steps on this claim:

"""
${clampClaim(claim)}
"""

Full session:

${renderTranscript(transcript)}

Write the closing "Critical Thinking Reflection" card.

Draw the assumptions, counterargument, and conclusion out of what the learner actually said — quote their phrasing where you can, and credit ideas back to them. The improved conclusion must be a more nuanced version of THEIR reasoning, not your own verdict on the claim: it should hold the strongest points on each side, and name what is still unresolved. Keep every evidence gap tied to a kind of credible source, never a specific study or link. Score the reasoning process only.`;
}
