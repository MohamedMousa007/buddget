# QA report: onboarding v5 guided tour on dev (638c5d0c)

Date: 2026-12-03. Target: https://dev.buddget.app (`/api/health` = `638c5d0`, same Vercel deployment as the GitHub deployment for `638c5d0c`). Playwright `mobile` 390x844 plus sweeps at 320x568, 1440x900, Arabic, dark, reduced motion; `Africa/Cairo`; sign-in by API cookie (no password typed); synthetic `qa-e2e-*` users only. Final check: ledger 50, **0 left on the server** (`cleanup.ts --check-mine`). `onboarding_v2` was forced in the browser only (`tour: true` fixture). No DB writes beyond the test users. The mockup source is PR #137 (`docs/mockups/onboarding-journey-v5`, `V5_RULES.md`).

## Verdict

The happy path works end to end on dev and the 141 unit tests pass. But "UI matches the mockups, positions correct, nothing duplicated" is **not** true yet: this pass found real UI defects, rule gaps and duplicated components (below). Honest coverage statement at the end.

## Part 1. Journeys (Automated verification)

New specs (added in this PR, listed in `e2e/README.md`): `o-tour-full.spec.ts` (full happy path), `o-tour-sweep.spec.ts` (first beat of every stop per variant), helper `lib/tourProbe.ts` (measures rects and rule violations and screenshots), plus a test-only sign-in wait fix in `lib/fixtures.ts` (tour users are redirected to /start, which raced the old wait).

| Journey | Result |
|---|---|
| O1 explore, resume, skip, pause and resume, back, finish on Flow | PASS |
| O2 full path: start screens (name, country/currency, look), goal question, debts incl. "lent", Flow, Accounts (CIB + cash), Income, Subscriptions, Savings (pocket), Debts, Goals, Budget "Later", finish, Pro card, land on Flow. "n of 8 done" counts correct on web | PASS |
| Sweep: first beat of all stops, 7 variants (EN light 390, EN 320x568, AR light, EN dark, AR dark, EN desktop 1440, EN reduced motion) | all ran; no overflow; Arabic text fits (app stays LTR in Arabic by design); dark OK; reduced motion: no running animations |
| `a-onboarding` A2, A4 | PASS. A1 skipped (hosted, types a password). A3 FAIL: known test bug, see below |
| Unit tests, 16 files, 141 tests, Cairo and New York | PASS |

## Part 2. UI defects found (measured on dev, mockup vs live)

