# QA run S1b: onb-5, onb-8 (2026-12-01)

Target `https://dev.buddget.app`. Web build check: `git diff --stat 30ffc71c origin/dev -- src public supabase package.json ...` printed nothing, so the build matches. Supabase URL contains `tzioppxwsljhlglyducm`.
Command per file: `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 TZ=Africa/Cairo npx playwright test <file> -c e2e/journeys/playwright.config.ts --project mobile --grep-invert @real-ai --reporter=line --trace off`.

| Spec file | Run (UTC) | Passed | Failed | Skipped |
|---|---|---|---|---|
| round4/onb-5-budget-handoff (H1-H6, M1-M9, M11) | 06:19-06:21 | 16 | 0 | 0 |
| round4/onb-8-native-sim (N1-ios/android to N10, `@native-sim`) | 06:22-06:23 | 12 | 0 | 0 |

## Findings
No new defects.

- Known bugs unchanged: ONB-01 (H3, debt goal opens the studio with the mixed intent), ONB-04 (N4-ios/android, SMS card "Not now" leaves the step), ONB-07 (N2, Done although saveSmsToken refused). These tests pin today's behaviour, so green means the behaviour has not changed.
- No regression of fixes from the 2026-11-30 campaign seen in these two files. H6 (ENG-21, no regular income, income 0 accepted, spend-basis plan activates) passed; persona EG8 plan total 18,392 EGP with 11 lines.
- H2 (Maybe later is final, budget:false), which the S1 lane did not reach, passed.

## Labels
- onb-5 H1-H6, M rows: **Automated verification**.
- onb-8: **Automated verification** for the web layer only. Real OS permission dialogs, the iOS guide and Android hardware back: **Native verification required**.

## Not reached
Nothing in this lane's scope. Tests marked `@real-ai` were excluded by design (zero real model calls).

## Users and cleanup
- Synthetic users created: 28 (16 in onb-5, 12 in onb-8), cap 40. One live at a time, workers 1.
- `cleanup.ts --mine` after each file; `--check-mine`: `ledger 28, still on the server 0`.
- No HTTP 429, no guarded auth endpoint hit, no failed sign-ins.
