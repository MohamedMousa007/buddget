# Overnight plan: verify, fix, release (owner asleep)

## PAUSED (owner, 2026-12-01)
Everything below is on hold. The owner is rebuilding onboarding and the budget builder in another session because of major critical issues there. Do not fix onboarding, budget builder or Studio findings from this campaign (including P1s 2, 5, 7, 8, 9, 10, 12 and the matching P2s and P3s): re-check them against the rebuild before doing anything. Audit group E has not run, no fixes have started, and no native build has been made. PRs #124 and #125 stay open as they are. Resume only on the owner's word, after the rebuild is final.

Owner instruction, 2026-12-01 ~06:55 UTC: check all QA runs, keep running the plan, then move to fixes. Council for every decision. Double-check every error before fixing. Keep running without the owner; if the usage limit hits, wait for the reset and continue. Finish with a new build: Android to the Play closed test, iOS to TestFlight only (no App Store submission: 160 is in review).

## State at 07:00 UTC
- Browser suites: all done. S1, S1b (onboarding), S2, S2b (Studio), S3 (security and core), L1, L2, L4 (landing personas). New defects only from the landing lanes; suites otherwise green or known pins.
- Code audits A to D done (`runs/audit-{A,B,C,D}.json`). Group E (features) not run.
- Fixes already open: PR #124 (2-step bypass, API), PR #125 (2-step mandatory screen).
- Vercel is rate-limited until about 05:30 UTC 2026-12-02: no web deploy to dev.buddget.app before then. Native builds do not need Vercel.

## Phases
1. **08:52 UTC (usage reset):** audit group E: `audit-workflow.js`, args from `audit-lanes.json` group E, `effort: medium`, `maxVerify: 3`.
2. **Double-check:** every finding to be fixed (CONFIRMED, PLAUSIBLE, UNVERIFIED P2 and P3) gets a fresh independent check: read the code, and write the failing test where one is possible. Only findings that hold are fixed.
3. **Council:** fix scope, batches, and how fixes reach the build (CLAUDE.md: the owner merges PRs; the owner asked for a build tonight).
4. **Fix in batches:** a worktree per batch, at most 2 local build sessions at once. Each fix: failing test first, fix, related tests, `tsc`, diff audit, PR.
5. **Release:** per the council verdict, then `bash scripts/native-release.sh` from the release branch per its header on `main` (both platforms; iOS to TestFlight only, Android to the Play closed test).

## Rules for every step
- `get_usage` before each wave. Above 90%: set a background timer to the reset and stop spending.
- Never `git add -A`; never push to `main` or `dev` except as the council verdict and CLAUDE.md allow.
- Report labels: Automated verification, Manual verification required, Native verification required, Blocked.
