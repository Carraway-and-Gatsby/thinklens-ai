import Anthropic from "@anthropic-ai/sdk";

import {
  normalizeAnalysis,
  normalizePrompt,
  normalizeReflection,
} from "../normalize";
import {
  SYSTEM_PROMPT,
  buildReportPrompt,
  buildStartPrompt,
  buildStepPrompt,
} from "../prompts";
import { REPORT_SCHEMA, START_SCHEMA, STEP_SCHEMA } from "../schema";
import { nextStepOf } from "../steps";
import type {
  ReportResult,
  StartResult,
  StepId,
  StepResult,
  Turn,
} from "../types";
import type { CoachProvider } from "./provider";

/** Overridable so the app can be pointed at another Claude model without a code change. */
const MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5";

/**
 * Room for adaptive thinking plus the JSON body. Non-streaming, so this stays
 * well under the SDK's HTTP timeout.
 */
const MAX_TOKENS = 16000;

/** Used only if the model returns a prompt with no question text at all. */
const FALLBACK_QUESTION =
  "What would have to be true for this claim to count as accurate?";

/** Raised by the route into a user-facing error state. */
export class CoachModelError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "CoachModelError";
    this.status = status;
  }
}

let cached: Anthropic | null = null;

function client(): Anthropic {
  if (!cached) {
    cached = new Anthropic({
      // API key is read from the server-only ANTHROPIC_API_KEY env var.
      timeout: 90_000,
      maxRetries: 1,
    });
  }
  return cached;
}

interface AskOptions {
  prompt: string;
  schema: Record<string, unknown>;
  /** Coaching turns run fast; the closing report gets more room to reason. */
  effort: "low" | "medium" | "high";
}

async function ask<T>({ prompt, schema, effort }: AskOptions): Promise<T> {
  let message;
  try {
    message = await client().beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
      output_config: {
        effort,
        format: { type: "json_schema", schema },
      },
      // If safety classifiers decline a request, retry it server-side on
      // Anthropic's recommended fallback model rather than failing the learner.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new CoachModelError(
        "The configured API key was rejected. Check ANTHROPIC_API_KEY.",
        500,
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new CoachModelError(
        "The coach is handling a lot of requests right now. Try again in a moment.",
        429,
      );
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new CoachModelError(
        "Could not reach the model. Check your connection and try again.",
        504,
      );
    }
    if (error instanceof Anthropic.APIError) {
      throw new CoachModelError(
        `The model returned an error (${error.status ?? "unknown"}).`,
      );
    }
    throw error;
  }

  if (message.stop_reason === "refusal") {
    throw new CoachModelError(
      "The coach declined to work on this topic. Try rephrasing it as a claim you want to examine.",
      422,
    );
  }
  if (message.stop_reason === "max_tokens") {
    throw new CoachModelError(
      "The response was cut short. Try a shorter claim or answer.",
    );
  }

  const text = message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();

  if (!text) {
    throw new CoachModelError("The model returned an empty response.");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new CoachModelError("The model returned malformed JSON.");
  }
}

export function anthropicProvider(): CoachProvider {
  return {
    mode: "live",

    async start(claim: string): Promise<StartResult> {
      const raw = await ask<{ prompt?: unknown; analysis?: unknown }>({
        prompt: buildStartPrompt(claim),
        schema: START_SCHEMA,
        effort: "low",
      });
      return {
        prompt: normalizePrompt(raw.prompt, FALLBACK_QUESTION) ?? {
          framing: "",
          question: FALLBACK_QUESTION,
          hint: "",
        },
        analysis: normalizeAnalysis(raw.analysis),
      };
    },

    async step(
      claim: string,
      stepId: StepId,
      answer: string,
      transcript: Turn[],
    ): Promise<StepResult> {
      const raw = await ask<{
        feedback?: string;
        nextPrompt?: unknown;
        analysis?: unknown;
      }>({
        prompt: buildStepPrompt(claim, stepId, answer, transcript),
        schema: STEP_SCHEMA,
        effort: "low",
      });

      const isLastStep = nextStepOf(stepId) === null;

      return {
        feedback:
          raw.feedback?.trim() ||
          "Thanks — that gives us something to work with. Let's keep going.",
        nextPrompt: isLastStep
          ? null
          : normalizePrompt(raw.nextPrompt, FALLBACK_QUESTION),
        analysis: normalizeAnalysis(raw.analysis),
      };
    },

    async report(claim: string, transcript: Turn[]): Promise<ReportResult> {
      const raw = await ask<{ reflection?: unknown }>({
        prompt: buildReportPrompt(claim, transcript),
        schema: REPORT_SCHEMA,
        effort: "medium",
      });
      return { reflection: normalizeReflection(raw.reflection, claim) };
    },
  };
}
