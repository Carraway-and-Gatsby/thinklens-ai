import { STEPS } from "@/lib/steps";
import { IconCheck } from "./icons";

interface StepTrackerProps {
  /** Index of the step currently being answered, or STEPS.length once finished. */
  currentIndex: number;
}

export function StepTracker({ currentIndex }: StepTrackerProps) {
  const completed = Math.min(currentIndex, STEPS.length);
  const percent = (completed / STEPS.length) * 100;

  return (
    <nav aria-label="Session progress" className="w-full">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-400 uppercase">
          {completed >= STEPS.length
            ? "All five steps complete"
            : `Step ${completed + 1} of ${STEPS.length}`}
        </p>
        <p className="text-[11px] font-medium tabular-nums text-ink-400">
          {completed}/{STEPS.length}
        </p>
      </div>

      <div
        className="mt-2 h-1 w-full overflow-hidden rounded-full bg-ink-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={STEPS.length}
        aria-valuenow={completed}
        aria-valuetext={`${completed} of ${STEPS.length} steps complete`}
      >
        <div
          className="h-full rounded-full bg-lagoon-600 transition-[width] duration-500 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ol className="mt-3 flex items-stretch gap-1 sm:gap-2">
        {STEPS.map((step, index) => {
          const isDone = index < currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <li key={step.id} className="min-w-0 flex-1">
              <div
                aria-current={isCurrent ? "step" : undefined}
                className={`flex h-full flex-col items-center gap-1.5 rounded-lg border px-1 py-2 text-center transition-colors sm:px-2.5 ${
                  isCurrent
                    ? "border-lagoon-500 bg-lagoon-50"
                    : isDone
                      ? "border-ink-100 bg-white"
                      : "border-transparent bg-ink-50/60"
                }`}
              >
                <span
                  className={`flex size-5 items-center justify-center rounded-full text-[10px] font-semibold ${
                    isDone
                      ? "bg-lagoon-600 text-white"
                      : isCurrent
                        ? "bg-ink-900 text-paper-50"
                        : "bg-ink-100 text-ink-400"
                  }`}
                >
                  {isDone ? <IconCheck className="size-3" /> : step.number}
                </span>
                {/* One verb per step — Clarify, Check, Challenge, Counter,
                    Conclude — so the number is never the only label. */}
                <span
                  className={`w-full truncate text-[10px] leading-tight font-medium tracking-[-0.01em] sm:text-[12px] sm:tracking-normal ${
                    isCurrent
                      ? "text-lagoon-900"
                      : isDone
                        ? "text-ink-600"
                        : "text-ink-400"
                  }`}
                >
                  {step.short}
                </span>
                <span className="sr-only">
                  {step.title}
                  {isDone ? " (complete)" : isCurrent ? " (current step)" : ""}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
