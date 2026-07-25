"use client";

import { useEffect, useRef, useState } from "react";

import {
  AnalysisPanel,
  CollapsibleAnalysisPanel,
} from "@/components/AnalysisPanel";
import { Landing, ThinkingDots } from "@/components/Landing";
import { ReflectionCard } from "@/components/ReflectionCard";
import { ActiveStep, CompletedTurn } from "@/components/StepCard";
import { StepTracker } from "@/components/StepTracker";
import { LensMark } from "@/components/icons";
import { STEPS, stepByIndex } from "@/lib/steps";
import { clearSession, loadSession, saveSession } from "@/lib/session-storage";
import type {
  Analysis,
  CoachMode,
  CoachPrompt,
  ReportResult,
  StartResult,
  StepId,
  StepResult,
  Reflection,
  Turn,
} from "@/lib/types";

type Phase = "landing" | "session" | "report";
type Status = "idle" | "starting" | "thinking" | "reporting";

/** A replayable description of one call to `/api/coach`. */
type CoachAction =
  | { kind: "start"; claim: string }
  | {
      kind: "step";
      claim: string;
      stepId: StepId;
      question: string;
      answer: string;
      turns: Turn[];
    }
  | { kind: "report"; claim: string; turns: Turn[] };

interface SessionState {
  phase: Phase;
  claim: string;
  turns: Turn[];
  /** The prompt awaiting an answer; `null` once all five steps are done. */
  prompt: CoachPrompt | null;
  stepIndex: number;
  analysis: Analysis | null;
  reflection: Reflection | null;
}

const EMPTY: SessionState = {
  phase: "landing",
  claim: "",
  turns: [],
  prompt: null,
  stepIndex: 0,
  analysis: null,
  reflection: null,
};

const GENERIC_ERROR =
  "The coach could not respond just now. Please try again in a moment.";

async function post<T>(body: unknown): Promise<T> {
  const response = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : GENERIC_ERROR;
    throw new Error(message);
  }

  if (!data) throw new Error(GENERIC_ERROR);
  return data as T;
}

