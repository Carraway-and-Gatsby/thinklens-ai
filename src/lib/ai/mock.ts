import { stepById, nextStepOf, STEPS } from "../steps";
import type {
  Analysis,
  CoachPrompt,
  Reflection,
  ReportResult,
  StartResult,
  StepId,
  StepResult,
  Turn,
} from "../types";
import type { CoachProvider } from "./provider";

/**
 * Deterministic offline coach.
 *
 * Used whenever no API key is configured. It is not a stub: questions, coaching
 * feedback, the analysis panel, and every score are derived from what the
 * learner actually types, so the full five-step flow is demoable without a key.
 * Same input always produces the same output.
 */

/* ------------------------------------------------------------------ *
 * Text signals
 * ------------------------------------------------------------------ */

const EVIDENCE_WORDS =
  /\b(stud(y|ies)|research|data|survey|statistic|evidence|source|report|meta-?analysis|trial|experiment|peer[- ]review|according to|published|dataset|paper|journal)\b/i;
const HEDGE_WORDS =
  /\b(might|may|could|likely|tends? to|often|sometimes|generally|in some|depends|unclear|uncertain|not sure|probably|seems|appears)\b/i;
const COUNTER_WORDS =
  /\b(however|but|although|though|whereas|on the other hand|critics?|opponents?|some (would )?argue|counter|objection|disagree|admittedly|even if|conversely)\b/i;
/**
 * Steel-manning without a contrast marker. A learner asked to state the
 * opposing case often writes the whole answer *as* that case — "the strongest
 * version is…" — and never needs a "however". Keying only on contrast words
 * told those answers their counterargument was still in their own framing.
 */
const STEELMAN =
  /\b(strongest|best) (version|point|case|argument)\b|\bthe other side\b|\bopposing (view|case|side|argument)\b|\bsomeone who disagrees\b|\bthey would (say|argue|point)\b|\btheir (view|case|argument|position)\b|\bthe case (for|against)\b|\bin their view\b|\bfrom their (perspective|point of view)\b|\bsteel-?man\b/i;
const CAUSAL_WORDS =
  /\b(caus(e|es|ed|al|ation)|because|leads? to|results? in|correlat(e|ed|ion)|drives?|due to)\b/i;
const SPECIFIC = /(\d|%|\bper cent\b|\bpercent\b)/i;
/** Signs the learner named what would make them wrong — the falsifiability move. */
const FALSIFIABLE =
  /\b(wrong if|false if|disprove|refute|falsif\w+|change my mind|convince me otherwise|would have to show|no difference|fails? if|only if|unless)\b/i;

interface Signals {
  words: number;
  evidence: boolean;
  hedge: boolean;
  counter: boolean;
  causal: boolean;
  specific: boolean;
  falsifiable: boolean;
  blank: boolean;
}

function signals(answer: string | undefined): Signals {
  const text = (answer ?? "").trim();
  const words = text ? text.split(/\s+/).length : 0;
  return {
    words,
    evidence: EVIDENCE_WORDS.test(text),
    hedge: HEDGE_WORDS.test(text),
    counter: COUNTER_WORDS.test(text) || STEELMAN.test(text),
    causal: CAUSAL_WORDS.test(text),
    specific: SPECIFIC.test(text),
    falsifiable: FALSIFIABLE.test(text),
    blank: words === 0,
  };
}

/** Stable 32-bit hash so equivalent phrasings vary by topic but never by run. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return Math.abs(h);
}

function pick<T>(options: T[], seed: number): T {
  return options[seed % options.length];
}

function shorten(text: string, maxWords: number): string {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return `${words.slice(0, maxWords).join(" ")}…`;
}

/** A short quote of the learner's own words, so feedback feels earned. */
function echo(answer: string): string {
  const clean = answer.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  return clean ? shorten(clean, 9) : "";
}

const STOP_WORDS = new Set([
  "this","that","these","those","should","would","could","have","has","does","doing",
  "more","most","than","then","with","from","about","because","their","there","they",
  "been","being","much","many","very","just","only","also","into","over","under","when",
  "what","which","while","will","shall","must","need","needs","make","makes","made",
  "good","bad","harm","help","people","thing","things","really","still","every","each",
  "some","such","like","been","upon","onto","its","it's","the","and","for","are","was",
  "were","not","but","all","can","may","might","one","two","get","gets","new","old",
]);

