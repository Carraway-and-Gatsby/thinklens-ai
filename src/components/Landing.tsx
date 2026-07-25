"use client";

import { useId, useRef, useState } from "react";

import { STEPS } from "@/lib/steps";
import {
  IconArrowRight,
  IconCompass,
  IconFoundation,
  IconMagnifier,
  IconQuestion,
  IconScales,
} from "./icons";

const STARTERS = [
  "AI should replace most classroom lectures.",
  "Social media does more harm than good.",
  "University education should be free.",
  "This headline is trustworthy because it has many shares.",
];

const STEP_ICONS = [
  IconQuestion,
  IconMagnifier,
  IconFoundation,
  IconScales,
  IconCompass,
];

interface LandingProps {
  onStart: (claim: string) => void;
  busy: boolean;
  error: string | null;
}

export function Landing({ onStart, busy, error }: LandingProps) {
  const [claim, setClaim] = useState("");
  const [touched, setTouched] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;

  const empty = claim.trim().length === 0;
  const showEmptyWarning = touched && empty;

  function submit() {
    setTouched(true);
    if (empty || busy) {
      textareaRef.current?.focus();
      return;
    }
    onStart(claim.trim());
  }

  function applyStarter(text: string) {
    setClaim(text);
    setTouched(false);
    textareaRef.current?.focus();
  }

  return (
    <div className="relative z-10 mx-auto w-full max-w-3xl px-5 pt-10 pb-20 sm:px-6 sm:pt-16">
      <section className="animate-rise text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-ink-200/70 bg-white/70 px-3.5 py-1.5 text-[12px] font-medium tracking-wide text-ink-500 backdrop-blur">
          <span className="size-1.5 rounded-full bg-lagoon-500" />
          Socratic coaching for critical thinkers
        </p>

        <h1 className="mt-6 font-display text-[2.6rem] leading-[1.08] font-semibold tracking-[-0.02em] text-balance text-ink-950 sm:text-6xl">
          Think better.{" "}
          <span className="relative inline-block">
            <span className="relative z-10 italic">Not just faster.</span>
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-1 z-0 h-3 rounded-full bg-lagoon-100 sm:bottom-1.5 sm:h-4"
            />
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-pretty text-ink-500 sm:text-base">
          Bring a claim, an argument, a headline, or a dilemma. ThinkLens
          won&rsquo;t hand you the answer — it asks the questions a good tutor
          would, five of them, and shows you what your reasoning is resting on.
        </p>
      </section>

      <ol className="animate-rise mt-10 grid grid-cols-1 gap-2 sm:grid-cols-5 sm:gap-2.5">
        {STEPS.map((step, index) => {
          const StepIcon = STEP_ICONS[index];
          return (
            <li
              key={step.id}
              className="flex items-center gap-3 rounded-xl border border-ink-100 bg-white/70 px-3 py-2.5 backdrop-blur transition-colors hover:border-lagoon-300 sm:flex-col sm:items-start sm:gap-2 sm:px-3.5 sm:py-3.5"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-lagoon-50 text-lagoon-700">
                <StepIcon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-semibold tracking-[0.13em] text-ink-300 uppercase">
                  Step {step.number}
                </span>
                <span className="block text-[13px] leading-snug font-medium text-ink-800">
                  {step.title}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <section className="animate-rise mt-8 rounded-2xl border border-ink-100 bg-white p-5 shadow-[0_1px_2px_rgba(12,26,44,0.04),0_16px_40px_-24px_rgba(12,26,44,0.28)] sm:p-7">
        <label
          htmlFor={fieldId}
          className="block text-sm font-semibold text-ink-800"
        >
          What would you like to examine?
        </label>
        <p id={hintId} className="mt-1 text-[13px] text-ink-400">
          Any position works — including one you already believe. You are graded
          on how you reason, never on which side you take.
        </p>

        <textarea
          id={fieldId}
          ref={textareaRef}
          value={claim}
          onChange={(event) => setClaim(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              submit();
            }
          }}
          rows={4}
          maxLength={2000}
          disabled={busy}
          placeholder="Paste a claim, argument, headline, or dilemma…"
          aria-describedby={showEmptyWarning ? errorId : hintId}
          aria-invalid={showEmptyWarning || undefined}
          className={`mt-4 w-full resize-y rounded-xl border bg-paper-50 px-4 py-3.5 text-[15px] leading-relaxed text-ink-900 transition-colors outline-none placeholder:text-ink-300 focus:border-lagoon-500 focus:bg-white disabled:opacity-60 ${
            showEmptyWarning ? "border-ember-300" : "border-ink-200"
          }`}
        />

        {showEmptyWarning && (
          <p id={errorId} role="alert" className="mt-2 text-[13px] text-ember-700">
            Add something to examine first — a sentence is plenty.
          </p>
        )}

        <fieldset className="mt-5" disabled={busy}>
          <legend className="text-[11px] font-semibold tracking-[0.12em] text-ink-400 uppercase">
            Or start from an example
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {STARTERS.map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => applyStarter(starter)}
                className="rounded-full border border-ink-200 bg-paper-100 px-3.5 py-1.5 text-left text-[13px] leading-snug text-ink-600 transition-colors hover:border-lagoon-500 hover:bg-lagoon-50 hover:text-lagoon-900 disabled:opacity-60"
              >
                {starter}
              </button>
            ))}
          </div>
        </fieldset>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-ember-300 bg-ember-50 px-4 py-3 text-[13px] text-ember-700"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-ink-400">
            Takes about five minutes.{" "}
            <span className="hidden sm:inline">
              Press{" "}
              <kbd className="rounded border border-ink-200 bg-paper-200 px-1 py-0.5 font-sans text-[11px] text-ink-500">
                ⌘
              </kbd>{" "}
              +{" "}
              <kbd className="rounded border border-ink-200 bg-paper-200 px-1 py-0.5 font-sans text-[11px] text-ink-500">
                ↵
              </kbd>{" "}
              to begin.
            </span>
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            aria-busy={busy}
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-ink-900 px-5 py-3 text-[15px] font-semibold text-paper-50 shadow-sm transition-colors hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {busy ? (
              <>
                <ThinkingDots />
                Reading your claim
              </>
            ) : (
              <>
                Start thinking
                <IconArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}

export function ThinkingDots({ tone = "light" }: { tone?: "light" | "dark" }) {
  const color = tone === "light" ? "bg-paper-50" : "bg-lagoon-600";
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={`size-1.5 rounded-full ${color} animate-pulse-soft`}
          style={{ animationDelay: `${index * 0.18}s` }}
        />
      ))}
    </span>
  );
}
