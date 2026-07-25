"use client";

import { useEffect, useState } from "react";

import { copyText, reflectionToText } from "@/lib/format";
import type { Reflection } from "@/lib/types";
import { ScoreBar, ScoreDial } from "./ScoreDial";
import { IconCheck, IconCopy, IconRefresh } from "./icons";

interface ReflectionCardProps {
  reflection: Reflection;
  onRestart: () => void;
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="text-[11px] font-semibold tracking-[0.14em] text-ink-400 uppercase">
        {title}
      </h3>
      <ul className="mt-2.5 space-y-2">
        {items.map((item, index) => (
          <li
            key={`${title}-${index}`}
            className="flex gap-2.5 text-[14px] leading-relaxed text-ink-700"
          >
            <span
              aria-hidden="true"
              className="mt-2 size-1.5 shrink-0 rounded-full bg-lagoon-500"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TextBlock({ title, body }: { title: string; body: string }) {
  return (
    <section>
      <h3 className="text-[11px] font-semibold tracking-[0.14em] text-ink-400 uppercase">
        {title}
      </h3>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-700">{body}</p>
    </section>
  );
}

export function ReflectionCard({ reflection, onRestart }: ReflectionCardProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    setCopyFailed(false);
    const succeeded = await copyText(reflectionToText(reflection));
    setCopied(succeeded);
    setCopyFailed(!succeeded);
  }

  return (
    <article className="animate-rise overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-[0_1px_2px_rgba(12,26,44,0.04),0_24px_60px_-36px_rgba(12,26,44,0.4)]">
      <header className="bg-ink-900 px-5 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-lagoon-300 uppercase">
              Critical Thinking Reflection
            </p>
            <h2 className="mt-2 font-display text-xl leading-snug text-balance text-paper-50 sm:text-2xl">
              &ldquo;{reflection.originalClaim}&rdquo;
            </h2>
            <p className="mt-2.5 text-[12px] leading-relaxed text-ink-300">
              Scored on how you reasoned — evidence, assumptions, opposing
              views, and clarity — not on the position you hold.
            </p>
          </div>
          <ScoreDial score={reflection.score} tone="light" size={100} />
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-x-8">
          <ScoreBar
            label="Evidence use"
            value={reflection.breakdown.evidenceUse}
            tone="light"
          />
          <ScoreBar
            label="Assumption awareness"
            value={reflection.breakdown.assumptionAwareness}
            tone="light"
          />
          <ScoreBar
            label="Counterargument consideration"
            value={reflection.breakdown.counterargumentConsideration}
            tone="light"
          />
          <ScoreBar
            label="Clarity of conclusion"
            value={reflection.breakdown.conclusionClarity}
            tone="light"
          />
        </div>
      </header>

      <div className="grid gap-6 px-5 py-6 sm:px-7 sm:py-7 md:grid-cols-2 md:gap-x-10">
        <ListBlock
          title="Key assumptions discovered"
          items={reflection.keyAssumptions}
        />
        <TextBlock
          title="Strongest counterargument"
          body={reflection.strongestCounterargument}
        />
        <ListBlock
          title="Evidence still needed"
          items={reflection.evidenceStillNeeded}
        />
        <section className="md:col-span-2">
          <h3 className="text-[11px] font-semibold tracking-[0.14em] text-lagoon-700 uppercase">
            Improved, nuanced conclusion
          </h3>
          <p className="mt-2.5 rounded-xl border border-lagoon-100 bg-lagoon-50 px-4 py-4 font-display text-[15px] leading-relaxed text-pretty text-ink-800 sm:text-base">
            {reflection.improvedConclusion}
          </p>
        </section>
      </div>

      <footer className="border-t border-ink-100 bg-paper-100 px-5 py-5 sm:px-7">
        <p className="text-[13px] leading-relaxed text-ink-600">
          <span className="font-semibold text-ink-800">Practise next: </span>
          {reflection.coachNote}
        </p>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-[14px] font-medium text-ink-700 transition-colors hover:border-lagoon-500 hover:text-lagoon-700"
          >
            {copied ? (
              <IconCheck className="size-4 text-lagoon-600" />
            ) : (
              <IconCopy className="size-4" />
            )}
            {copied ? "Copied to clipboard" : "Copy reflection"}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-[14px] font-semibold text-paper-50 transition-colors hover:bg-ink-800"
          >
            <IconRefresh className="size-4" />
            Start another session
          </button>
        </div>

        <p aria-live="polite" className="sr-only">
          {copied ? "Reflection copied to clipboard." : ""}
        </p>
        {copyFailed && (
          <p role="alert" className="mt-2.5 text-[12px] text-ember-700">
            Copying was blocked by the browser. Select the text above to copy it
            manually.
          </p>
        )}
      </footer>
    </article>
  );
}