/** The most content-bearing word in the claim — used to make prompts feel specific. */
function keyTerm(claim: string): string {
  const words = claim
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));
  if (words.length === 0) return "the claim";
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
  return longest;
}

/* ------------------------------------------------------------------ *
 * Topic profiles
 * ------------------------------------------------------------------ */

interface TopicProfile {
  id: string;
  /** Noun phrase used inside generated questions. */
  domain: string;
  assumptions: Array<{ label: string; note: string }>;
  evidence: Array<{ label: string; sourceType: string }>;
  patterns: Array<{ label: string; note: string }>;
  perspectives: Array<{ label: string; note: string }>;
}

const TOPICS: Array<{ match: RegExp; profile: TopicProfile }> = [
  {
    match: /\b(ai|artificial intelligence|chatbot)\b.*\b(lecture|classroom|teach|school|学|course)\b|\b(lecture|classroom|teach)\b.*\b(ai|artificial intelligence)\b/i,
    profile: {
      id: "ai-education",
      domain: "how people actually learn",
      assumptions: [
        {
          label: "Lectures are the learning",
          note: "The claim treats the lecture as the core of a course rather than one part of it.",
        },
        {
          label: "AI teaching is interchangeable",
          note: "It assumes an AI explanation does the same work as a human one for the same student.",
        },
        {
          label: "Students are uniform",
          note: "\"Most\" hides wide differences in prior knowledge, motivation, and access.",
        },
      ],
      evidence: [
        {
          label: "Learning outcomes for AI-led versus instructor-led teaching",
          sourceType: "randomised trials or a peer-reviewed meta-analysis in education research",
        },
        {
          label: "Whether completion and engagement rise or fall",
          sourceType: "institutional retention data published by universities",
        },
        {
          label: "How unequal access to devices and connectivity is",
          sourceType: "a national education statistics agency",
        },
      ],
      patterns: [
        {
          label: "False dilemma",
          note: "May involve framing this as lectures-or-AI when most courses blend several formats.",
        },
        {
          label: "Novelty bias",
          note: "Consider checking whether the appeal is the technology itself rather than a measured result.",
        },
      ],
      perspectives: [
        {
          label: "Students with limited connectivity",
          note: "A format that assumes reliable devices can widen the gap it means to close.",
        },
        {
          label: "Instructors who redesign courses",
          note: "They can say what a lecture is doing that a transcript of it does not.",
        },
        {
          label: "Accessibility and disability services",
          note: "They track which formats actually work for students with different needs.",
        },
      ],
    },
  },
  {
    match: /\b(social media|instagram|tiktok|facebook|twitter|x\.com|snapchat|youtube)\b/i,
    profile: {
      id: "social-media",
      domain: "wellbeing and attention",
      assumptions: [
        {
          label: "Harm and good are commensurable",
          note: "The claim assumes benefits and costs can be summed on one scale to give a net answer.",
        },
        {
          label: "The effect is uniform",
          note: "It treats one average effect as standing in for very different users and platforms.",
        },
        {
          label: "Platforms are one thing",
          note: "A messaging app and a recommendation feed are grouped as a single object.",
        },
      ],
      evidence: [
        {
          label: "Whether the link to wellbeing is causal or only correlational",
          sourceType: "longitudinal or pre-registered studies, ideally summarised in a meta-analysis",
        },
        {
          label: "How much effect sizes differ by age group",
          sourceType: "peer-reviewed developmental psychology reviews",
        },
        {
          label: "Benefits reported by isolated or marginalised users",
          sourceType: "population surveys from a public health body",
        },
      ],
      patterns: [
        {
          label: "Correlation read as cause",
          note: "Consider checking whether the studies behind this show causation or co-occurrence.",
        },
        {
          label: "Availability bias",
          note: "May involve weighting vivid news stories more heavily than base rates.",
        },
      ],
      perspectives: [
        {
          label: "Users in countries where it is core infrastructure",
          note: "For organising, commerce, or diaspora contact the trade-off looks different.",
        },
        {
          label: "Adolescents versus adults",
          note: "The strongest findings and the strongest concerns are age-specific.",
        },
        {
          label: "Designers and moderators",
          note: "They know which harms are product decisions rather than inherent features.",
        },
      ],
    },
  },
  {
    match: /\b(universit|college|tuition|higher education|student (loan|debt)|free education)\w*/i,
    profile: {
      id: "free-tuition",
      domain: "who pays and who benefits",
      assumptions: [
        {
          label: "\"Free\" means free at the point of use",
          note: "The cost does not disappear; the claim assumes a shift in who bears it.",
        },
        {
          label: "Capacity keeps up with demand",
          note: "It assumes removing fees does not change enrolment faster than places can grow.",
        },
        {
          label: "University is the relevant path",
          note: "Vocational and apprenticeship routes are absent from the framing.",
        },
      ],
      evidence: [
        {
          label: "What happened to enrolment and equity where tuition was abolished",
          sourceType: "OECD or national statistics agency comparisons across countries",
        },
        {
          label: "Who ends up paying, and how progressive that is",
          sourceType: "government budget documents and independent public-finance analysis",
        },
        {
          label: "Effects on graduate earnings and debt burden",
          sourceType: "longitudinal labour-market studies",
        },
      ],
      patterns: [
        {
          label: "Loaded language",
          note: "Consider checking how much persuasive work the word \"free\" is doing here.",
        },
        {
          label: "Single-cause thinking",
          note: "May involve treating tuition as the only barrier to access.",
        },
      ],
      perspectives: [
        {
          label: "Taxpayers who did not attend university",
          note: "They fund the policy without directly receiving it.",
        },
        {
          label: "Students in systems that already do this",
          note: "Their lived trade-offs are evidence the debate often skips.",
        },
        {
          label: "Vocational and apprenticeship learners",
          note: "A tuition-only policy may pull funding and status away from these routes.",
        },
      ],
    },
  },
  {
    match: /\b(headline|shares?|shared|viral|likes?|retweet|trending|clicks?|engagement)\b/i,
    profile: {
      id: "media-literacy",
      domain: "how information spreads",
      assumptions: [
        {
          label: "Popularity tracks accuracy",
          note: "The claim treats a distribution metric as if it measured reliability.",
        },
        {
          label: "The shares are organic",
          note: "It assumes the count reflects independent human judgement.",
        },
        {
          label: "Sharing implies reading",
          note: "Much sharing happens on the headline alone, without the article behind it.",
        },
      ],
      evidence: [
        {
          label: "Whether widely shared content is more or less accurate on average",
          sourceType: "peer-reviewed misinformation research",
        },
        {
          label: "How this particular share count was generated",
          sourceType: "platform transparency reports or an independent audit",
        },
        {
          label: "What the original source behind the headline actually says",
          sourceType: "the primary document, dataset, or study the headline refers to",
        },
      ],
      patterns: [
        {
          label: "Bandwagon reasoning",
          note: "May involve treating popularity as evidence that something is true.",
        },
        {
          label: "Appeal to social proof",
          note: "Consider checking whether engagement measures reach rather than reliability.",
        },
      ],
      perspectives: [
        {
          label: "Independent fact-checkers",
          note: "They test the claim itself rather than its reach.",
        },
        {
          label: "Readers outside the sharing network",
          note: "A number that looks huge inside one network can be tiny outside it.",
        },
        {
          label: "The publisher's incentives",
          note: "Who benefits when this headline travels, and how are they paid?",
        },
      ],
    },
  },
];