Pair sheets mockup-vs-live: `shots/s1.png` to `shots/s11.png`; variant grids: `shots/g-ar.png`, `g-dark.png`, `g-320.png`, `g-desk.png`. Phase = source PR (#141=1 ... #146=6).

| # | Defect | Where | Likely cause | Phase |
|---|---|---|---|---|
| D1 | Start screens have wrong side padding: `px-6` is overridden by `.safe-area-x` (globals.css:567), content sits tight to the edges | all start screens | `StartPage.tsx:13` uses both classes | 2 |
| D2 | The floating "Ask Buddgy" FAB shows over the tour and onboarding screens (mockup has none) | start screens and every stop | FAB not hidden while the tour is on | 1 |
| D3 | Tour bar close (X) is 32px, below the 44px target rule | all stops | `TourBar.tsx` | 1 |
| D4 | Bubble hidden under the tour bar when a sheet is tall (Income sheet, Subscriptions catalog and configure; worst at 320x568) | Income, Subs | `bubblePlacement` has no clamp to the area under the bar (`geometry.ts:63-84`) | 1/4 |
| D5 | Bubbles in target-less beats cover the content they describe (centred over the page) | Flow, Accounts, others | `mid` placement | 1 |
| D6 | Savings: target (Add) below the fold, ring wraps the bottom nav, no scroll-into-view | Savings | no `scrollIntoView`; `holeBox` gives negative height off-screen | 5 |
| D7 | Zakat nisab popup collides with the Savings stop | Savings | existing popup not suppressed during tour | 5 |
| D8 | Toasts overlap the tour bar | any stop with a toast | toast z 200 over bar 133, no offset | 1 |
| D9 | Finish and Pro card are dialogs, the mockup has full-screen screens | finish | built as `BrandedPopup` | 6 |
| D10 | Desktop 1440: bar covers the 48px header (bell, profile); sidebar has no `data-tour-target`, so no ring and no dim on Flow/Accounts/Savings/Debts, bubble centred or sits at the sidebar bottom; the voice "hold +" practice cannot run | desktop web | `AppShell.tsx:351`, `Sidebar.tsx`, `useTourLayout.ts:148` | 1 |
| D11 | Several layout differences from the mockups (see sheets); flow-intro example data not built (documented in the plan) | various | | 1-6 |
| D13 | Tour bar X and Skip are inert while a real sheet is open (P1) | any stop with a sheet | sheets inert everything outside; bar is outside | 1 |
| D12 | AR budget copy says "top right" but the Budget button is at the header end, which is on the left in this LTR layout... (copy follows RTL assumption) | Budget (AR) | `tourCopy.ts:472` | 6 |

D12 note: the app keeps `dir=ltr` in Arabic by design; whether the button really sits top-left there is unverified, so treat D12 as a **question for the owner**, not a confirmed defect.

## Part 3. Rules audit (V5_RULES.md, code read plus live probes)

PASS: bubbles hug content; 6px/12px offsets as constants; slow pulse and reduced motion for the ring; uniform dim; teal bar; one list of 9 (8 on web); no filler steps; real features named; practice result uses current sheet design; Subscriptions has no scan row behind `subs_sms_scan`; ring lands on the real menu row; Savings explains first, no Goal tile; "No debts" goes to Goals; no "loan" wording in new copy (EN 193/193 and 68/68 AR keys, none missing); compact popups; two numbers; done/none/skipped semantics; finish lands on Flow; RTL-safe logical properties.

Gaps and questions for the owner:
- Bubble is never clamped to the viewport or the bar (D4, D6).
- Hardware Back is not guarded during ring beats or the pause-confirm bubble, so Back navigates instead of dismissing the confirm (`TourHost.tsx:470`).
- Resume after pause restarts a stop at its first beat (`arrived` is reset on unmount in Accounts/Income/Subs), while `tourSession.ts` says it returns to the same beat. SMS guide state is lost on X then Keep going.
- "Later" row only navigates, it does not resume at that stop.
- Skip does not close an open sheet.
- `atFinish` uses an active plan, progress needs a funded line: a plan with no funded line opens finish but Budget does not count as done.
- Reduced motion not covered for the bar progress transition and the practice badge fade (minor).
- Ring distance: the code draws the line 9-11px from the target (6px gap plus 3px outline offset plus 2px). Is "6px" the gap or the line? Owner decision.
- Dim exists only while a ring exists (bubble-only beats are not dimmed). Is that intended?
- Wealth page: default empty Savings page changed for everyone (Goal tile replaced by Property, new Add button). The plan says "owner OK"; confirm it is recorded.
- `AddCreditCardSheet`, `DebtDetailSheet`, store `deleteDebt` change card-delete behaviour: do they belong in this stack, and are they tested?
- Reused UI still says "loan" in places; not checked beyond the audit.

## Part 4. Component reuse audit (read-only, 21 findings)

Verdict: the popups, `popTarget`, `usePresentTarget`, `useMenuGo`, `useTourLayout`, the example pages and the push helper are properly shared; the stack also adds avoidable duplicates. No behaviour risk, but they should be cleaned up:
1. `AccountsStop.pop` copies `popTarget` (`popTarget.ts`).
2. `BrandedPopup` hand-rolls back-guard instead of `useDismissable` (so no Escape, no focus trap).
3. `AccountsExample` `Section` copies the accounts page `SectionHeader` (a third copy as `SectionHead` in savings-v3).
4. The "Example" badge plus `none = () => {}` are pasted in Accounts/Income/Subs examples.
5. The same spotlight/bubble block and `Omit<TourBubbleProps,...>` are pasted across 7-8 stops: needs one `<TourStep>` plus a shared type.
6. Three copies of the arrive/pop/example effects: needs hooks.
7. `accountsBeat` is `menuStopBeat` plus one input.
8. `TourChecklist` copies `SetupChecklist` (the plan said variants); old copy/icon maps stay.
9. `GoalTypeChip` copies the GoalsEmpty tile; `GoalGlyph` exists and is unused.
10. Debt-type icon ternary in 3 places.
11. Start-screen heading and lead classes pasted 4+ times.
12. `signInName` duplicated with `StepAbout`.
13. Two country-to-currency tables.
14. Same surface string in bubble and popup; `HoleBox` equals `TargetRect`.
15. `--tour-dim` uses raw rgb, not a token.
16-17. Default-look and default-behaviour changes to existing screens (see Part 3).
Existing components modified additively (default unchanged): BottomNav, ProfileDropdown, AuthNavButtons, AppShell/DesktopHeaderBar, ProMemberCard, SmsLockHero, VoiceRecordOverlay, SubscriptionsEmpty, GoalsEmpty, FlowSetupState, SetupProgressChip, others (attributes only).
New reusable pieces that were right to create: `BrandedPopup`, `VoicePracticeResult`, `IncomeVariesSheet`, `popTarget`, `useTourLayout`.

## Part 5. Branch and pause journeys (run in the second pass, Automated verification)

**O3 `o-tour-none.spec.ts`: PASS.** Start answers "Not right now" (goal) and "No debts" (with the "Debt-free" confirmation screen), then Income "No regular income" plus "I'm not earning right now" (saved as `incomeVaries.kind = not_earning`), Subscriptions "I don't have any", Savings "I don't have any", Debts none, Goals and Budget skipped. Saved record: `debts/income/subs/savings = none`, `flow/accounts/goals/budget = skipped`. The finish card lists "None for now" for the four none stops and "Later" for the skipped ones. Counts and wording are right.

**O4 `o-tour-pause.spec.ts`: finds 5 real defects** (it fails by design until they are fixed; log in `e2e/journeys/evidence/pause.log`):

| # | Result | Evidence |
|---|---|---|
| P1a/P1b | **FAIL (new, high)**: with a real sheet open (salary sheet), the tour bar's X and Skip are `inert`, so the user cannot pause or skip until they close the sheet | Playwright: "element is inert" on `Pause the tour` for 10 s. Real sheets inert everything outside them, and the bar is outside. This is stronger than the earlier "Skip does not close a sheet" reading |
| P1 | PASS: X shows "Pause the tour? 2 of 8 done"; Keep going stays on the stop (the beat changes from the sheet beat to "Tap Salary" because the sheet closed) | |
| P2 | **FAIL**: hardware Back (history back) with the pause confirm open does not dismiss it. In the first run it navigated from `/paydays` to `/flow` with the confirm still on screen | |
| P3 | PASS: Pause lands on Flow; record `paused: true, stop: income` | |
| P4 | PASS Resume returns to Income. **FAIL** it restarts at the stop's first beat ("Income lives in your menu"), not the beat it was paused on | Same cause as the code reading |
| P5 | PASS: Skip moves to Subscriptions | |
| P6 | **FAIL**: tapping the Later row on the Finish setup card does not resume the tour (stays on /flow, no bar) | |
| (also seen) | A "Got paid? I can split it into your budget" nudge and the Ask Buddgy button show over the Income stop | screenshot of the run |

## Part 6. Council decisions (two independent reviewers, product lens and engineering lens)

The council is advisory. These are recommendations, **not owner approvals**: items marked "owner" still need your yes.

| Question | Council recommendation | Confidence |
|---|---|---|
| Ring "6px" | Treat 6px as the visible gap: make the offsets add up to 6px (12px on +) and drop the extra 3px outline offset | 65% (owner) |
| Dim on bubble-only beats | Dim every beat so the screen does not flash between dim and bright | 60% (owner) |
| Arabic "top right" Budget copy | Leave it: the app is LTR in Arabic, so Budget is at the top right in both languages. Confirm with one live Arabic screenshot; if wrong, use "at the top of the screen" | 80% |
| Later row | Resume the tour at that stop (rules say "resumes there"). Now confirmed as a failing journey (P6) | 85% |
| Resume after pause | Return to the same beat; fall back to the stop's first beat only for sheet-open beats. Confirmed failing (P4) | 80% |
| Finish and Pro | Full-screen variant of the branded popup content, as in the mockups, not a new component | 75% (owner, design) |
| Ask Buddgy button during the tour | Hide it | 90% |
| Desktop 1440 | Offset the bar below the header first, then add sidebar `data-tour-target`s; can ship as a follow-up | 70% |
| Wealth empty Savings page change for everyone | Keep it, link the recorded owner OK in the PR; if the owner cannot confirm, make it an additive prop on while the tour runs | 65% (owner) |
| Card-delete changes in `AddCreditCardSheet` / `DebtDetailSheet` / `deleteDebt` | These come from PR #130 (commits `c77d68c`, `3c0c1ca`, card-money logic), already in the range, with tests in `cardMoney.test.ts`. Not tour work: remove from the tour description and cite #130 | 80% |
| Hardware Back not guarded | Medium severity. Register a back guard in `TourHost` (Back closes the confirm; on a ring beat Back opens it) plus a unit test. Confirmed failing (P2) | 70% |
| `atFinish` vs progress | `atFinish` wins: count Budget as done when a plan is active even without a funded line; add a test for that case | 70% |

Suggested fix order (council): **Batch A** small safe fixes: D1 padding, D2 hide the Ask Buddgy button, D3 44px X, D8 toast offset, D7 zakat popup, reuse items 10-13 and 15. **Batch B** behaviour fixes with tests: sheet-inert bar (P1), Back guard (P2), same-beat resume (P4), Later row (P6), `atFinish`, scroll into view and clamp bubbles (D4, D6), `BrandedPopup` to `useDismissable`. **Batch C** needs the owner or mockups: D5, D9, D10, D11, ring distance, dim. **Batch D** refactors: reuse items 1-9 and 14 (items 8 and 9 reshape components and need an additive variant and an owner call).

## Part 7. Still not covered

- **Voice practice** (needs a microphone), **SMS and bank-message stop**, **notification popup**, real push, iOS swipe-back, hardware Android Back: **Native verification required**. Not testable on the web build.
- Server persistence of the onboarding record was read from the local store, not from the server row.
- Animation smoothness and highlight feel by eye: **Manual verification required** (measurements and reduced-motion checks only).
- The mockup comparison covers the screens in the 11 pair sheets, not all 80 mockup screens one by one.
- Arabic and desktop were swept at the first beat of each stop only; the none and pause journeys ran in English at 390px.
- The "loan" word in reused app UI (not new copy) was not grepped.

## Part 8. Re-test on the new dev build 34c2724 and all-screens comparison (2026-12-09)

Dev moved from 638c5d0c to **34c2724** while this QA ran (commits `9f44b3e` batch A, `77b85b7` batch B, `734ad64`, `c455555` council verdicts, `f45a0a5`). Parts 1-7 above describe 638c5d0c. Everything below was re-run on 34c2724 (`/api/health` = `34c2724`, equals `origin/dev` HEAD).

**Automated verification on 34c2724:** 163 unit tests pass in Cairo and New York; `o-tour` (O1), dev's `o-tour-pause`, `o-tour-none` (O3), `o-tour-full` (O2), `o-tour-states` and `o-tour-states2` pass; desktop 1440 sweep ran. 0 `qa-e2e-*` users left. My own pause spec was dropped (dev's `o-tour-pause` covers it and passes: sheet-open bar, Back, same-beat resume, Later row).

