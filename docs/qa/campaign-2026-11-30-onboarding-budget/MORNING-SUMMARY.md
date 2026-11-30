# Morning summary: onboarding + budget builder QA campaign (2026-11-30)

Full report: [REPORT.md](REPORT.md) (independently reviewed and corrected). Safety proof: [SAFETY.md](SAFETY.md). Overnight decision: [COUNCIL-overnight-fixes.md](COUNCIL-overnight-fixes.md).

## Numbers

| | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|
| Found (register) | 1 | 14 | 33 | 36 | **84** |
| Fixed on draft PRs (unit-verified) | 0 | 8 | 2 | 0 | **10** |
| Partly fixed | 0 | 1 (IOS-02) | 0 | 0 | **1** |
| Open | 1 | 5 | 31 | 36 | **73** |

Of the 73 open items (incl. 3 new from the R9b sweep, which landed last), 15 need an owner decision, 16 need a mockup first (UI or copy) and 39 can simply be fixed later. Evidence level across the 81 pre-R9b rows: 41 seen at runtime (dev.buddget.app or WebKit emulation), 13 by unit test, 27 from code reading only.

Verdict: **Not ready** (as deployed, and also with the fixes merged): the no-income journey (P0) and the iOS number pad (IOS-01, IOS-02) still put users at a dead end or put wrong money in plans.

## Fixes applied (draft PRs, nothing merged or deployed)

| PR | Bugs | Evidence |
|---|---|---|
| [#99](https://github.com/MohamedMousa007/buddget/pull/99) engine | ENG-02 tax reserve never trimmed · ENG-03 family support counted once · F-R6-1 zero-balance debt keeps its payment · F-R6-2 tiny worst month no longer flips to spend basis | regression tests red→green |
| [#100](https://github.com/MohamedMousa007/buddget/pull/100) Studio flow | STU-01 follow-ups not cut · STU-02 income and rent always asked · STU-03 mortgage/children/debt kinds asked after a changed answer · STU-07 stale partner share pruned · STU-08 car payment counted once | regression tests red→green |
| [#101](https://github.com/MohamedMousa007/buddget/pull/101) behaviour | STU-11 no draft after leaving mid-build (pagehide only) · IOS-02 half: a cleared amount stays empty | regression tests red→green |

Integration branch `claude/qa-fixes-integration-1130` (main + the three PRs): `tsc` 0 errors; budget, onboarding and Buddgy-plan unit suites 602/602 in Cairo and New York; the 7 matching campaign pins now fail as intended (defects gone); the answer fuzzer found no new violation (the 6 remaining hits are the intended single car-loan count, plus STU-13, a "paid off" wording question).

Not yet verified: `npm run verify`, lint, the dev browser suites against the fixes, a real iPhone.

## Needs your decision

1. **ENG-21 (P0):** what a no-income user should get. Options: allow 0 income and build a spend-based plan; or a guided block with a clear way out. Today the Studio income card needs ≥ 1, so a user who chose "I don't have regular income" can only continue by typing a fake income.
2. **ENG-01 (P1):** may the AI refinement move fixed obligations (rent, school, tax)? Recommended: lock them.
3. **IOS-01 + IOS-02 pad half (P1, mockup first):** the in-app NumberPad covers Continue (a tap aimed at Continue types a digit) and appends to a prefilled value (R8 saved an income of 80,006,500). Proposed: a Done key, lift the screen's CTA above the pad, and replace-on-first-key with a visible "selected" state.
4. **STU-16 (P1, new from R9b):** the partner-share follow-up is never asked after the opener, so a silent 50% share is used; expected fixed by #100, re-verify on dev.
5. **ENG-09, ENG-11 (P1):** health costs and company/family-housing utilities counted twice (same fix pattern as ENG-03).
6. Product calls: STU-10 retirement never asked of first-time users · ENG-23 food lines vanish when fixed costs reach income · per-country benchmarks (see the market comparison) · STU-13 "paid off" offered for leased cars.

## Release plan

**What can be done now (no approval needed):** nothing is deployed; the draft PRs and the evidence are ready to review.

**Native builds already submitted** (iOS 160 in App Store review, Play closed test): they embed the P0, IOS-01 and IOS-02. Recommendation: switch the iOS build to manual release and do not promote the Play build until a fixed build exists; decide now whether the fixed build needs a forced update.

**After your approval, in order:**
1. Your decisions on items 1–6 above → fixes and mockups (UI items wait for mockup approval).
2. Merge gate for #99–#101 and the follow-ups: update the campaign pins to the corrected values; compare `enumerate` run lengths before/after #100; `answerFuzz` with the car-overlap allowance; `npm run verify`.
3. Fast-forward `dev` to the integration branch (dev shares the live database, so only after step 2), then rerun the cloud suites on dev.buddget.app: `stu-*` (incl. STU-11 B10 and the L-* exits), `onb-*`, `ios-1`, the UI sweep.
4. You merge the PRs to `main` → web live on Vercel.
5. "Build and upload apps" (your word) → `scripts/native-release.sh` builds iOS (TestFlight) and Android (Drive) from the same main; submit the fixed iOS build for review; then release.

**Compatibility:** no schema, migration or API-route change in these PRs. Old native clients keep the old engine until updated, so the same answers can give different plans on old and new apps, and old clients keep writing stale remembered answers (STU-07 recurs for them until they update).

## Housekeeping for you
- Run `npx tsx e2e/journeys/lib/cleanup.ts --all` from the main checkout once no runner is active (removes the one pre-campaign synthetic user).
- Close the "[QA report]" draft PRs (#88–#98 and R9b's) after reading.