function genericProfile(claim: string): TopicProfile {
  const term = keyTerm(claim);
  return {
    id: "generic",
    domain: `what “${term}” covers`,
    assumptions: [
      {
        label: "Key terms are agreed",
        note: `“${term}” may mean noticeably different things to different readers of this claim.`,
      },
      {
        label: "The relationship is causal",
        note: "The claim reads as cause and effect, but co-occurrence would look the same from outside.",
      },
      {
        label: "The scope holds everywhere",
        note: "It is stated generally, yet the supporting cases may come from one setting.",
      },
    ],
    evidence: [
      {
        label: `Whether ${term} actually produces the outcome described`,
        sourceType: "peer-reviewed studies, ideally a systematic review in the relevant field",
      },
      {
        label: "How large the effect is in practice, not just whether it exists",
        sourceType: "official statistics from a government or intergovernmental agency",
      },
      {
        label: "Whether the pattern holds beyond the examples that come to mind first",
        sourceType: "a systematic review rather than individual anecdotes or news stories",
      },
    ],
    patterns: [
      {
        label: "Confirmation bias",
        note: "Consider checking whether you looked for evidence that could disconfirm this.",
      },
      {
        label: "Hasty generalisation",
        note: "May involve extending a small number of cases into a general rule.",
      },
    ],
    perspectives: [
      {
        label: "People most affected by the outcome",
        note: "Those who live with the consequences often see costs the argument omits.",
      },
      {
        label: "Specialists who study this directly",
        note: "They can say which parts of the question are settled and which are open.",
      },
      {
        label: "A context with different conditions",
        note: "Another country, era, or institution is a fast test of how general the claim is.",
      },
    ],
  };
}

