# QA report: onboarding v5 tour fixes (PR #153) on dev 00c3fea

Date: 2026-12-09. Target: https://dev.buddget.app. The build was checked before the first run:
- `/api/health` reported commit `00c3fea`.
- The GitHub deployment for `00c3fea44128c2b6fc08293edb23b313fd46a37d` reported `success`.
- The app bundle pointed at Supabase project `tzioppxwsljhlglyducm`.

Run setup:
- Playwright `mobile` project at 390x844, `Africa/Cairo`, 1 worker, no retries.
- Sign-in through the auth API with cookies; no password was typed.
- `onboarding_v2` was forced on in the browser only (`tour: true` fixture). No DB change.
- Synthetic `qa-e2e-*` users only: 13 were created and all were deleted. `cleanup.ts --check-mine` gives **ledger 13, still on the server 0**.

Earlier report (at `638c5d0c`): `docs/qa/onboarding-v5/report.md` on branch `qa-report/onboarding-v5-tour-dev-638c5d0c`.

## Verdict

**Every fix in #153 that was tested works on dev**:
- All five pause-matrix defects are fixed: P1a, P1b, P2, P4 and P6.
- The ring is now 6px from its target.
- The finish screen and the Pro card are now full screens.

The specs still show failures, but none is a regression. Two are bugs in the specs: an O1 race and a P6 locator. A4 failed once and then passed. One fix is incomplete: the Accounts "CIB is in" beat is still not dimmed.

## Specs

| Spec / test | Result | Notes |
|---|---|---|
| `o-tour.spec.ts` O1 explore, resume, skip, pause/resume, back, finish | **FAIL as written (2 of 2 runs, at different steps). PASS with polling (1 of 1)** | Test race, see F1. App behaviour is right. |
| `o-tour-full.spec.ts` O2 full happy path | **PASS** (2 of 2 runs) | |
| `o-tour-none.spec.ts` O3 none and skip branches | **PASS** | Record: `debts/income/subs/savings = none`, rest `skipped`, `incomeVaries.kind = not_earning`; finish lists "None for now" / "Later" correctly |
| `o-tour-pause.spec.ts` O4 pause matrix | **FAIL as written on P6 only. P6 itself is fixed** (proved by a probe) | Spec locator bug, see F2 |
| `o-tour-sweep.spec.ts` (EN light 390x844) | **PASS** | No overflow, no bubble or bar rule issues; the only findings are the bottom-tab ring clamp (see the ring section) |
| `a-onboarding.spec.ts` A2 | **PASS** | |
| `a-onboarding.spec.ts` A4 | **FAIL 1 of 2, then PASS** | Intermittent, see F3 |

## O4 pause matrix: the five defects from 638c5d0c

Log: [pause.log](pause.log).

| # | At 638c5d0c | At 00c3fea | Evidence |
|---|---|---|---|
| P1a X usable while a sheet is open | FAIL | **FIXED** | The salary sheet is open and the bar's X is not `inert` |
| P1b Skip usable while a sheet is open | FAIL | **FIXED** | Same as P1a, for Skip |
| P2 Back with the pause confirm open dismisses it | FAIL | **FIXED** | The confirm is gone after history back. On the web, Back still moves the page (`/flow` -> `/paydays`); per `TourHost.tsx` that is by design ("Browser back moves the page; the confirm still goes away with it"). The native hardware-Back guard (`registerBackGuard`) needs a device: **Native verification required** |
| P4 Resume returns to the same beat | FAIL | **FIXED** | Paused on "Tap Salary. I will stay with you in the form." and resumed on the same beat |
| P6 Later row resumes the tour at that stop | FAIL | **FIXED** (the spec still fails, F2) | Probe: tapping "Income Later" on Finish setup resumes with the bar on `Income 3/8` and record `{stop: income, paused: false}` |

Also passing: P0 (precondition), P1 (the X confirm shows "2 of 8 done"; Keep going keeps the beat), P3 (Pause lands on `/flow` with record `paused: true, stop: income`) and P5 (Skip moves to Subscriptions).

## Failures

### F1: O1 reads local storage too early (test bug, not an app defect)
- **Error:** `expect(record.tour).toMatchObject({stop:'accounts', paused:false})` failed.
  - Run 1, after "Keep going", the record read `{stop:'flow', paused:true}`.
  - Run 2, after "Resume the tour", it read `paused:true`.