**Verified fixed (seen in the 34c2724 frames):** no Ask Buddgy orb over the tour; start-screen padding about 24px; bar close 44px; no toast over the bar; no zakat popup; pause with a sheet open works; Back dismisses the pause confirm; resume returns to the paused beat; Later row resumes; Pro card full-screen; 6px pulsing ring; dim on every beat; bubbles sit above the sheet or next to their target.

**Mockup comparison: 63 of 80 screens compared** one by one (pair images in `pairs/`, 62 on mobile plus desktop): 16 screens are copy-for-copy matches or only cosmetic. The remaining 17 not compared: 6 `before-*` (old pre-tour screens, no live equivalent), 6 `msg-*`/`notify-*` (native only), 3 voice (`flow-voice-perm/why/result`, microphone), `existing-user` (needs a seeded existing account), `acc-free` (not reached). These stay **Native/Manual verification required**.

### Findings that still block or need an owner call on 34c2724

| # | Finding | Evidence | Notes |
|---|---|---|---|
| R1 | "No regular income" leaves the old empty Income page and the dim; the mockup's "Income varies / I'll learn from what comes in" card is not rendered | `pairs/inc-none-done` | Likely real. Re-check by hand |
| R2 | Finish is a full-screen takeover with no Flow header or nav, and when everything was skipped it still says "Everything you added is already working for you" | `pairs/tour-done`, `pairs/bridge-later` | One reviewer says "finish lands on Flow" is fixed, another says not; the frame shows the full-screen card, then Flow. Owner decision on the all-skipped heading |
| R3 | The mockup's bridge beat on Flow ("Your plan is waiting", "No rush. It's right here when you're ready.") is not shown after Budget "Later" | `pairs/bridge-later` | Likely real |
| R4 | "I'll explore on my own" shows the full expanded checklist and no "I'm here when you want help setting up" bubble; mockup has the compact "Set up buddget, 0 of 9 done, Start" card and the bubble | `pairs/skip-explore` | Likely real |
| R5 | Paused menu: no ring on the "Finish setup" row, no "Your tour waits here." bubble, no dim | `pairs/paused-menu` | Likely real |
| R6 | Goal and debt quick-start sheets show no tour bubble ("Set the target, I'll do the monthly sum.", "For Total price, enter what's left to pay"); the debt sheet is "New borrow" not the installment form | `pairs/q-goal-sheet`, `pairs/q-debt-sheet` | Debt/goal sheets are the real app sheets; the bubble may only exist after the start screens. Owner decision |
| R7 | Savings and Debts guide beats arrive scrolled mid-page, hiding the hero | `pairs/savings-arrive`, `pairs/go-debts`, `pairs/savings-see` | Likely real |
| R8 | Subscriptions catalog and configure: bubble overlaps the sheet top (probe: bubble bottom 101 > sheet top 48); Netflix is added "Paid with Cash", not the CIB account added earlier | `full2/findings.log`, `pairs/subs-sheet` | Real (probe-measured) |
| R9 | Desktop 1440: no bubble or Buddgy beside the Prefs form, copy differs from the mockup ("A few basics" vs "Make it yours"), Continue clipped at the bottom; the Accounts bubble covers the Savings and Debts sidebar rows | `pairs/desk-prefs`, `pairs/desk-accounts` | Real |
| R10 | Budget builder step: no tour bubble, ring or dim; the intent-card step has a ring around all three cards and two Buddgy avatars | `pairs/budget-studio`, `pairs/budget-arrive` | Owner call (builder is a hand-over by design) |
| R11 | Pro reveal: no "Your Pro trial is on" pill, confetti or "Includes the Advisor..." line; the card flip was not verified (my click did not flip it) | `pairs/pro-reveal`, `pairs/pro-reveal-back` | The flip needs a manual or native check |
| R12 | Goals menu beat: the page behind the menu is still the Income add sheet from the previous stop | `pairs/menu-goals` | Possibly an artefact of my Skip-walk; recheck by hand |
| R13 | Country picker is an inline dropdown with no flags or suggested group; mockup is a searchable sheet. Prefs lacks the "+ Add" currency chip and the Light/Dark preview tiles | `pairs/a-country`, `pairs/a-prefs` | Real-component reuse; owner call |
| R14 | Skip is a filled 66x44 pill with a heavier bar than the mockup's plain text; "Anything else" screens use a text link where the mockup has a teal primary button and centred pills | `pairs/flow-log`, `pairs/q-goal-more` | Cosmetic; owner call |
| R15 | Minor data: goal date shows Dec 2027 not Jul 2027; "Dahab" not "Dahab trip"; second debt "Ahmed owes you" and "1,000 a month" absent from the debt done card; Goals-see second line missing | `pairs/q-goal-done`, `pairs/q-debt-done`, `pairs/goals-see` | Some are my test input (only one debt entered); the goal-date and missing lines need a look |