function profileFor(claim: string): TopicProfile {
  const found = TOPICS.find((topic) => topic.match.test(claim));
  return found ? found.profile : genericProfile(claim);
}

/* ------------------------------------------------------------------ *
 * Scoring
 * ------------------------------------------------------------------ */

type Dimension =
  | "evidenceUse"
  | "assumptionAwareness"
  | "counterargumentConsideration"
  | "conclusionClarity";

const DIMENSION_STEP: Record<Dimension, StepId> = {
  evidenceUse: "evidence",
  assumptionAwareness: "assumptions",
  counterargumentConsideration: "counterarguments",
  conclusionClarity: "conclusion",
};

/** Score shown before the learner has reached that dimension's step. */
const NOT_YET: Record<Dimension, number> = {
  evidenceUse: 18,
  assumptionAwareness: 16,
  counterargumentConsideration: 14,
  conclusionClarity: 12,
};

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function depthPoints(words: number): number {
  // Rewards developed answers, with diminishing returns past ~70 words.
  return Math.min(22, Math.round(Math.sqrt(words) * 3.1));
}

function dimensionScore(
  dimension: Dimension,
  transcript: Turn[],
): number {
  const own = transcript.find((t) => t.stepId === DIMENSION_STEP[dimension]);
  if (!own) {
    // Not reached yet. Two things still move it: showing the habit early in
    // another step, and simply answering with substance — otherwise a strong
    // first answer would leave the whole score frozen, which reads as broken.
    const early = transcript.map((t) => signals(t.answer));
    if (early.length === 0) return NOT_YET[dimension];

    const bonus = early.filter((s) => {
      if (dimension === "evidenceUse")
        return s.evidence || s.specific || s.falsifiable;
      if (dimension === "assumptionAwareness") return s.hedge || s.causal;
      if (dimension === "counterargumentConsideration") return s.counter;
      return s.words > 30;
    }).length;

    const deepest = Math.max(...early.map((s) => s.words));
    const momentum = Math.round(Math.min(9, depthPoints(deepest) / 2.5));

    return clamp(NOT_YET[dimension] + bonus * 6 + momentum);
  }

  const s = signals(own.answer);
  if (s.blank) return clamp(NOT_YET[dimension] + 4);

  const all = transcript.map((t) => signals(t.answer));
  const across = (predicate: (sig: Signals) => boolean) =>
    all.filter(predicate).length;

  let score = 34 + depthPoints(s.words);

  switch (dimension) {
    case "evidenceUse":
      if (s.evidence) score += 14;
      if (s.specific) score += 8;
      if (s.causal && s.hedge) score += 6;
      score += Math.min(8, across((x) => x.evidence) * 3);
      // Naming what would disconfirm you is an evidence skill, wherever it appears.
      score += Math.min(6, across((x) => x.falsifiable) * 6);
      break;
    case "assumptionAwareness":
      if (s.hedge) score += 10;
      if (s.causal) score += 8;
      if (s.words > 40) score += 5;
      score += Math.min(8, across((x) => x.hedge) * 3);
      break;
    case "counterargumentConsideration":
      if (s.counter) score += 14;
      if (s.hedge) score += 6;
      if (s.words > 35) score += 6;
      score += Math.min(8, across((x) => x.counter) * 3);
      break;
    case "conclusionClarity":
      if (s.hedge) score += 10;
      if (s.counter) score += 8;
      if (s.evidence) score += 5;
      if (s.falsifiable) score += 6;
      if (s.words > 30) score += 5;
      break;
  }

  return clamp(score);
}

