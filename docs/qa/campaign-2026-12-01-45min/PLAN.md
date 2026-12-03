# QA sweep 2026-12-01: 45 minutes, unattended

Lead session: `claude/qa-test-suite-45min-2cd48d` (Fable 5.2). Window: **03:13 to 04:00 UTC** (05:13 to 06:00 Cairo), which is when the weekly quota resets. Testing and audit only: no product code, schema or config change, nothing pushed to `dev` or `main`.

## 1. The request, restructured

**Goal.** In one 45-minute window, with no owner input, find as many real defects as possible. Weight: about 60% onboarding, the budget builder and what the user lands on afterwards; 40% the rest.

**Scope, in priority order**
1. Onboarding: every step, branch, Skip, Back, resume, English and Arabic.
2. Budget builder (Studio): intents, branching, review, activation, edge inputs.
3. Landing: after onboarding, every page shows what was onboarded (budget, goals, subscriptions, income and paydays, Flow, accounts, profile), in the UI, the local store, the server, and after a cold sign-in.
4. Regression journeys: expenses, subscriptions, goals, debts, pockets, navigation.
5. Security: API authorization, cross-user access, RLS and grants, input bounds, client exposure.
6. UI and UX: Arabic, small screens, touch targets, empty states, errors.
7. Code: unit tests, lint, types, and parallel code audits where a second model attacks every finding.

**Method.** Three tiers at once: cloud browser runners on dev.buddget.app, read-only code auditors, unit tests and static gates on the Mac.

**Limits.** Synthetic users only, at most 10 alive at once, workers 1, no email, no real AI calls, no load tests, no local dev server or build, no fixes inside the window.

**Decisions.** By council, logged in section 6. No board skill is installed on this machine.

**Output.** One report (`REPORT.md`): verified findings ranked P0 to P3, each labelled Automated verification, Manual verification required, Native verification required or Blocked, plus the safety proof.

## 2. State at the start (checked 03:13 to 03:17 UTC)

| Fact | Value |
|---|---|
| `main` | `cae27065` |
| `dev` | `7c806a38`: `main` plus QA evidence files only (no difference in `src`, `supabase`, `public` or config) |
| dev.buddget.app | Deployment `8185046855` for `7c806a38`: `success`. Answers 200 |
| Cloud | Default environment available. No `qa-runner` session exists |
| Quota | Weekly 65% used, resets 04:00 UTC. Five-hour window 27% used, resets 03:50 UTC |
| Mac | 8 cores, 8 GB, 36% memory free |

## 3. Tier 1: browser lanes on dev.buddget.app (six, at most seven synthetic users alive)

Recipe and lane table in [RUNNER.md](RUNNER.md).

| Lane | Where | Job |
|---|---|---|
| L1 | the Mac, one Playwright worker | Landing personas P1, P5, P3: the owner's main question, with live feedback |
| L2 | cloud | `onb-7-arabic`, then the Arabic landing persona P4 |
| L4 | cloud | `onb-6-resume-nav`, then landing personas P6 (skip, continue setup) and P2 (maybe later) |
| S1 | cloud | The onboarding suite (`round4/onb-*`) |
| S2 | cloud | The Studio suite (`round4/stu-*`) |
| S3 | cloud | API and security probes, then the core journeys |

Each cloud lane opens a draft PR `[QA report] 1201 <lane>` in its first minutes (heartbeat) and pushes after every spec file.

## 4. Tier 2: code audits (read-only, on the Mac)

Five workflows of six lanes each. A finder reads the code and reports defects with file, line and a concrete failure scenario. A second model then tries to refute each P0 to P2 finding; only CONFIRMED and PLAUSIBLE survive. A finding confirmed by reading is labelled "code-traced", never "reproduced".

| Group | Lanes |
|---|---|
| A Onboarding | steps and gating, data handoff, inputs and maths, native Automate step, Arabic and accessibility, silent failures |
| B Budget builder | question graph, engine maths, Studio screens and state, AI route, Budget page after activation, plan persistence and sync |
| C Entity traces | one onboarded value followed from its step to every page: income, accounts, goals, profile, the budget plan, and the first-run state of every page |
| D Security | API authorization, RLS and grants, sync and offline, billing and entitlements, client security, money maths |
| E Features | goals and savings, subscriptions, income and paydays, Flow and transactions, profile and sign-in, navigation shell |

## 5. Tier 3: on the Mac, one at a time, never beside the local browser lane

Vitest in Cairo (done first), then New York, ESLint and `tsc` after L1 ends. The production build is not run locally: the Vercel deployment of the same tree is the build proof. Supabase advisors are read once.

## 6. Decisions (council)

See [COUNCIL.md](COUNCIL.md).
