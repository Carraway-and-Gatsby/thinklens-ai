/**
 * JSON Schemas passed to the model via `output_config.format`.
 *
 * Numeric/length constraints are deliberately absent — structured outputs does
 * not support them — so counts and ranges are stated in the prompt and every
 * value is clamped again in `normalize.ts` before it reaches the UI.
 */

type JsonSchema = Record<string, unknown>;

function object(
  properties: Record<string, JsonSchema>,
  description?: string,
): JsonSchema {
  return {
    type: "object",
    ...(description ? { description } : {}),
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}

function arrayOf(items: JsonSchema, description: string): JsonSchema {
  return { type: "array", description, items };
}

const str = (description: string): JsonSchema => ({
  type: "string",
  description,
});

const scoreBreakdown = object(
  {
    evidenceUse: {
      type: "integer",
      description: "0–100. How well the learner sourced and weighed evidence.",
    },
    assumptionAwareness: {
      type: "integer",
      description: "0–100. How well the learner surfaced hidden assumptions.",
    },
    counterargumentConsideration: {
      type: "integer",
      description: "0–100. How fairly the learner engaged the opposing case.",
    },
    conclusionClarity: {
      type: "integer",
      description: "0–100. How clear and appropriately hedged the conclusion is.",
    },
  },
  "Sub-scores for the reasoning process, not for the position held.",
);

const analysis = object(
  {
    assumptions: arrayOf(
      object({
        label: str("Three to six words naming the assumption."),
        note: str("One sentence, max 22 words, on why it matters."),
      }),
      "2–4 assumptions the claim or the learner appears to rely on.",
    ),
    evidenceToVerify: arrayOf(
      object({
        label: str("The specific fact or relationship that needs checking."),
        sourceType: str(
          "The KIND of credible source to consult (e.g. 'peer-reviewed meta-analysis', 'national statistics agency'). Never name a specific study, author, or URL.",
        ),
      }),
      "2–4 things a learner should verify before trusting the claim.",
    ),
    patterns: arrayOf(
      object({
        label: str("Name of a possible fallacy or cognitive bias."),
        note: str(
          "One cautious sentence starting with wording such as 'May involve' or 'Consider checking'.",
        ),
      }),
      "1–3 reasoning patterns worth examining. Tentative, never accusatory.",
    ),
    missingPerspectives: arrayOf(
      object({
        label: str("Whose viewpoint is absent — a group, role, or discipline."),
        note: str("One sentence on what that viewpoint would add."),
      }),
      "2–3 viewpoints not yet represented in the discussion.",
    ),
    score: {
      type: "integer",
      description:
        "0–100 thinking-quality score for the reasoning process so far. Early in a session this is naturally low; it should rise as the learner adds depth.",
    },
    breakdown: scoreBreakdown,
    scoreNote: str(
      "One sentence, max 25 words, explaining what would raise the score next.",
    ),
  },
  "A student-readable map of the reasoning so far.",
);

const coachPrompt = object(
  {
    framing: str(
      "1–2 sentences, max 32 words, on why this step matters and what to pay attention to. Speak generally about the reasoning move, not about whether the claim is true. Do not ask a question here.",
    ),
    question: str(
      "Exactly ONE open Socratic question, max 35 words. This is the only question in the whole prompt. Never state or imply whether the claim is true.",
    ),
    hint: str(
      "One sentence, max 26 words, on HOW to approach answering — a sentence stem to complete, what a good answer names, or what to be concrete about. Never suggest what to conclude.",
    ),
  },
  "A three-part coaching prompt: context, the single question, and a way in.",
);

/** `output_config.format` accepts `type` + `schema` only — no schema name. */
export const START_SCHEMA: JsonSchema = object({
  prompt: coachPrompt,
  analysis: analysis,
});

export const STEP_SCHEMA: JsonSchema = object({
  feedback: str(
    "Warm coaching response to the learner's answer: 2–3 sentences, max 55 words. Name one specific strength, then one concrete way to go deeper. Never declare their original claim right or wrong.",
  ),
  nextPrompt: coachPrompt,
  analysis: analysis,
});

export const REPORT_SCHEMA: JsonSchema = object({
  reflection: object({
    originalClaim: str("The learner's claim, quoted verbatim."),
    keyAssumptions: arrayOf(
      str("One assumption, stated in under 20 words."),
      "3–4 assumptions uncovered during the session.",
    ),
    strongestCounterargument: str(
      "The most serious objection to the claim, stated fairly in 1–2 sentences.",
    ),
    evidenceStillNeeded: arrayOf(
      str(
        "One open question plus the KIND of credible source that would settle it. Never cite a specific study or URL.",
      ),
      "2–4 outstanding evidence gaps.",
    ),
    improvedConclusion: str(
      "A nuanced 2–4 sentence conclusion that builds on the learner's own reasoning, holds the tensions honestly, and states what remains uncertain.",
    ),
    score: {
      type: "integer",
      description: "0–100 overall thinking-quality score for the session.",
    },
    breakdown: scoreBreakdown,
    coachNote: str(
      "One encouraging sentence, max 25 words, on the single habit to practise next.",
    ),
  }),
});