export default function Page() {
  const [state, setState] = useState<SessionState>(EMPTY);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<CoachMode | null>(null);
  const [hydrated, setHydrated] = useState(false);

  /** The last request issued, so "Try again" can replay it exactly. */
  const lastRequestRef = useRef<CoachAction | null>(null);

  // localStorage is a browser-only external store: it cannot be read during
  // SSR or lazy state init without a hydration mismatch, so the one-shot read
  // happens here on mount. This is the case the rule below cannot see.
  useEffect(() => {
    const saved = loadSession();
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot read of a browser-only store
      setState({
        phase: saved.phase,
        claim: saved.claim,
        turns: saved.turns,
        prompt: saved.prompt,
        stepIndex: saved.stepIndex,
        analysis: saved.analysis,
        reflection: saved.reflection,
      });
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || state.phase === "landing") return;
    saveSession({
      phase: state.phase,
      claim: state.claim,
      turns: state.turns,
      prompt: state.prompt,
      stepIndex: state.stepIndex,
      analysis: state.analysis,
      reflection: state.reflection,
    });
  }, [hydrated, state]);

  const busy = status !== "idle";

  /**
   * Every network call goes through here, and every call records itself in
   * `lastRequestRef` first — so "Try again" replays the exact failed request
   * rather than guessing at the current state. Declared as a hoisted function
   * so the final step can chain straight into the report.
   */
  async function run(action: CoachAction): Promise<void> {
    lastRequestRef.current = action;
    setError(null);

    try {
      if (action.kind === "start") {
        setStatus("starting");
        const result = await post<StartResult & { mode: CoachMode }>({
          action: "start",
          claim: action.claim,
        });
        setMode(result.mode);
        setState({
          phase: "session",
          claim: action.claim,
          turns: [],
          prompt: result.prompt,
          stepIndex: 0,
          analysis: result.analysis,
          reflection: null,
        });
        setStatus("idle");
        return;
      }

      if (action.kind === "step") {
        setStatus("thinking");
        const pending: Turn = {
          stepId: action.stepId,
          question: action.question,
          answer: action.answer,
        };
        const result = await post<StepResult & { mode: CoachMode }>({
          action: "step",
          claim: action.claim,
          stepId: action.stepId,
          answer: action.answer,
          transcript: [...action.turns, pending],
        });
        setMode(result.mode);

        const answered: Turn[] = [
          ...action.turns,
          { ...pending, feedback: result.feedback },
        ];

        setState((previous) => ({
          ...previous,
          turns: answered,
          prompt: result.nextPrompt,
          stepIndex: result.nextPrompt ? previous.stepIndex + 1 : STEPS.length,
          analysis: result.analysis,
        }));
        setStatus("idle");

        if (!result.nextPrompt) {
          await run({ kind: "report", claim: action.claim, turns: answered });
        }
        return;
      }

      setStatus("reporting");
      const result = await post<ReportResult & { mode: CoachMode }>({
        action: "report",
        claim: action.claim,
        transcript: action.turns,
      });
      setMode(result.mode);
      setState((previous) => ({
        ...previous,
        phase: "report",
        reflection: result.reflection,
      }));
      setStatus("idle");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : GENERIC_ERROR);
      setStatus("idle");
    }
  }

  function startSession(claim: string) {
    void run({ kind: "start", claim });
  }

  function submitAnswer(answer: string) {
    void run({
      kind: "step",
      claim: state.claim,
      stepId: stepByIndex(state.stepIndex).id,
      question: state.prompt?.question ?? "",
      answer,
      turns: state.turns,
    });
  }

  function retry() {
    const last = lastRequestRef.current;
    if (last) void run(last);
  }

  function restart() {
    clearSession();
    lastRequestRef.current = null;
    setError(null);
    setState(EMPTY);
    setStatus("idle");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const showMockBadge =
    process.env.NODE_ENV === "development" && mode === "mock";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-ink-100/80 bg-paper-100/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <LensMark className="size-7 shrink-0 text-ink-900" />
            <div className="min-w-0">
              <p className="text-[15px] leading-tight font-semibold tracking-[-0.01em] whitespace-nowrap text-ink-950">
                ThinkLens<span className="text-lagoon-600"> AI</span>
              </p>
              <p className="hidden text-[11px] leading-tight text-ink-400 sm:block">
                Think better. Not just faster.
              </p>
            </div>
            {showMockBadge && (
              <span className="ml-1 shrink-0 rounded-full border border-ember-300 bg-ember-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide whitespace-nowrap text-ember-700 uppercase">
                Mock
              </span>
            )}
          </div>

          {state.phase !== "landing" && (
            <button
              type="button"
              onClick={restart}
              className="shrink-0 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-[13px] font-medium text-ink-600 transition-colors hover:border-lagoon-500 hover:text-lagoon-700"
            >
              New session
            </button>
          )}
        </div>
      </header>

      <main className="relative flex-1">
        {state.phase === "landing" && (
          <Landing
            onStart={startSession}
            busy={status === "starting"}
            error={error}
          />
        )}

        {state.phase !== "landing" && (
          <div className="relative z-10 mx-auto w-full max-w-6xl px-5 py-8 sm:px-6 sm:py-10">
            <div className="rounded-2xl border border-ink-100 bg-white/70 px-4 py-4 backdrop-blur sm:px-5">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-400 uppercase">
                Examining
              </p>
              <p className="mt-1.5 font-display text-lg leading-snug text-pretty text-ink-900 sm:text-xl">
                &ldquo;{state.claim}&rdquo;
              </p>
              <div className="mt-4">
                <StepTracker currentIndex={state.stepIndex} />
              </div>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
              <div className="space-y-4">
                <CollapsibleAnalysisPanel
                  analysis={state.analysis}
                  refreshing={busy}
                />

                {state.phase === "report" && state.reflection && (
                  <ReflectionCard
                    reflection={state.reflection}
                    onRestart={restart}
                  />
                )}

                {state.phase === "report" && state.turns.length > 0 ? (
                  <details className="group rounded-2xl border border-ink-100 bg-white/60">
                    <summary className="cursor-pointer list-none px-5 py-3.5 text-[13px] font-medium text-ink-600 transition-colors hover:text-lagoon-700">
                      <span className="group-open:hidden">
                        Show the full session transcript
                      </span>
                      <span className="hidden group-open:inline">
                        Hide the session transcript
                      </span>
                    </summary>
                    <div className="space-y-3 px-3 pb-3">
                      {state.turns.map((turn) => (
                        <CompletedTurn key={turn.stepId} turn={turn} />
                      ))}
                    </div>
                  </details>
                ) : (
                  state.turns.map((turn) => (
                    <CompletedTurn key={turn.stepId} turn={turn} />
                  ))
                )}

                {state.phase === "session" && state.prompt && (
                  <ActiveStep
                    // Keyed by question so each step mounts with an empty field.
                    key={state.prompt.question}
                    step={stepByIndex(state.stepIndex)}
                    prompt={state.prompt}
                    busy={busy}
                    submitLabel={
                      state.stepIndex === STEPS.length - 1
                        ? "See my reflection"
                        : "Continue"
                    }
                    onSubmit={submitAnswer}
                    error={error}
                    onRetry={retry}
                  />
                )}

                {state.phase === "session" && !state.prompt && (
                  <ComposingReflection
                    busy={status === "reporting"}
                    error={error}
                    onRetry={retry}
                  />
                )}
              </div>

              <aside className="hidden lg:sticky lg:top-24 lg:block">
                <AnalysisPanel analysis={state.analysis} refreshing={busy} />
              </aside>
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-ink-100/80 px-5 py-6 sm:px-6">
        <p className="mx-auto max-w-6xl text-[12px] leading-relaxed text-ink-400">
          ThinkLens coaches reasoning, not conclusions. It never confirms or
          denies your claim, and it points to the kind of source worth checking
          rather than inventing citations. Always verify factual questions
          against a credible primary source.
        </p>
      </footer>
    </>
  );
}

function ComposingReflection({
  busy,
  error,
  onRetry,
}: {
  busy: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <section
      aria-live="polite"
      aria-busy={busy}
      className="animate-rise rounded-2xl border border-ink-100 bg-white p-6 text-center"
    >
      {busy && (
        <>
          <div className="flex justify-center">
            <ThinkingDots tone="dark" />
          </div>
          <p className="mt-3 font-display text-lg text-ink-900">
            Pulling your session together…
          </p>
          <p className="mt-1.5 text-[13px] text-ink-400">
            Weighing the assumptions you found, the evidence you cited, and the
            counterargument you took on.
          </p>
        </>
      )}

      {!busy && error && (
        <>
          <p className="text-[14px] text-ember-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-xl bg-ink-900 px-4 py-2.5 text-[14px] font-semibold text-paper-50 transition-colors hover:bg-ink-800"
          >
            Build my reflection
          </button>
        </>
      )}
    </section>
  );
}
