# R10: flipped browser pins (PR #113) against dev.buddget.app

- Date: 2026-12-01, cloud QA session.
- Branch under test: `claude/qa-campaign-suites-1130` at `7e71aaa`.
- Target: https://dev.buddget.app. `/api/health` reported commit `b35ba65`, which equals `dev` HEAD `b35ba65b` (checked before the first run).
- Supabase project: `tzioppxwsljhlglyducm` (the runner's `NEXT_PUBLIC_SUPABASE_URL`).
- Settings: `QA_WORKERS=1`, `QA_RETRIES=0`, `--reporter=line --trace off`, AI stubbed by `guard.ts` (no `realAi` describe selected).

## Results: 22 of 22 passed

| Spec | Filter | Test | Result |
|---|---|---|---|
| stu-2-opener | `O4` | O4 partial reading lands only what it found (STU-02) | pass |
| stu-3-branching | `B2\|B10\|B11\|B12` | B2 reopen rent -> own (mortgage) (STU-03) | pass |
| | | B10 leave mid-build, return builds once (STU-11) | pass |
| | | B11 opener reading in a later module (STU-02) | pass |
| | | B12 financed car counted once (STU-08) | pass |
| stu-4-review | `R5\|R7\|R8\|R9` | R5 income 0, spend-basis plan (ENG-21) | pass |
| | | R7 Rent -25% refinement not applied (ENG-01) | pass |
| | | R8 repair pass keeps the tax reserve (ENG-02) | pass |
| | | R9 family support planned once (ENG-03) | pass |
| stu-5-entry | `E1` | E1 Template, no income, "Use my data" | pass |
| | | E1b Template, no income, "Start empty" (matched by the filter) | pass |
| stu-6-seeded | `S7` | S7 "Just me" forgets partner answers (STU-07) | pass |
| stu-7-edge | `E1\|L-(started\|hang\|fallback)-` | E1 no income natural path (ENG-21) | pass |
| | | L-started-tab / -back / -goto (STU-11) | pass x3 |
| | | L-hang-tab / -back / -goto (STU-11) | pass x3 |
| | | L-fallback-tab / -back / -goto (STU-11) | pass x3 |
| ios-1-scroll-prefill | `I-N` | I-N1, I-N3, I-N4 (`@native-sim`) | pass x3, **Chromium fallback** (see below) |
| onb-6-resume-nav | `R2` | R2 Skip at income keeps progress | pass |

### ios-1: WebKit blocked, run on the Chromium `mobile` project

- `playwright.ios.config.ts` (iphone-se-webkit, iphone-15-webkit) failed all 6 at launch: `Executable doesn't exist at /opt/pw-browsers/webkit-2388`. The runner has Chromium only, and the environment does not allow `playwright install`. App defect: none; infrastructure.
- Ran the README-ios fallback instead: `-c e2e/journeys/playwright.config.ts --project=mobile -g "I-N"` (Chromium, 390x844). 3 of 3 passed, with no soft failures.
- WebKit emulation of I-N still needs a runner with WebKit installed; a real iPhone remains required for native verification.

## Spec fixes

None. No failure was a spec expectation error, so nothing was pushed to `claude/qa-campaign-suites-1130`.

## Safety

- Synthetic users: 26 created (ledger), all `qa-e2e-*@buddget-qa.test` from the `user` fixture. That is over the ~10 budget: the fixture makes a fresh user per test (22 tests, some with a second user). Each was deleted by the fixture; `cleanup.ts --mine` deleted 0, and `cleanup.ts --check-mine` reports **0 left** on the server.
- Email-capable endpoints (`/auth/v1/otp|recover|signup|resend|magiclink`): **0 hits**. The guard aborts and fails the test on any hit; every test passed. No in-app sign-up, OTP, magic-link or reset flow was used.
- Real AI calls: **0**. Only O10 and R10 opt into the real model; neither was selected. Every `/api/budget/ai` call went to the guard's stub.
