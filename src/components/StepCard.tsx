"use client";

import { useEffect, useId, useRef, useState } from "react";

import { stepById } from "@/lib/steps";
import type { CoachPrompt, StepMeta, Turn } from "@/lib/types";
import { ThinkingDots } from "./Landing";
import { IconArrowRight, IconSpark, LensMark } from "./icons";

function CoachAvatar() {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-900 text-lagoon-300"
    >
      <LensMark className="size-4.5" />
    </span>
  );
}

/** A step the learner has already answered, kept visible as session history. */
export function CompletedTurn({ turn }: { turn: Turn }) {
  const step = stepById(turn.stepId);

  return (
    <article className="animate-fade rounded-2xl border border-ink-100 bg-white/70 p-4 sm:p-5">
      <p className="text-[10px] font-semibold tracking-[0.14em] text-ink-300 uppercase">
        Step {step.number} · {step.title}
      </p>

      <p className="mt-2 font-display text-[15px] leading-snug text-ink-700 sm:text-base">
        {turn.question}
      </p>

      <p className="mt-3 border-l-2 border-ink-200 pl-3 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-600">
        {turn.answer.trim() || (
          <span className="text-ink-300 italic">Left blank</span>
        )}
      </p>

      {turn.feedback && (
        <div className="mt-3 flex gap-2.5 rounded-xl bg-lagoon-50 px-3.5 py-3">
          <IconSpark className="mt-0.5 size-4 shrink-0 text-lagoon-600" />
          <p className="text-[13px] leading-relaxed text-lagoon-900">
            {turn.feedback}
          </p>
        </div>
      )}
    </article>
  );
}

interface ActiveStepProps {
  step: StepMeta;
  prompt: CoachPrompt;
  busy: boolean;
  /** Copy for the primary button, e.g. "Continue" or "See my reflection". */
  submitLabel: string;
  onSubmit: (answer: string) => void;
  error: string | null;
  onRetry: () => void;
}

export function ActiveStep({
  step,
  prompt,
  busy,
  submitLabel,
  onSubmit,
  error,
  onRetry,
}: ActiveStepProps) {
  const [answer, setAnswer] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();

  // The parent keys this component by question, so each step mounts fresh with
  // an empty field. All this needs to do is hand focus back to the learner.
  useEffect(() => {
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, []);

  const empty = answer.trim().length === 0;

  return (
    <section
      className="animate-rise rounded-2xl border border-ink-100 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,44,0.04),0_18px_44px_-30px_rgba(12,26,44,0.35)] sm:p-6"
      aria-labelledby={`${fieldId}-heading`}
    >
      <div className="flex items-start gap-3">
        <CoachAvatar />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-lagoon-700 uppercase">
            Step {step.number} · {step.title}
          </p>

          {/* Framing teaches the reasoning move before the question lands. */}
          {prompt.framing && (
            <p className="mt-2 text-[13px] leading-relaxed text-pretty text-ink-500">
              {prompt.framing}
            </p>
          )}

          <h2
            id={`${fieldId}-heading`}
            className="mt-2.5 font-display text-lg leading-snug text-pretty text-ink-950 sm:text-[22px]"
          >
            {prompt.question}
          </h2>
        </div>
      </div>

      {/* Scaffolding stays out of the way until the learner asks for it —
          the component is keyed by question, so it re-collapses each step. */}
      {prompt.hint && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setHintOpen((open) => !open)}
            aria-expanded={hintOpen}
            aria-controls={`${fieldId}-hint`}
            className="inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium text-ink-400 transition-colors hover:text-iris-700"
          >
            <IconSpark className="size-3.5" />
            {hintOpen ? "Hide the hint" : "Stuck? Show a way in"}
          </button>

          {hintOpen && (
            <p
              id={`${fieldId}-hint`}
              className="animate-fade mt-2.5 flex gap-2.5 rounded-xl border border-iris-100 bg-iris-50/60 px-3.5 py-3 text-[13px] leading-relaxed text-ink-600"
            >
              <IconSpark className="mt-0.5 size-4 shrink-0 text-iris-600" />
              <span>
                <span className="font-semibold text-iris-700">
                  How to start:{" "}
                </span>
                {prompt.hint}
              </span>
            </p>
          )}
        </div>
      )}

      <div className="mt-4">
        <label htmlFor={fieldId} className="sr-only">
          Your response to step {step.number}: {step.title}
        </label>
        <textarea
          id={fieldId}
          ref={textareaRef}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              if (!busy) onSubmit(answer);
            }
          }}
          rows={5}
          maxLength={4000}
          disabled={busy}
          placeholder={step.placeholder}
          className="w-full resize-y rounded-xl border border-ink-200 bg-paper-50 px-4 py-3.5 text-[15px] leading-relaxed text-ink-900 transition-colors outline-none placeholder:text-ink-300 focus:border-lagoon-500 focus:bg-white disabled:opacity-60"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-2 rounded-xl border border-ember-300 bg-ember-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[13px] text-ember-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="self-start rounded-lg border border-ember-300 bg-white px-3 py-1.5 text-[13px] font-medium text-ember-700 transition-colors hover:bg-ember-50 sm:self-auto"
          >
            Try again
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] text-ink-400">
          {empty
            ? "There is no wrong answer here — a rough draft moves you forward."
            : `${answer.trim().split(/\s+/).length} words`}
        </p>
        <button
          type="button"
          onClick={() => onSubmit(answer)}
          disabled={busy}
          aria-busy={busy}
          className="group inline-flex items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-3 text-[15px] font-semibold text-paper-50 transition-colors hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {busy ? (
            <>
              <ThinkingDots />
              Thinking it through
            </>
          ) : (
            <>
              {submitLabel}
              <IconArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