Not defects, caused by my test scenario: "2 of 8 done" with Debts and Goals listed done on the paused Flow card and at Flow 1/8 (the start answers "No debts" and "Not right now" count those as done), and Netflix 190 and the test user's name.

Production verdict: **not ready to ship on this evidence.** R1, R3, R4, R5, R7, R8 and R9 look like real gaps against the mockups; R2, R6, R10, R13 and R14 need your decision; R11, R12 need a manual check.

## Labels (first pass; see Part 8 for 34c2724)

- **Automated verification:** O1, O2 happy path, O3 none and skip branches (pass), O4 pause matrix (fails on 5 real defects), A2, A4, 141 unit tests, 7-variant sweeps.
- **Manual verification required:** all UI defects D1-D12 need an owner decision and a re-look after fixes; animations; the owner questions in Part 3.
- **Native verification required:** voice, SMS/bank messages, push, swipe-back, Android back.
- **Blocked:** none.

## Summary (first pass)

| Item | Result | Source PR |
|---|---|---|
| `o-tour.spec.ts` O1: explore, resume, skip, pause and resume, back during a stop, finish on Flow | **PASS** (one run) | #141-#146 (phase 6 spec) |
| `a-onboarding.spec.ts` A1: register through the form | SKIPPED: hosted build, it types a password (by design) | n/a |
| `a-onboarding.spec.ts` A2: v1 journey, accounts > income > studio, net worth 1,400 | **PASS** | v1 path still works behind the #141 flag split |
| `a-onboarding.spec.ts` A3: one Cash in every picker | **FAIL**, 2 of 2 runs. Test bug that was already known, not a stack regression (see below) | none (pre-existing) |
| `a-onboarding.spec.ts` A4: account > income > budget > expense | **PASS** | n/a |
| Unit tests (16 files, 141 tests) in Africa/Cairo | **PASS** | see table below |
| Same unit tests in America/New_York | **PASS** | |

