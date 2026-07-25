# ThinkLens AI

**Think better. Not just faster.**

An AI Socratic coach that helps learners question evidence, identify bias, and build
stronger arguments. A student pastes a claim, argument, headline, or dilemma; ThinkLens
never tells them whether it is true. Instead it walks them through five steps — clarify,
examine evidence, challenge assumptions, explore counterarguments, form a better
conclusion — asking one focused question at a time, and shows them what their reasoning
is resting on.

Built for high school and university students working on critical thinking,
argumentation, and media literacy.

![The landing page: the hero, the five-step method, and the claim input](docs/screenshots/01-landing.png)

**Mid-session.** One Socratic question at a time, coaching feedback that quotes the
learner back to them, and a live analysis panel that shows what the reasoning is
resting on. The score climbs as the answers get stronger.

![A session in progress, showing two answered steps and the live analysis panel](docs/screenshots/02-session.png)

**The payoff.** A Critical Thinking Reflection built out of the learner's own words —
not a verdict on their claim.

![The final Critical Thinking Reflection card with the score breakdown](docs/screenshots/03-reflection.png)

---

## Setup

```bash
npm install
```

```bash
npm run dev
```

Open <http://localhost:3000>. **That is the whole setup — no API key required.** See
[Mock mode](#mock-mode) below.

## Environment variables

Copy the example file and fill in what you need:

```bash
cp .env.example .env.local
```

| Variable            | Required | Purpose                                            |
| ------------------- | -------- | -------------------------------------------------- |
| `ANTHROPIC_API_KEY` | No       | Enables the live Claude coach. Unset ⇒ mock mode.   |
| `ANTHROPIC_MODEL`   | No       | Override the model. Defaults to `claude-opus-5`.    |

Get a key at <https://console.anthropic.com/settings/keys>, then restart the dev server.

**Both are server-only.** They are read inside the `/api/coach` route handler and never
reach the browser. Neither is prefixed with `NEXT_PUBLIC_`, and `.env*` is git-ignored.
Do not add that prefix — it would expose the key in the client bundle.

## Mock mode

When `ANTHROPIC_API_KEY` is unset, the app runs against a deterministic local coach in
`src/lib/ai/mock.ts` instead of calling the API. This is not a stub — the entire
five-step experience is demoable with no key at all:

- Questions adapt to the claim's topic and to what the learner said in the previous step.
- Coaching feedback quotes the learner's own words back to them.
- The analysis panel (assumptions, evidence to verify, possible fallacies and biases,
  missing perspectives) is topic-aware, with hand-tuned content for the four starter
  examples and a solid generic path for anything else.
- Scores are computed from real signals in what the learner typed — sourcing language,
  hedging, causal claims, counterargument markers, specificity, depth — so the score
  genuinely climbs as they reason better.
- Same input always produces the same output.

A small **Mock** badge appears in the header, **in development only** (`NODE_ENV`
check in `src/app/page.tsx`). A production build shows nothing, so a mock-mode demo
looks identical to a live one.

Both paths sit behind one interface (`CoachProvider` in `src/lib/ai/provider.ts`), so
the API route and the entire UI are unaware of which one is running.

## Two-minute demo flow

1. **Land.** "Think better. Not just faster." Point at the five-step strip — this is a
   tutor's method, not a fact-checker.
2. **Pick a controversial starter** — *"Social media does more harm than good."* — and
   press **Start thinking**. Note what does *not* happen: no verdict, no answer.
3. **Answer step 1** in a sentence. The coach quotes you back, names one thing you did
   well, and asks a sharper question. The analysis panel on the right is already
   populated: detected assumptions, evidence to verify with the *kind* of source to
   look for, possible biases, missing perspectives.
4. **Answer steps 2–4.** Watch the thinking-quality score climb from ~15 as you cite a
   source, hedge a causal claim, and steel-man the other side. Call out the caption:
   the score measures the reasoning process, not which side you picked.
5. **Answer step 5** → **See my reflection.** The Critical Thinking Reflection card
   assembles your claim, the assumptions you uncovered, your strongest counterargument
   in your own words, the evidence still missing, a more nuanced conclusion, and a
   four-part score breakdown. **Copy reflection** puts it on the clipboard as plain
   text; **Start another session** resets.

Reload mid-demo if you like — the session is persisted in `localStorage` and restored.

## How the AI behaves

The system prompt (`src/lib/prompts.ts`) holds the coach to a few hard rules:

- **Never** declares the learner's claim true or false — not in questions, feedback,
  analysis, or the final report.
- Asks one open question at a time and hands back the thinking rather than the answer.
- Flags reasoning patterns tentatively — "may involve", "consider checking" — never as
  accusations.
- Treats political and social topics even-handedly, helping the learner weigh evidence
  and perspectives on every side.
- **Never fabricates citations.** Where a claim needs checking it names the *kind* of
  credible source ("a peer-reviewed meta-analysis", "the national statistics agency"),
  never a specific study, author, or URL.
- Scores the reasoning process, never the position held.

Responses are constrained with the Messages API's structured outputs
(`output_config.format`, schemas in `src/lib/schema.ts`), then re-validated and clamped
in `src/lib/normalize.ts` before reaching the UI.

## Project structure

```
src/
  app/
    page.tsx              Single-page state machine: landing → session → report
    layout.tsx            Fonts, metadata
    globals.css           Tailwind v4 theme (navy / warm off-white / teal / indigo)
    api/coach/route.ts    Server-only AI endpoint (start | step | report)
  components/
    Landing.tsx           Hero, starter examples, claim input
    StepTracker.tsx       Five-step progress indicator
    StepCard.tsx          Active question + response field, completed turns
    AnalysisPanel.tsx     Assumptions, evidence, patterns, perspectives, score
    ReflectionCard.tsx    Final Critical Thinking Reflection
    ScoreDial.tsx         Score dial and breakdown bars
    icons.tsx             Inline SVG icon set
  lib/
    ai/provider.ts        CoachProvider interface + live/mock selection
    ai/anthropic.ts       Live Claude implementation
    ai/mock.ts            Deterministic offline coach
    prompts.ts            System prompt + per-step prompt builders
    schema.ts             JSON schemas for structured outputs
    normalize.ts          Validates and clamps every model response
    steps.ts              The five steps
    format.ts             Plain-text reflection for "Copy reflection"
    session-storage.ts    Optional localStorage persistence
    types.ts              Shared types
```

## Scripts

| Command         | What it does                        |
| --------------- | ----------------------------------- |
| `npm run dev`   | Dev server at <http://localhost:3000> |
| `npm run build` | Production build                    |
| `npm start`     | Serve the production build          |
| `npm run lint`  | ESLint                              |

Type-check with `npx tsc --noEmit`.

## Scope

MVP by design: no authentication, no database, no payments. Session state lives in
React, with optional `localStorage` persistence so a reload does not lose work.
Accessible labels, keyboard-friendly controls (⌘/Ctrl + ↵ submits), loading states,
and error states with retry are implemented throughout; the layout works on phones and
desktops.

Known limits, stated plainly: the flow is fixed at five steps with one answer each —
there is no going back to revise. Sessions are stored per-device, so there are no
accounts and no teacher-facing view. Neither is hard to add; both were out of scope
for the MVP.

## License

MIT — see [LICENSE](LICENSE).