function buildBreakdown(transcript: Turn[]) {
  return {
    evidenceUse: dimensionScore("evidenceUse", transcript),
    assumptionAwareness: dimensionScore("assumptionAwareness", transcript),
    counterargumentConsideration: dimensionScore(
      "counterargumentConsideration",
      transcript,
    ),
    conclusionClarity: dimensionScore("conclusionClarity", transcript),
  };
}

function overallScore(breakdown: ReturnType<typeof buildBreakdown>): number {
  return clamp(
    breakdown.evidenceUse * 0.28 +
      breakdown.assumptionAwareness * 0.26 +
      breakdown.counterargumentConsideration * 0.26 +
      breakdown.conclusionClarity * 0.2,
  );
}

const WEAKEST_HINT: Record<Dimension, string> = {
  evidenceUse:
    "Naming where your evidence comes from, and how you would check it, would raise this most.",
  assumptionAwareness:
    "Saying what has to be true for your position to hold would raise this most.",
  counterargumentConsideration:
    "Stating the strongest opposing case in its own best words would raise this most.",
  conclusionClarity:
    "Writing a conclusion that names what you are still unsure about would raise this most.",
};

function scoreNoteFor(breakdown: ReturnType<typeof buildBreakdown>): string {
  const entries = Object.entries(breakdown) as Array<[Dimension, number]>;
  const weakest = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
  return WEAKEST_HINT[weakest[0]];
}

/* ------------------------------------------------------------------ *
 * Analysis
 * ------------------------------------------------------------------ */

function buildAnalysis(claim: string, transcript: Turn[]): Analysis {
  const profile = profileFor(claim);
  const seed = hash(claim);
  const breakdown = buildBreakdown(transcript);

  // Learner-specific observations layer on top of the topic profile.
  const learnerAssumptions: Array<{ label: string; note: string }> = [];
  const evidenceTurn = transcript.find((t) => t.stepId === "evidence");
  if (evidenceTurn && !signals(evidenceTurn.answer).evidence) {
    learnerAssumptions.push({
      label: "Your own experience generalises",
      note: "Your answer leans on what you have seen rather than on a source others could check.",
    });
  }
  const counterTurn = transcript.find((t) => t.stepId === "counterarguments");
  if (counterTurn && !signals(counterTurn.answer).counter) {
    learnerAssumptions.push({
      label: "The other side is weaker",
      note: "The opposing case has not yet been stated in the form its supporters would recognise.",
    });
  }

  const patterns = [...profile.patterns];
  const allSignals = transcript.map((t) => signals(t.answer));
  if (allSignals.length >= 2 && allSignals.every((s) => !s.hedge)) {
    patterns.push({
      label: "Overconfidence",
      note: "Consider checking whether anything here deserves a “probably” rather than a “is”.",
    });
  }
  if (allSignals.some((s) => s.causal && !s.evidence)) {
    patterns.push({
      label: "Causal leap",
      note: "May involve asserting a cause where only a pattern has been observed so far.",
    });
  }

  return {
    assumptions: [...profile.assumptions, ...learnerAssumptions].slice(0, 4),
    evidenceToVerify: profile.evidence.slice(0, 3),
    patterns: patterns.slice(0, 3),
    missingPerspectives: [
      profile.perspectives[seed % profile.perspectives.length],
      ...profile.perspectives.filter(
        (_, i) => i !== seed % profile.perspectives.length,
      ),
    ].slice(0, 3),
    score: overallScore(breakdown),
    breakdown,
    scoreNote: scoreNoteFor(breakdown),
  };
}

/* ------------------------------------------------------------------ *
 * Questions
 * ------------------------------------------------------------------ */

