"use client";

import { useState, type ReactNode } from "react";

import type { Analysis } from "@/lib/types";
import { ScoreBar, ScoreDial } from "./ScoreDial";
import {
  IconAlert,
  IconFoundation,
  IconMagnifier,
  IconPeople,
} from "./icons";

interface AnalysisPanelProps {
  analysis: Analysis | null;
  /** Dims the panel while a fresh pass is in flight. */
  refreshing: boolean;
}

interface SectionProps {
  title: string;
  icon: ReactNode;
  count: number;
  accent: "lagoon" | "iris" | "ember" | "ink";
  children: ReactNode;
}

const ACCENTS = {
  lagoon: "bg-lagoon-50 text-lagoon-700",
  iris: "bg-iris-50 text-iris-700",
  ember: "bg-ember-50 text-ember-700",
  ink: "bg-ink-50 text-ink-600",
} as const;

function Section({ title, icon, count, accent, children }: SectionProps) {
  if (count === 0) return null;
  return (
    <section className="border-t border-ink-100 px-5 py-4">
      <h3 className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] text-ink-500 uppercase">
        <span
          className={`flex size-6 items-center justify-center rounded-md ${ACCENTS[accent]}`}
        >
          {icon}
        </span>
        {title}
        <span className="ml-auto text-[11px] font-medium tabular-nums text-ink-300">
          {count}
        </span>
      </h3>
      <ul className="mt-3 space-y-2.5">{children}</ul>
    </section>
  );
}

function Item({
  label,
  note,
  tone = "default",
}: {
  label: string;
  note: string;
  tone?: "default" | "caution";
}) {
  return (
    <li className="text-[13px] leading-relaxed">
      <span
        className={`mr-1.5 inline-block rounded-md px-1.5 py-0.5 text-[12px] font-semibold ${
          tone === "caution"
            ? "bg-ember-50 text-ember-700"
            : "bg-ink-50 text-ink-700"
        }`}
      >
        {label}
      </span>
      <span className="text-ink-500">{note}</span>
    </li>
  );
}

export function AnalysisPanel({ analysis, refreshing }: AnalysisPanelProps) {
  if (!analysis) {
    return (
      <div className="rounded-2xl border border-ink-100 bg-white/60 p-5">
        <p className="text-[13px] text-ink-400">
          The analysis appears here once your session begins.
        </p>
      </div>
    );
  }

  return (
    <div
      aria-busy={refreshing}
      className={`overflow-hidden rounded-2xl border border-ink-100 bg-white transition-opacity duration-300 ${
        refreshing ? "opacity-60" : "opacity-100"
      }`}
    >
      <div className="flex items-start gap-4 bg-ink-900 px-5 py-5">
        <ScoreDial score={analysis.score} tone="light" size={92} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[11px] font-semibold tracking-[0.14em] text-lagoon-300 uppercase">
            Thinking quality
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-200">
            {analysis.scoreNote}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
            This measures your reasoning process — not whether your opinion is
            the &ldquo;right&rdquo; one.
          </p>
        </div>
      </div>

      <div className="space-y-3 border-b border-ink-100 bg-ink-950 px-5 pt-1 pb-5">
        <ScoreBar
          label="Evidence use"
          value={analysis.breakdown.evidenceUse}
          tone="light"
        />
        <ScoreBar
          label="Assumption awareness"
          value={analysis.breakdown.assumptionAwareness}
          tone="light"
        />
        <ScoreBar
          label="Counterargument consideration"
          value={analysis.breakdown.counterargumentConsideration}
          tone="light"
        />
        <ScoreBar
          label="Clarity of conclusion"
          value={analysis.breakdown.conclusionClarity}
          tone="light"
        />
      </div>

      <Section
        title="Detected assumptions"
        icon={<IconFoundation className="size-3.5" />}
        count={analysis.assumptions.length}
        accent="iris"
      >
        {analysis.assumptions.map((item) => (
          <Item key={item.label} label={item.label} note={item.note} />
        ))}
      </Section>

      <Section
        title="Evidence to verify"
        icon={<IconMagnifier className="size-3.5" />}
        count={analysis.evidenceToVerify.length}
        accent="lagoon"
      >
        {analysis.evidenceToVerify.map((item) => (
          <li key={item.label} className="text-[13px] leading-relaxed">
            <p className="font-medium text-ink-700">{item.label}</p>
            <p className="mt-0.5 text-ink-500">
              <span className="text-ink-400">Look for: </span>
              {item.sourceType}
            </p>
          </li>
        ))}
      </Section>

      <Section
        title="Patterns worth checking"
        icon={<IconAlert className="size-3.5" />}
        count={analysis.patterns.length}
        accent="ember"
      >
        {analysis.patterns.map((item) => (
          <Item
            key={item.label}
            label={item.label}
            note={item.note}
            tone="caution"
          />
        ))}
      </Section>

      <Section
        title="Missing perspectives"
        icon={<IconPeople className="size-3.5" />}
        count={analysis.missingPerspectives.length}
        accent="ink"
      >
        {analysis.missingPerspectives.map((item) => (
          <Item key={item.label} label={item.label} note={item.note} />
        ))}
      </Section>
    </div>
  );
}

/** Mobile presentation: the same panel behind a disclosure toggle. */
export function CollapsibleAnalysisPanel({
  analysis,
  refreshing,
}: AnalysisPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="analysis-panel-mobile"
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white px-4 py-3.5 text-left transition-colors hover:border-lagoon-300"
      >
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-ink-800">
            AI analysis
          </span>
          <span className="block text-[12px] text-ink-400">
            Assumptions, evidence gaps, biases, and your score
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {analysis && (
            <span className="rounded-lg bg-ink-900 px-2 py-1 text-[13px] font-semibold tabular-nums text-paper-50">
              {analysis.score}
            </span>
          )}
          <svg
            viewBox="0 0 24 24"
            className={`size-4 text-ink-400 transition-transform ${open ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {open && (
        <div id="analysis-panel-mobile" className="mt-3">
          <AnalysisPanel analysis={analysis} refreshing={refreshing} />
        </div>
      )}
    </div>
  );
}
