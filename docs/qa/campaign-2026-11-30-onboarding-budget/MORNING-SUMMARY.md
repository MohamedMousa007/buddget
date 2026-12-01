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

## Update: owner decisions and council verdicts implemented (2026-11-30, later)

Owner decided ENG-21 (no-income users can build and activate) and the NumberPad (behind a flag, phone keyboard by default); the council decided the rest ([COUNCIL-product-calls.md](COUNCIL-product-calls.md)).

| PR | What | Status |
|---|---|---|
| [#103](https://github.com/MohamedMousa007/buddget/pull/103) | ENG-21 (P0): income 0 accepted in Studio and Buddgy chat; spend-based plans carry their sized income and can be activated; templates no longer blocked; plan follows real income once projected | unit-verified |
| [#104](https://github.com/MohamedMousa007/buddget/pull/104) | IOS-01 + IOS-02 pad half (P1): custom NumberPad behind `custom_numpad` (default off); phone keyboard on iOS/Android | unit-verified; **device check needed** |
| [#105](https://github.com/MohamedMousa007/buddget/pull/105) | ENG-01, ENG-09, ENG-11 (P1), ENG-23 (P2), STU-13 (P3); stacked on #99-#101 | unit-verified |
| [#106](https://github.com/MohamedMousa007/buddget/pull/106) | Benchmarks: Egypt utilities 700/1,000/1,900, Saudi per-dependant 700, two-level housing warning (50 % strong) | unit-verified |

Integration `claude/qa-fixes-integration-v2-1130` (main + #99-#101 + #103-#106): `tsc` 0 errors; budget, onboarding, Buddgy and shared-UI unit suites **1657/1657** in Cairo and New York.

**Updated numbers**

| | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|
| Found | 1 | 14 | 33 | 36 | **84** |
| Fixed on draft PRs (unit-verified) | 1 | 13 | 3 | 1 | **18** |
| Open | 0 | 1 (STU-16, expected fixed by #100, verify) | 30 | 35 | **66** |

**Still open for the owner:** STU-10 retirement (council split); a no-income plan built line by line with no template (nothing to measure against); the account-balance editor still uses the custom pad (± key); IOS-05 (sheet Save hidden while the keyboard is up); iOS has no keyboard plugin, so Continue on pages sits below the phone keyboard until it is closed or scrolled to (device check).

**Merge order** (after `npm run verify` and the dev browser suites, per the release plan above): #99 → #100 → #101 → #105 → #103 → #104 → #106. #105 contains #99-#101's commits; #106 touches `engine.test.ts` imports also changed by #105 (trivial rebase).

## Gate result (2026-11-30, evening)

**Unit gate:** `npm run verify` passed on `claude/qa-gate-1130` (main + #99-#101 + #103-#106 + campaign suites, 17 campaign pins flipped to the fixed behaviour): lint 0 errors, types clean, 8,831 tests in Cairo and New York, migrations, audit, production build. `dev` fast-forwarded to `46b6b20c`; Vercel deployment for that SHA succeeded.

**Browser gate on dev.buddget.app** (4 cloud runners, reports [G1](runs/G1-stu-a.md), [G2](runs/G2-stu-b-ios.md), [G3](runs/G3-onb.md), [G4](runs/G4-ui.md); draft PRs #107-#110):

| Fix | Browser result |
|---|---|
| ENG-21 no income (P0) | **confirmed**: income 0 accepted, spend-basis plan "Ready to activate", activates, no fake income record (G3 H6, G2 E1) |
| ENG-01, ENG-02, ENG-03 | **confirmed** (G1 R7, R8, R9) |
| STU-02, STU-03, STU-07, STU-08, STU-16 | **confirmed** (G1 O4, B11, B2, B12, new O11; G2 S7; G4 partner-share slider now asked) |
| IOS-01, IOS-02 (web layer) | **confirmed**: plain input with `inputMode` decimal, no pad, prefilled amount clears and retypes (G2 I-N1..3, I-P1/2; G4 I-N4). Real phone keyboard: native check still needed |
| **STU-11 (P1)** | **not fixed for document exits.** Leaving mid-build by in-app tab writes no plan; browser back or a full navigation still leaves a "New budget" draft (G1 B10 red twice; G2 L-*-back/goto). Nothing is activated. Reopened |
| ENG-09, ENG-11, ENG-23, STU-01, STU-13 | not reached by the browser suites; unit-verified only |

No regression from the fixes. Safety: synthetic users left 0 on all four runners; email-endpoint hits 0; real AI calls 0. One rule slip: G4 had 2 users alive for 35 min after an admin delete returned 500 under load (cleaned, 0 left).

**New findings**

| ID | Sev | Finding |
|---|---|---|
| ENG-24 | P2 | Essentials floor applies only when fixed costs reach income. Just below income everyday lines still collapse (rent 11,299: none; rent 10,500: groceries 140 while the safety net gets 604) |
| PERF-05 | P2 | `GET /api/flags` took 6-30 s on dev under load; `/budget-setup` stays on its skeleton until it answers (6 intermittent test failures across G1/G2) |
| ONB-09 | P2 (unconfirmed) | Onboarding profile writes sometimes not on the server within 30 s (5 tests, all green on re-run; dev was loaded) |
| ENG-25 | P3 | A no-income plan's card reads "Income 18,392": that is the spend basis, not income; also no savings-runway warning (ENG-06) |

Harness fixes noted by the runners (not app defects): `flows.mjs` S09 must restore online in a `finally` and stop on a failed delete; onb-6 R2 must poll; stale pins in the browser specs (O4, B2, B11, B12, R7-R9, stu-5/7 E1, I-N1..3) to flip with the fixes.

**Updated numbers**

| | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|
| Found | 1 | 14 | 36 | 37 | **88** |
| Fixed (unit-verified; browser-confirmed where the table says so) | 1 | 13 | 3 | 1 | **18** |
| Open | 0 | 1 (STU-11) | 33 | 36 | **70** |

**Before main:** fix STU-11 for back and full navigation on #101 (one more dev run of B10 and L-*), then the merge order above. Native build waits for your word.

## STU-11 rerun (2026-12-01)

Fix `2db72471` on #101: a failed refinement waits 1 s for a leave before it writes the fallback plan, because the browser drops the in-flight request before `pagehide` fires. Unit gate `npm run verify` passed (8,832 tests). `dev` = `b35ba65b`.

Browser rerun on dev ([G5](runs/G5-stu11.md), draft PR #111): **fixed.** B10 3/3 passed. In the L-* tests, leaving at the started or hang point (tab, back, or full navigation) left **0 plans** in all 12 cases. The fallback point keeps its 1 draft, saved before the leave, as designed; nothing was activated. Safety: 21 synthetic users, 0 left; email hits 0; real AI calls 0.

| | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|
| Found | 1 | 14 | 36 | 37 | **88** |
| Fixed | 1 | 14 | 3 | 1 | **19** |
| Open | 0 | **0** | 33 | 36 | **69** |

**Ready for main:** merge #99 → #100 → #101 → #105 → #103 → #104 → #106. #105 is stacked on #99-#101 and needs the new #101 commit merged in. Native build waits for your word; IOS-01/02 still need a real phone check.

## Released to web (2026-12-01)

Owner authorised the merges; council verdict in [COUNCIL-release.md](COUNCIL-release.md). #99, #100, #101, #105, #103, #104 and #106 are merged to main (`bb4ceb5f`). The production deploy succeeded; `buddget.app/api/health` reports commit `bb4ceb5`. Main's app code is identical to the code that passed `npm run verify` and the dev browser gate. No native build was made: iOS 160 and the Android closed test still carry the old code.

**Owner actions**
1. App Store Connect: set version 160 to **manual release**. When approved, do not release it; release the fixed build instead.
2. Check that the review demo account has income set up (otherwise the reviewer can hit ENG-21 in 160).
3. Play Console: keep 160 in the closed test; do not promote it.
4. When ready, say "build and upload apps". The fixed build then goes to TestFlight and Drive. Check IOS-01/02 on a real phone before submitting it.
5. Forced update: the server already has a minimum-version gate (`min_app_version`, admin Platform screen; `src/lib/server/clientGate.ts`), and it also reaches builds that predate the version header. Raise the minimum to the fixed build only after that build is live in both stores, or testers get locked out.