function promptFor(
  stepId: StepId,
  claim: string,
  transcript: Turn[],
  seed: number,
): CoachPrompt {
  const profile = profileFor(claim);
  const previous = transcript.at(-1);
  const previousSignals = signals(previous?.answer);
  const term = keyTerm(claim);

  switch (stepId) {
    case "clarify":
      return pick(
        [
          {
            framing:
              "Before a claim can be tested, it has to be sharp enough to test. Most disagreements turn out to be about what the words meant all along.",
            question: `Which single word in “${shorten(claim, 12)}” could a reasonable person read differently than you do — and how would you pin it down?`,
            hint: "Pick the word doing the most work, define it in one sentence, then say what result would count as proof.",
          },
          {
            framing:
              "A claim is a promise about the world. Your first job is to say exactly which promise you are making, so it can be checked rather than argued about.",
            question: `What would have to be true about ${profile.domain} for “${shorten(claim, 10)}” to count as accurate — and what would make you call it wrong?`,
            hint: "Restate the claim in your own words first; the gap between your version and the original is usually where the vagueness hides.",
          },
          {
            framing:
              "Vague terms let two people agree on a sentence while meaning opposite things. Pinning them down early saves the whole argument.",
            question: `If someone asked you what “${term}” means in this claim, and what evidence would settle it, what would you say?`,
            hint: "Be concrete about scope too — everyone, or some people; always, or under certain conditions.",
          },
        ],
        seed,
      );

    case "evidence":
      if (previousSignals.evidence) {
        return {
          framing:
            "You already reached for a source, which is further than most arguments get. The next skill is judging the source rather than just having one.",
          question:
            "How would you check whether that source measured what this claim is actually about — and who would have gone looking for the opposite result?",
          hint: "Ask what was counted, who funded it, how many people it covered, and whether anyone tried to replicate it.",
        };
      }
      return previousSignals.words > 30
        ? {
            framing:
              "Now the claim has edges, we can ask what it rests on. Strong reasoning can name where its evidence came from; weak reasoning just feels obvious.",
            question:
              "What first convinced you of this, and what would separate a strong source on it from a weak one?",
            hint: "Say where it came from — a study, a headline, a conversation, something you saw — and be honest if it is the last of those.",
          }
        : {
            framing:
              "Every belief has a history. Tracing yours is not an accusation; it is how you find out which parts you have actually checked.",
            question:
              "What made this feel true to you in the first place — and what would someone have to show you before you took the opposite view seriously?",
            hint: "Start with the honest answer, even if it is “it just seemed obvious” — that is a real finding about the claim.",
          };

    case "assumptions":
      return pick(
        [
          {
            framing:
              "Every argument stands on something it never argues for. Those hidden steps are where positions usually break, and they are invisible from the inside.",
            question: `What is this claim quietly taking for granted about ${profile.domain} — something it treats as given rather than proving?`,
            hint: "Try finishing the sentence “this only works if…” — that form tends to surface the step you cannot see yet.",
          },
          {
            framing:
              "There is a difference between what you have shown and what you have assumed. Separating the two tells you where the argument is actually load-bearing.",
            question:
              "Strip out everything you have genuinely demonstrated. What is left over — the part you are treating as obvious?",
            hint: "Look especially at cause and effect: does the claim assume A produces B, when both might follow from something else?",
          },
          {
            framing:
              "A careful reader does not attack your conclusion; they find the one unargued step it depends on and ask about that instead.",
            question: `If a careful reader asked “why should I accept that?” about one hidden step in your reasoning, which step would they pick?`,
            hint: "Name the assumption, then say whether it holds everywhere or only in the setting you had in mind.",
          },
        ],
        seed + 1,
      );

    case "counterarguments":
      if (previousSignals.hedge) {
        return {
          framing:
            "You allowed some uncertainty a moment ago — that is exactly the opening this step needs. Steel-manning is not conceding; it is finding out whether your position survives the real objection.",
          question:
            "What is the single strongest point someone who disagrees with you would make, put in their own best words?",
          hint: "Write one sentence they would actually sign their name to — no strawman, no “they just think…”.",
        };
      }
      return {
        framing:
          "The test of an argument is not whether you can beat a weak version of the other side. It is whether you can state their best case fairly and still hold your ground.",
        question:
          "Imagine the most informed person who disagrees with you. What is their strongest point, and why does it have force?",
        hint: "If your version of their argument sounds foolish, you have found your own strawman rather than their case.",
      };

    case "conclusion":
      return previousSignals.counter
        ? {
            framing:
              "Last step. You have terms, evidence, an assumption, and a real objection on the table. A good conclusion holds all of it at once instead of picking the convenient parts.",
            question:
              "Where do you land now — what survived, what did you have to soften, and what are you still unsure about?",
            hint: "Two or three sentences. Naming an open question is a strength here, not a hedge.",
          }
        : {
            framing:
              "Last step. This is where the position gets rewritten with everything it has been through — not defended, rewritten.",
            question:
              "Where do you land now, and what would you still need to find out before you were confident?",
            hint: "Say what you still hold, what you have had to qualify, and what specific evidence would change your mind.",
          };
  }
}

