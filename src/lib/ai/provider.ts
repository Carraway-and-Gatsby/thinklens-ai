import type {
  CoachMode,
  ReportResult,
  StartResult,
  StepId,
  StepResult,
  Turn,
} from "../types";

/**
 * The one interface the API route talks to. Swapping the live model for the
 * offline coach is a matter of which implementation this factory returns.
 */
export interface CoachProvider {
  mode: CoachMode;
  start(claim: string): Promise<StartResult>;
  step(
    claim: string,
    stepId: StepId,
    answer: string,
    transcript: Turn[],
  ): Promise<StepResult>;
  report(claim: string, transcript: Turn[]): Promise<ReportResult>;
}

export function hasLiveCredentials(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

/**
 * Live model when `ANTHROPIC_API_KEY` is set, deterministic offline coach
 * otherwise. The offline path is a complete implementation, not a stub — the
 * whole five-step flow is demoable with no key configured.
 */
export async function getCoachProvider(): Promise<CoachProvider> {
  if (hasLiveCredentials()) {
    const { anthropicProvider } = await import("./anthropic");
    return anthropicProvider();
  }
  const { mockProvider } = await import("./mock");
  return mockProvider;
}
