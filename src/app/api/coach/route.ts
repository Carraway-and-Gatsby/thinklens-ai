import { NextResponse } from "next/server";

import { CoachModelError } from "@/lib/ai/anthropic";
import { getCoachProvider } from "@/lib/ai/provider";
import { STEP_IDS, type StepId, type Turn } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CLAIM_CHARS = 2000;
const MAX_ANSWER_CHARS = 4000;

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function asString(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max).trim() : "";
}

function asStepId(value: unknown): StepId | null {
  return typeof value === "string" && (STEP_IDS as readonly string[]).includes(value)
    ? (value as StepId)
    : null;
}

/** Client-supplied history: trusted only for content, never for shape. */
function asTranscript(value: unknown): Turn[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, STEP_IDS.length)
    .map<Turn | null>((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const record = entry as Record<string, unknown>;
      const stepId = asStepId(record.stepId);
      if (!stepId) return null;
      const feedback = asString(record.feedback, 1000);
      return {
        stepId,
        question: asString(record.question, 1000),
        answer: asString(record.answer, MAX_ANSWER_CHARS),
        ...(feedback ? { feedback } : {}),
      };
    })
    .filter((turn): turn is Turn => turn !== null);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad("Request body must be JSON.");
  }

  if (!body || typeof body !== "object") return bad("Request body must be JSON.");
  const payload = body as Record<string, unknown>;

  const claim = asString(payload.claim, MAX_CLAIM_CHARS);
  if (!claim) return bad("Add a claim, argument, headline, or dilemma to examine.");

  try {
    const provider = await getCoachProvider();

    switch (payload.action) {
      case "start": {
        const result = await provider.start(claim);
        return NextResponse.json({ ...result, mode: provider.mode });
      }

      case "step": {
        const stepId = asStepId(payload.stepId);
        if (!stepId) return bad("Unknown step.");
        const answer = asString(payload.answer, MAX_ANSWER_CHARS);
        const transcript = asTranscript(payload.transcript);
        const result = await provider.step(claim, stepId, answer, transcript);
        return NextResponse.json({ ...result, mode: provider.mode });
      }

      case "report": {
        const transcript = asTranscript(payload.transcript);
        const result = await provider.report(claim, transcript);
        return NextResponse.json({ ...result, mode: provider.mode });
      }

      default:
        return bad("Unknown action.");
    }
  } catch (error) {
    if (error instanceof CoachModelError) {
      console.error("[coach] model error:", error.message);
      return bad(error.message, error.status);
    }
    console.error("[coach] unexpected error:", error);
    return bad("Something went wrong on our side. Please try again.", 500);
  }
}