/* ------------------------------------------------------------------ *
 * Feedback
 * ------------------------------------------------------------------ */

function feedbackFor(stepId: StepId, answer: string, seed: number): string {
  const s = signals(answer);
  const quote = echo(answer);
  const step = stepById(stepId);

  if (s.blank) {
    return `No answer yet on ${step.title.toLowerCase()} — that is fine, and skipping it is still a choice worth noticing. Even one sentence here gives the next step something to work with.`;
  }

  const opener = quote
    ? pick(
        [
          `Starting from “${quote}” gives us something concrete to test.`,
          `“${quote}” — that is a real position, not a hedge, and it is easier to examine because of it.`,
          `I can work with “${quote}”.`,
        ],
        seed,
      )
    : "Good — that gives us something to work with.";

  const notes: string[] = [];

  switch (stepId) {
    case "clarify":
      if (s.falsifiable) {
        // They already named what would make them wrong — do not ask twice.
        notes.push(
          "You went further than defining terms: you said what would make you wrong, which is the move most arguments never make.",
        );
        notes.push(
          "Hold onto that condition — it is the thing to check every time new evidence turns up.",
        );
      } else {
        notes.push(
          s.words > 25
            ? "You did the harder thing and defined your terms instead of restating the claim."
            : "You have named the shape of the claim; the terms inside it are still doing quiet work.",
        );
        notes.push(
          "See if you can add the standard of proof: what result would make you say this was wrong?",
        );
      }
      break;

    case "evidence":
      if (s.evidence && s.specific) {
        notes.push(
          "You pointed at an actual source and a number, which is more than most arguments manage.",
        );
        notes.push(
          "Next, check who collected it and what they were hoping to find — that is where weak evidence usually hides.",
        );
      } else if (s.evidence) {
        notes.push("You reached for a source rather than a feeling — that is the right instinct.");
        notes.push(
          "Try naming what kind of source it is: a single study, a review of many, or a commentary about one.",
        );
      } else {
        notes.push("You were honest about where your view comes from.");
        notes.push(
          "Right now it rests on experience rather than something a sceptic could check. What would you look up first?",
        );
      }
      break;

    case "assumptions":
      if (s.hedge || s.causal) {
        notes.push("You found a step in the reasoning that had been sliding past unexamined.");
        notes.push(
          "Push once more: is that assumption true everywhere, or only in the setting you had in mind?",
        );
      } else {
        notes.push("You are looking in the right place.");
        notes.push(
          "Try phrasing it as “this only works if …” — that form tends to surface the assumption you cannot see yet.",
        );
      }
      break;

    case "counterarguments":
      if (s.counter && s.words > 30) {
        notes.push(
          "You gave the other side a real argument instead of an easy one to knock down — that is genuinely hard to do.",
        );
        notes.push("Now ask what evidence would settle it between you.");
      } else if (s.counter) {
        notes.push("You acknowledged an opposing point.");
        notes.push(
          "Make it stronger than you have to: state it the way its most capable supporter would.",
        );
      } else {
        notes.push("You stayed engaged with the question.");
        notes.push(
          "The opposing case is still in your own framing. Try writing one sentence they would actually sign their name to.",
        );
      }
      break;

    case "conclusion":
      // Naming your own falsifier is the strongest close available, with or
      // without hedging language — check it before the softer branches.
      if (s.falsifiable) {
        notes.push(
          "You closed by naming what would change your mind, which is the hardest and most honest way to end an argument.",
        );
      } else if (s.hedge && s.counter) {
        notes.push(
          "Your conclusion holds both sides at once and still says something — that balance is the whole skill.",
        );
      } else if (s.hedge) {
        notes.push("You left honest room for uncertainty rather than overclaiming.");
      } else {
        notes.push("You committed to a clear position, which is worth something.");
      }
      notes.push(
        "The reflection below pulls the whole session together — compare it with where you started.",
      );
      break;
  }

  return `${opener} ${notes.join(" ")}`;
}