## Unit tests (all pass in Cairo and New York)

| File | Tests | Phase / PR |
|---|---|---|
| `src/lib/onboarding/tour.test.ts` | 15 | 1, 5, 6 (#141, #145, #146) |
| `src/components/features/tour/geometry.test.ts` | 7 | 1, 6 (#141, #146) |
| `src/lib/navigation/navLock.test.ts` | 5 | 3, #143 |
| `src/hooks/__tests__/voicePractice.test.ts` | 4 | 2, #142 |
| `src/app/api/voice/transcribe/route.test.ts` | 12 | 2, #142 |
| `src/lib/onboarding/accountsBeat.test.ts` | 6 | 3, #143 |
| `src/lib/onboarding/smsStop.test.ts` | 3 | 3, #143 |
| `src/lib/onboarding/menuStopBeat.test.ts` | 7 | 4, #144 |
| `src/components/layout/ProfileDropdown.test.tsx` | 11 | 4, 5, 6 (#144-#146) |
| `src/hooks/useSetupProgress.test.ts` | 23 | 1, 5, 6 (#141, #145, #146) |
| `src/lib/onboarding/eligibility.test.ts` | 8 | existing (v1) |
| `src/lib/onboarding/events.test.ts` | 3 | existing |
| `src/lib/onboarding/exhaustive.qa.test.ts` | 22 | existing |
| `src/lib/onboarding/payday.test.ts` | 5 | existing |
| `src/lib/onboarding/pushPolicy.test.ts` | 7 | existing |
| `src/lib/onboarding/steps.test.ts` | 3 | existing |

All the requested paths exist in `git ls-files`, and none had moved. Phase labels come from the commits that touched each file between `8b5476f` and `638c5d0` (`git log`), mapped to PRs by the phase number in each commit title.

## Failure: A3 "pay-debt method picker lists Cash once"

- **Error:** `TimeoutError: locator.click: Timeout 30000ms exceeded`, waiting for `getByRole('button', { name: /^QA A3 loan/ })` (`a-onboarding.spec.ts:165`).
- **Screenshot:** [a3-onboarding-gate.png](a3-onboarding-gate.png). The page is the v1 journey's "Where does your money live?" (step 3 of 5) at `/start`, not Debts. Cash shows E£ 1,100, so the 100 borrow was saved. The app was then pulled back into onboarding.
- **What happened (from the trace):** the user stays mid-journey for the whole test (A3 never finishes onboarding). Each `page.goto` is a full page load, so `OnboardingGate`'s once-per-load `offered` set is empty again, and about 1.5-2.5 s after load the gate sends the user to `/start`. This happened twice in one run: after the expense-picker step on `/flow`, and right after "Add borrow" on `/debts` (via `addBorrow`'s `page.goto('/debts')`). The first step, "expense method picker lists Cash once", passed. The second step loses a race with the gate.
- **Likely cause:** a test bug that was already documented. `docs/qa/ws3/journeys-report.md` records the same failure ("`addBorrow` does a full `page.goto('/debts')` mid-onboarding, and #58's `OnboardingGate` … sends the account back to `/start`"). It passed once in WS3 round 2 because of timing. `OnboardingGate.tsx` is unchanged in the stack. The stack's only change on this path (`useOnboardingState`, #142, commit `190b73c`) adds `tourOn !== null` to `ready`. With `onboarding_v2` off, that only waits for one more flags fetch, which can shift the gate's timing slightly but does not change its behaviour. **Not attributed to #141-#146.**
- **Suggested fix (not done here, report-only):** in A3, either finish or leave the journey before the pay-debt step (for example "I'll add balances later" or Skip, which sets `skippedAt` and hides the offer), or move between screens inside the app instead of `page.goto`. A2 and A4 pass, so the v1 journey itself is fine with the flag split.

## Not covered

- Anything native: iOS swipe-back, Android back, microphone permission for voice practice. These need a device (**Native verification required**).
- O1 ran once. It is a single long serial journey, so a repeat run would be needed to call it flake-free.
- The Pro card at the first pause shows only for a running trial. The spec handles either case, and this report does not record which one showed.

## Labels

- **Automated verification:** tour core, pause/resume, back during a stop, skip, finish and no restart (O1); v1 journey regression (A2, A4); 141 unit tests (all six phases).
- **Manual verification required:** tour visuals against the v5 mockup (not part of these specs).
- **Native verification required:** see "Not covered".
- **Blocked:** none.
