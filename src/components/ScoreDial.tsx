interface ScoreDialProps {
  score: number;
  size?: number;
  /** `light` for navy surfaces, `dark` for paper surfaces. */
  tone?: "light" | "dark";
  label?: string;
}

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ScoreDial({
  score,
  size = 104,
  tone = "dark",
  label = "Thinking quality",
}: ScoreDialProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);

  const track = tone === "light" ? "stroke-white/20" : "stroke-ink-100";
  const value = tone === "light" ? "stroke-lagoon-300" : "stroke-lagoon-600";
  const number = tone === "light" ? "text-white" : "text-ink-900";
  const caption = tone === "light" ? "text-ink-200" : "text-ink-400";

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${clamped} out of 100`}
    >
      <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="8"
          className={track}
        />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          className={`${value} transition-[stroke-dashoffset] duration-700 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-display text-3xl leading-none font-semibold tabular-nums ${number}`}
        >
          {clamped}
        </span>
        <span
          className={`mt-0.5 text-[10px] tracking-[0.14em] uppercase ${caption}`}
        >
          / 100
        </span>
      </div>
    </div>
  );
}

interface ScoreBarProps {
  label: string;
  value: number;
  tone?: "light" | "dark";
}

export function ScoreBar({ label, value, tone = "dark" }: ScoreBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  const text = tone === "light" ? "text-ink-100" : "text-ink-600";
  const num = tone === "light" ? "text-white" : "text-ink-900";
  const track = tone === "light" ? "bg-white/15" : "bg-ink-100";
  const fill = tone === "light" ? "bg-lagoon-300" : "bg-lagoon-600";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className={`text-[13px] ${text}`}>{label}</span>
        <span className={`text-[13px] font-semibold tabular-nums ${num}`}>
          {clamped}
        </span>
      </div>
      <div
        className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${track}`}
        role="img"
        aria-label={`${label}: ${clamped} out of 100`}
      >
        <div
          className={`h-full rounded-full ${fill} transition-[width] duration-700 ease-out`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