/* ------------------------------------------------------------------ *
 * Reflection
 * ------------------------------------------------------------------ */

function buildReflection(claim: string, transcript: Turn[]): Reflection {
  const profile = profileFor(claim);
  const analysis = buildAnalysis(claim, transcript);
  const seed = hash(claim);
  const answerFor = (id: StepId) =>
    transcript.find((t) => t.stepId === id)?.answer.trim() ?? "";

  const learnerCounter = answerFor("counterarguments");
  const learnerConclusion = answerFor("conclusion");
  const learnerAssumption = answerFor("assumptions");
  const term = keyTerm(claim);

  const keyAssumptions = [
    ...analysis.assumptions.slice(0, 3).map((a) => `${a.label} — ${a.note}`),
  ];
  if (learnerAssumption) {
    keyAssumptions.push(
      `You named it yourself: “${shorten(learnerAssumption, 18)}”`,
    );
  }

  const strongestCounterargument = learnerCounter
    ? `In your own words: “${shorten(learnerCounter, 24)}” — the version worth keeping is the one that does not depend on your opponent being careless.`
    : `The opposing case did not get its strongest form in this session. The version to beat is the one that grants your best point about ${term} and still reaches a different conclusion.`;

  const evidenceStillNeeded = profile.evidence.map(
    (e) => `${e.label} — look for ${e.sourceType}.`,
  );

  const improvedConclusion = learnerConclusion
    ? `You landed on: “${shorten(learnerConclusion, 22)}” A stronger version keeps that, but says explicitly which part rests on evidence you have checked and which part rests on a reading of ${profile.domain} that reasonable people contest — and names the finding that would move you.`
    : `The nuanced version of this claim states the conditions under which it holds, concedes the strongest opposing point without abandoning your position, and names the specific evidence about ${profile.domain} that would change your mind.`;

  const coachNote = pick(
    [
      "Practise stating the opposing case first, before your own — it is the fastest way to strengthen an argument.",
      "Next time, write down what would change your mind before you look for evidence.",
      "Keep separating what you have checked from what you have assumed; that habit does most of the work.",
    ],
    seed + 2,
  );

  return {
    originalClaim: claim,
    keyAssumptions: keyAssumptions.slice(0, 4),
    strongestCounterargument,
    evidenceStillNeeded,
    improvedConclusion,
    score: analysis.score,
    breakdown: analysis.breakdown,
    coachNote,
  };
}

/* ------------------------------------------------------------------ *
 * Provider
 * ------------------------------------------------------------------ */

/** Small pause so loading states are visible in the demo, as with a live model. */
const THINKING_MS = 550;

function pause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, THINKING_MS));
}

export const mockProvider: CoachProvider = {
  mode: "mock",

  async start(claim: string): Promise<StartResult> {
    await pause();
    return {
      prompt: promptFor("clarify", claim, [], hash(claim)),
      analysis: buildAnalysis(claim, []),
    };
  },

  async step(
    claim: string,
    stepId: StepId,
    answer: string,
    transcript: Turn[],
  ): Promise<StepResult> {
    await pause();
    const seed = hash(claim + stepId);
    const next = nextStepOf(stepId);
    return {
      feedback: feedbackFor(stepId, answer, seed),
      nextPrompt: next ? promptFor(next.id, claim, transcript, seed) : null,
      analysis: buildAnalysis(claim, transcript),
    };
  },

  async report(claim: string, transcript: Turn[]): Promise<ReportResult> {
    await pause();
    return { reflection: buildReflection(claim, transcript) };
  },
};

/** Exported for the API route's fallback path. */
export const MOCK_STEP_TITLES = STEPS.map((s) => s.title);