- **What the screen showed:** the bar read `Accounts 2/8` both times, so the in-memory store was right.
- **Cause:** the spec reads `localStorage['buddget-storage']` right after a click. The store writes local storage through `createDebouncedJsonStorage` with a 150ms timer (`useFinanceStore.ts:173-175`), so the read can come before the write. The race existed before; the earlier pass was luck of timing.
- **Proof:** the same spec with each record read wrapped in `expect.poll` passes in full: [probes/o-tour-poll.spec.ts.txt](probes/o-tour-poll.spec.ts.txt).
- **Source PR:** none (spec from #146, debounce from WS3).
- **Suggested fix:** use `expect.poll` for the 4 record checks in `o-tour.spec.ts`.

### F2: the O4 P6 locator clicks a hidden element (test bug)
- **Error:** `P6 Later row resumes the tour at Income: bar: none, url /flow`.
- **Cause:** the locator is `getByRole('button', {name: /Income.*Later/}).or(getByText('Income', {exact:true}).first())`. Its `.first()` resolves to the hidden desktop sidebar link (`ASIDE > NAV > A > SPAN "Income"`, `visible=false`), and `.catch(() => {})` swallows the click timeout.
- **Proof:** clicking the "Income Later" row itself works: [probes/p6-probe.spec.ts.txt](probes/p6-probe.spec.ts.txt).
- **Source PR:** spec from the earlier QA report branch. The desktop sidebar's tour targets came in #153, but the link was in the DOM before.
- **Suggested fix:** `getByRole('button', { name: /^Income\s+Later/ })` with no `.or` and no swallowed catch.

### F3: A4 money-in went to Cash instead of QNB (intermittent, 1 of 2)
- **Error:** `expect(ev).toMatchObject({amount: 5000, paymentMethodId: qnb.id})` received the Cash method id. The screen showed "QA Salary -> Cash".
- **Re-run:** A4 passed. The A4 path runs with the tour off and never touches the tour.
- **Likely cause:** the `pickMethod(/QNB/)` click in `e2e/journeys/lib/ui.ts` lost a race with the money-in sheet's default method. Not proven: no trace was kept from the failing run.
- **Source PR:** not attributed to #141-#146 or #153; watch it in the next run.

## Screenshots (390x844, light, EN)

The "before" images are crops of the earlier report's live panels (`s2.png` panel 2, `s3.png` panel 6, `s11.png` panels 2 and 4), scaled from 330px to 390px wide. The "after" images are 1:1 frames from `o-tour-full.spec.ts` on dev.

### Ring on the Accounts tab: is the gap now exactly 6px? **Yes on three sides; the bottom is clamped**
![ring](shots/1-ring-accounts-tab.png)
![ring zoom](shots/1b-ring-zoom.png)

- **Code:** `tour.css` now sets `outline-offset: 0`, and `geometry.ts` now has `RING = 2`, so the line starts at the hole's 6px pad.
- **Before:** the line sat 9-11px out.
- **Measured on dev:** the hole is 6px out on the left, top and right of the Accounts, Flow, Savings and Debts tabs. Every other ringed target was within ±1.5px of 6px (12px on +). The sweep and O2 found no issues on them: account rows, salary row, menu Goals, the Budget button, budget intents.
- **Bottom-tab exception:** on those tabs the bottom edge is 4px **inside** the target. The tab reaches the bottom of the screen, and `holeBox` clamps the ring to `vh - EDGE - RING`. The ring stays on screen, but the bottom gap is not 6px. This is the existing clamp, not a regression. **Owner:** is that acceptable?

### Bubble-only beat: is it now dimmed? **Mostly; the Accounts "CIB is in" beat is still NOT dimmed**
![dim](shots/2-bubble-only-dim.png)

- **Dimmed now:** Flow "Snap a receipt", Income "Payday is ...", Subscriptions "One subscription ...", Savings "15,000 set aside", Debts "Everything you owe", Goals "Track it here".
- **Not dimmed, on purpose:** the example "arrive" pages (`dim={beat !== 'arrive'}`).
- **Not dimmed, a defect (new, low):** the Accounts "see" beat ("CIB is in: 44,199 EGP").
  - **Cause:** `AccountsStop.tsx:110` returns `<SeeBubble>` before the `<TourSpotlight>` at line 130, so that beat never renders `.tour-dim`.
  - **Source PR:** #153 (the "dim every beat" verdict, commit `c455555`, did not reach this branch).
  - **Fix:** render `<TourSpotlight hole={null} />` beside `SeeBubble`.
- **Side effect for the owner:** dimming every beat also dims open sheets that the user has to fill in, because the dim layer sits above sheets. Examples: the Income salary form ([inc-3-sheet](shots/inc-3-sheet-dimmed-form.png)) and the Subscriptions catalog and configure sheets. The form stays usable but looks greyed out.
- **Also seen (low):** on those tall sheets the bubble now sits just under the bar and overlaps the sheet's top edge by 17-53px. This comes from the D4 clamp: the bubble no longer hides under the bar, but it covers the sheet's grabber and title area.

### Finish screen: is it now a full screen? **Yes**
![finish](shots/3-finish.png)
Opaque full screen with no dialog card, no bottom nav and no tour bar. It lists 8 stops, Budget on "Later".

### Pro card: is it now a full screen? **Yes**
![pro](shots/4-pro-card.png)
Full screen with "Start using buddget" and "See plans" at the bottom. Minor: a pale rectangle shows behind the card (about y 230-545), probably the card's shadow or backdrop panel from the dialog version. **Manual verification required.**

## Labels

- **Automated verification:**
  - O2 and O3 passed.
  - O1 passed once the record reads poll (F1).
  - O4: P1a, P1b, P2 (web), P4 and P6 are fixed.
  - Sweep EN 390 passed; A2 passed; A4 passed on re-run.
- **Manual verification required:**
  - Ring look and the bottom-tab clamp.
  - Dimmed sheets.
  - The Pro card backdrop.
  - Accounts "see" beat dim (defect, see above).
- **Native verification required:** the hardware-Back guard (P2 on Android), iOS swipe-back, voice, SMS.
- **Blocked:** none.

## Not covered in this run

- The sweep ran EN light 390x844 only. Arabic, dark, 320, 1440 and reduced motion were not re-run.
- The desktop header offset and sidebar targets (council verdict) were not checked; this run had no 1440 pass.
- Unit tests were not run (not asked).
