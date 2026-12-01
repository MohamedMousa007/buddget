# QA campaign 2026-11-30: onboarding and budget builder

Testing and audit only. No product code, schema, migration, formula or config changes. The lead session is `claude/buddgy-qa-campaign-plan-833337` (Opus 5.5).

## 1. Repository and environment (checked 2026-11-30 07:14 UTC)

| Fact | Value |
|---|---|
| HEAD / origin/main / origin/dev | `7e3fb65b` (all three equal). The brief's snapshot `9f5fc945` is an ancestor, **351 commits behind**, so every count in the brief is re-derived from code |
| Working tree | clean, isolated worktree |
| Claude Code | 2.1.330 desktop. Parallelism: Agent subagents (with `model`), local/cloud sessions. Agent Teams not used |
| Models | Opus 5.5 (lead, graph, engine, review), Sonnet 5.5 (onboarding, UI, perf, market research), Haiku 5.5 (formatting if needed) |
| Live DB | `tzioppxwsljhlglyducm` (Frankfurt). `email_log.created_at` is indexed (`email_log_created_idx`) |
| Baseline | `qa-e2e-*@buddget-qa.test` users at start: **1** (not this campaign's; left alone) |
| Cloud | Default environment available (hosted). **No `qa-runner` session exists**, local or archived |
| Campaign window start | **2026-11-30 07:14:52 UTC** |

## 2. Conflicts between the brief and the repo (repo rules win where noted)

| # | Brief says | Repo says | Plan |
|---|---|---|---|
| C1 | Runner serves `next dev -p 3100` | CLAUDE.md 2026-11-29: every browser run targets **dev.buddget.app**. QA_CLOUD.md: `next build && next start`, never `next dev` | Browser runs target dev.buddget.app (deployed SHA = dev HEAD = 7e3fb65b, checked per group). Fallback: `next build --webpack && next start -p 3100` on the runner, with owner's word |
| C2 | No commit, no push | A cloud runner only sees pushed specs and reports through a "[QA report]" draft PR | **Owner decision needed** before phase 4 |
| C3 | Use existing `qa-runner` | None exists | **Owner decision needed**: start one cloud session tagged `qa-runner` |
| C4 | Cleanup with `cleanup.ts --all` | `--all` deletes other sessions' running users | Use `--mine` and `--check-mine` only |
| C5 | Workers 1, line reporter | `playwright.config.ts` defaults `QA_WORKERS ?? 2`, list+json | Every job sets `QA_WORKERS=1 --reporter=line` |
| C6 | Pure unit tests also run on the runner | CLAUDE.md lets `npm test` run on the Mac when the owner asks | Follow the brief (stricter): everything on the runner |

## 3. Workstreams and sessions

Discovery runs as background **Agent subagents** (read-only; each writes only its own report file). Execution runs only on the cloud `qa-runner`, serially. Nothing in discovery runs tests, browsers, dev servers or live DB writes.

| WS | Owner | Model | Scope (files) | Writes (owned) | Depends on |
|---|---|---|---|---|---|
| W0 Orchestration | lead | Opus 5.5 | plan, safety, synthesis, severity | `PLAN.md`, `REPORT.md` | all |
| W1 Onboarding | agent `onb` | Sonnet 5.5 | `src/components/features/onboarding/*`, `src/lib/onboarding/*`, `a-onboarding.spec.ts` | `discovery/onboarding.md` | none |
| W2 Studio graph + chat | agent `graph` | Opus 5.5 | `src/lib/budget/flow/*`, `studio/*`, `PlanFlow.tsx`, `src/lib/buddgy/plan/*`, `/api/budget/ai` | `discovery/studio-graph.md`, draft `src/lib/budget/flow/enumerate.qa.test.ts` | none |
| W3 Engine | agent `engine` | Opus 5.5 | `engine.ts`, `benchmarks.ts`, `validate.ts`, `toFacts.ts`, `budgetAi.ts` | `discovery/engine.md`, draft `src/lib/budget/engine.invariants.qa.test.ts` (also prints persona budgets as JSON for W5) | none |
| W4 UI + a11y (static) | agent `ui` | Sonnet 5.5 | onboarding + studio + review components, `e2e/ui/*` | `discovery/ui.md` | none |
| W6 Perf + DB (static) | agent `perf` | Sonnet 5.5 | `src/lib/supabase`, store sync, API routes, migrations, image paths | `discovery/perf.md` | none |
| W5a/b/c Market research | agents `mkt-eg`, `mkt-ae`, `mkt-sa` | Sonnet 5.5 | web sources only | `discovery/market-{eg,ae,sa}.md` | none; persona comparison waits on W3 output from the runner |
| W7 Browser specs | lead (after discovery) | Opus 5.5 | `e2e/journeys/specs/round4/*` | new spec files + README rows | W1, W2, C2 |
| W8 Execution | `qa-runner` (cloud) | Sonnet 5.5 | runs phases 5-9 | `docs/qa/campaign-2026-11-30-onboarding-budget/runs/*` on the report branch | W7, C2, C3 |
| W9 Independent review | agent `review` | Opus 5.5 | all reports, raw evidence only | `discovery/review.md` | W1-W8 |

Parallel: W1-W6 together. Sequential: W7 after discovery, W8 after W7, W9 after W8, then the report. Live DB checks from the lead are one at a time: `pg_indexes`, `EXPLAIN` without `ANALYZE`, `get_advisors`, counts only.

## 4. Execution schedule (all on `qa-runner`, one thing at a time)

| Phase | Job | Guard |
|---|---|---|
| 5 | `npx vitest run src/lib/budget src/lib/onboarding src/components/features/onboarding` (TZ Africa/Cairo, then America/New_York) | no network |
| 6 | Onboarding browser groups, about 6 specs each, 40-60 pairwise cases | network guard, ≤10 users, `--mine` cleanup + `--check-mine` = 0 after each group |
| 7 | Studio persona groups, 30-50 personas, `/api/budget/ai` stubbed (reuse `p-planner-conflicts` stub) | same; real Gemini calls ≤ 3, counted |
| 8 | Templates, blank, copy, draft, Buddgy chat handover | same |
| 9 | `e2e/ui/sweep.mjs` variant for onboarding/studio/review: 320/375/390/430/1440 x light/dark x en/ar, axe, 44 px | same |
| 12 | Final: email counts, auth-log check, user count 0, AI call count | stop rules below |

Each runner job brief carries its own stop rules, because the runner cannot reply: stop and write `runs/STOPPED.md` if a guarded auth endpoint is hit, more than 10 synthetic users exist, `--check-mine` is not 0 after a group, the deployed SHA differs from `dev` HEAD, or seeded data is not on screen. Results are committed to the report branch after every group.

## 5. Safety checklist

| Requirement | How it is enforced | Status |
|---|---|---|
| Zero Resend email | Synthetic users only `qa-e2e-*@buddget-qa.test`. `send.ts:68` returns before Resend and before logging for reserved domains. Users made by `createConfirmedUser` (`email_confirm: true`). A1 (UI sign-up) and every use of `signupOtp` excluded (grep gate on each job) | enforceable |
| Email proof | `email_log` rows with `created_at` in the window: counted at the start and end (count only). Because reserved-domain sends are not logged, the proof also uses (a) the browser network guard log and (b) Supabase auth logs for `/otp`, `/recover`, `/signup`, `/resend`, `/magiclink` in the window. Real testers' mail in the window is reported separately, not as a campaign send | enforceable; window count is not campaign-specific |
| Auth endpoint guard | Shared Playwright fixture: `page.route` aborts the five endpoints and fails the test on any hit. Node-side helpers: grep gate for `signupOtp`, `generateLink`, `resetPasswordForEmail`, `signInWithOtp` | to build in W7 |
| No 2-step sign-in | Synthetic users never enable it; sign-in by API session cookie on dev.buddget.app (never typed) | enforceable |
| DB load | workers 1, one group at a time, ≤10 users, pause between groups, no `SELECT *`, counts and ids only | enforceable |
| Gemini | Stub `/api/budget/ai` by route interception; real calls logged and capped | enforceable |
| Cleanup | `cleanup.ts --mine` + `--check-mine` after each group and at the end; the baseline user is not ours | enforceable |

## 6. Existing coverage vs gaps

| Area | Existing | Gap |
|---|---|---|
| Onboarding units | `steps`, `eligibility`, `payday`, `pushPolicy`, `events`, `OnboardingGate`, `useOnboarding`, `onboarding.render` tests | pairwise matrix, Other+currency, payday 29-31, Automate "Not now" path |
| Onboarding journeys | A1 (UI sign-up, **excluded**), A2 accounts > income > studio, A3 Cash once, A4 apply budget | goals classes, resume/cross-device, skip/back, reveal maths |
| Studio flow | `flow.test`, `screen.test`, `conflicts.test`, `toFacts.test`, `OpenerStep.render.test`; `p-planner-conflicts` journey | full reachability enumeration, option coverage, stake floor cuts, pruning, intents, chat handover |
| Engine | `engine.test`, `engineShaveFloor.test`, `budgetAi.test`, `draftToPlan.test`, many more | invariant sweep across personas, country/currency edge, AI refine bounds |
| UI | `sweep.mjs`, `sheets.mjs`, `focus.mjs` (app-wide) | onboarding/studio/review screens specifically |

Discovery confirms or corrects this table.

## 7. Limitations known up front

- Native permission flows (SMS, push, iOS Shortcuts) are **Native verification required**; a fake bridge only checks the web layer.
- Market accuracy depends on public sources; anything unverifiable is "Insufficient evidence".
- The live DB is shared with testers; no load tests, so performance findings are code-based unless measured safely.
