import type { Reflection } from "./types";

/**
 * Copies text, falling back to a hidden textarea + `execCommand`.
 *
 * `navigator.clipboard` is undefined on non-secure origins, so the async API
 * alone breaks the copy button whenever the app is demoed over the local
 * network (http://192.168.x.x:3000) rather than localhost.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or blocked — fall through to the legacy path.
  }

  try {
    const staging = document.createElement("textarea");
    staging.value = text;
    staging.setAttribute("readonly", "");
    staging.style.position = "fixed";
    staging.style.top = "-9999px";
    document.body.appendChild(staging);
    staging.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(staging);
    return copied;
  } catch {
    return false;
  }
}

/** Plain-text version of the reflection card, for the "Copy reflection" button. */
export function reflectionToText(reflection: Reflection): string {
  const bullets = (items: string[]) =>
    items.length > 0
      ? items.map((item) => `  • ${item}`).join("\n")
      : "  • (none recorded)";

  return [
    "CRITICAL THINKING REFLECTION",
    "ThinkLens AI",
    "",
    "ORIGINAL CLAIM",
    `  "${reflection.originalClaim}"`,
    "",
    "KEY ASSUMPTIONS DISCOVERED",
    bullets(reflection.keyAssumptions),
    "",
    "STRONGEST COUNTERARGUMENT",
    `  ${reflection.strongestCounterargument}`,
    "",
    "EVIDENCE STILL NEEDED",
    bullets(reflection.evidenceStillNeeded),
    "",
    "IMPROVED, NUANCED CONCLUSION",
    `  ${reflection.improvedConclusion}`,
    "",
    `THINKING QUALITY: ${reflection.score}/100`,
    `  Evidence use ................. ${reflection.breakdown.evidenceUse}/100`,
    `  Assumption awareness ......... ${reflection.breakdown.assumptionAwareness}/100`,
    `  Counterargument consideration  ${reflection.breakdown.counterargumentConsideration}/100`,
    `  Clarity of conclusion ........ ${reflection.breakdown.conclusionClarity}/100`,
    "",
    "  This score assesses the reasoning process, not whether the learner",
    "  reached a particular opinion.",
    "",
    "PRACTISE NEXT",
    `  ${reflection.coachNote}`,
  ].join("\n");
}
