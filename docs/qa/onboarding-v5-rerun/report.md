# QA report: onboarding v5 tour (PR #153 at bf19115e) on dev 34c27249

Date: 2026-12-09. Target: https://dev.buddget.app. The build was checked before the first run:
- `/api/health` reported commit `34c2724`.
- The GitHub deployment for `34c27249bd39a3f79b4761fa01e8c70fc7562e7c` reported `success`.

Run setup:
- Playwright `mobile` project at 390x844, `Africa/Cairo`, 1 worker, no retries, trace off.
- Sign-in through the auth API (fixtures); no password was typed.
- `onboarding_v2` was forced on in the browser only (`tour: true` fixture). No DB change.
- Synthetic `qa-e2e-*` users only: 11 were created, and all 11 were deleted by the fixtures. `cleanup.ts --check-mine` gives **ledger 11, still on the server 0**.

Earlier report (at `00c3fea4`): `docs/qa/onboarding-v5-fixes/report.md` on draft PR #154's branch.

## Verdict

**Every spec passes**, including O1 and O4's P6, which failed at `00c3fea4` because of spec bugs. A4 passed in both runs.

Of the 4 fixes:

| Fix | Result |
|---|---|
| Accounts "CIB is in" beat dimmed | **Fixed** |
| No tour dim over open sheets | **Fixed**: 0 dim layers on every sheet frame |
| Bubble no longer overlaps tall sheets | **Fixed for Income, Accounts and Savings. Not fixed for Subscriptions**: 53px overlap, see F1 |
| No pale rectangle behind the Pro card | **Better, not gone**: the shadow now fades at the bottom, but it is still cut straight at x=16 and x=374, see F2 |

The desktop pass found one new defect: the Budget beat at 1440 has no ring, and its copy says "top right" (F3).

## Specs

| Spec / test | Result | Notes |
|---|---|---|
| `o-tour.spec.ts` O1 explore, resume, skip, pause/resume, back, finish | **PASS** | The `expect.poll` fix for the record reads works |
| `o-tour-full.spec.ts` O2 full happy path | **PASS** (2 of 2 runs) | The step log has only the F1 overlap and the known bottom-tab ring clamp |
| `o-tour-none.spec.ts` O3 none and skip branches | **PASS** | Record: `debts/income/subs/savings = none`, rest `skipped`, `incomeVaries.kind = not_earning`; finish lists "None for now" / "Later" |
| `o-tour-pause.spec.ts` O4 pause matrix (P0-P6) | **PASS** | P6 passes with the role locator `^Income\s+Later` |
| `o-tour-sweep.spec.ts` EN light 390x844 | **PASS** | Findings: only the known bottom-tab clamp (bottom gap -4px on Flow, Accounts, Savings, Debts) |
| `o-tour-sweep.spec.ts` AR dark 320x568 | **PASS** | See the Arabic section |
| `o-tour-sweep.spec.ts` EN light 1440x900 | **PASS** (no geometry findings) | F3 is visible in the frames, not flagged by the probe |
| `a-onboarding.spec.ts` A2 | **PASS** | |
| `a-onboarding.spec.ts` A4 | **PASS** (2 of 2 runs) | The intermittent F3 from #154 (Cash instead of QNB) did not come back |

## The four fixes (390x844, light, EN)

### 1. Accounts "CIB is in" beat is dimmed: **Fixed**
![accounts see](shots/1-accounts-see-dim.png)

The probe counts 1 visible `.tour-dim` on `acc-6-see`. At `00c3fea` it was 0.

### 2. Sheets are not greyed by the tour dim: **Fixed**. Ring inside a sheet: **not seen**
![sheets](shots/2-sheets-no-dim.png)

The probe counted 0 visible `.tour-dim` on every open-sheet frame:
- goal, debt, lent and add-account sheets, account picker;
- salary form (`inc-3-sheet`, `inc-3b-filled`);
- subs catalog and configure;
- savings pick sheet and pocket forms.

The page behind is dimmed only by the sheet's own scrim, and the forms are white.

The ring inside a sheet (`.tour-hole[data-over-sheet]`, ring only, no 200vmax shadow) could not be seen on dev. No beat on the walked paths draws a ring while a sheet is open: the in-sheet targets (`subs-catalog`, `subs-configure`, `pocket-form`, `holding-chooser`) are `<span hidden>` markers that tell the tour which sheet is open. All 15 ringed frames in O2 had `data-over-sheet` absent and no sheet open. **Manual verification required** if a beat is meant to ring something inside a sheet.

### 3. Bubble vs. tall sheet top: **Fixed except Subscriptions** (F1)
![bubble vs sheet](shots/3-bubble-vs-sheet-top.png)

The gap is the sheet top minus the bubble bottom; a negative gap is an overlap.

| Frame | Bubble (top..bottom) | Sheet top | Gap |
|---|---|---|---|
| `acc-3-sheet` / `acc-5-filled` add account | 61..132 | 142 | +10 |
| `acc-4-picker` / `sav-3-pick` picker | 244..294 | 304 | +10 |
| `inc-3-sheet` salary form (53px overlap before) | 52..101 | 111 | **+10** |
| `sav-4-form` savings pocket sheet after picking CIB | 52..101 | 103 | +2 |
| `sav-5-form` pocket form | 126..197 | 207 | +10 |
| `subs-3-catalog` | 52..101 | **48** | **-53** |
| `subs-4-configure` | 52..101 | **48** | **-53** |

### 4. Pro card background: **Smaller, still visible** (F2)
![pro](shots/4-pro-card.png)
![pro contrast](shots/4b-pro-card-shadow-contrast.png)

- **Before:** a pale panel with straight edges on all sides, about y 230-545.
- **Now:** the shadow fades out softly at the bottom; the vertical clip is gone.
- **Still visible:** the shadow is cut by a straight vertical line on both sides. At y=300 the grey level jumps from 227 to 246 at x=374; at y=420 it jumps from 242 to 246 at x=16. On a phone this reads as a faint grey band from x=16 to x=374.

## Failures and defects

### F1: Subscriptions sheets ignore the sheet height cap (open, low)
- **Seen:** `bubble overlaps the open sheet (bubble bottom 101 > sheet top 48)` on `subs-3-catalog` and `subs-4-configure`, in both O2 runs. The bubble covers the sheet's grabber and the top of the title area.
- **Cause:** `src/components/features/subscriptions/SheetFrame.tsx:77` sets its own `h-[calc(100dvh-48px)] max-h-[calc(100dvh-48px)]` through `panelClassName`. That overrides the fix's cap, `max-h-[min(90dvh,var(--tour-sheet-max,90dvh))]` (`ModalShell.tsx:212`, set by `TourBubble`). It also sets a fixed `h-`, so a max-height alone would not shrink it.
- **Source PR:** #153 (f45a0a5, the cap does not reach `SheetFrame`). `SheetFrame` predates the tour.
- **Fix direction:** have `SheetFrame` use `--tour-sheet-max` in both `h-` and `max-h-` on mobile, for example `h-[min(calc(100dvh-48px),var(--tour-sheet-max,100dvh))]`.

### F2: Pro card shadow still clipped at the sides (open, low, cosmetic)
- **Seen:** straight vertical shadow edges at x=16 and x=374 on the full-screen Pro card (shot 4b).
- **Likely cause (not proven, no DOM probe on that frame):** an ancestor still clips the card's shadow sideways. The fix removed `overflow-hidden` from the body wrapper (`BrandedPopup.tsx:71`), but the full-screen `<section>` keeps `overflow-hidden` (`BrandedPopup.tsx:54`). The clip edge is 16px in from each side, so it may instead sit in `ProMemberCard`'s own wrapper (a shared component).
- **Source PR:** #153 (full-screen Pro card, c455555; partial fix f45a0a5).
- **Label:** Manual verification required.

### F3: Desktop 1440 Budget beat has no target (new, medium)
- **Seen:** at 1440x900 the Budget 8/8 beat draws no ring (`hole: null`). The bubble says "Tap Budget, top right, any time." and floats mid-left over the sidebar's Settings item. On desktop, Budget is the second sidebar item, and no Budget button shows top right. Shot: `5-desktop-1440.png`, right panel.
- **Cause:** `BudgetStop` looks for `data-tour-target="budget"`, which only `BudgetHeaderButton` carries, and that button is not shown at desktop width. The sidebar's `TOUR_TARGETS` (`src/components/layout/Sidebar.tsx:28`) has no entry for the Budget link. The `budgetGo.text` copy is mobile-only.
- **Source PR:** #153 (c455555, desktop sidebar targets).
- **Fix direction:** add the sidebar Budget href to `TOUR_TARGETS` as `budget`, and give the desktop a copy variant ("in the sidebar").

## Desktop 1440 and Arabic dark 320

![desktop](shots/5-desktop-1440.png)

**1440x900 (EN light):**
- **Header below the tour bar:** **Yes.** The header box is at top 44, under the 44px bar, while the tour runs; it goes back to 0 after the finish. The sidebar stays full height (0..900).
- **Sidebar ring:** **Yes.** Flow, Accounts, Savings, Debts, Income, Subscriptions and Goals are ringed in the sidebar (hole x 6..169 around the 12..163 items), with 6px on every side. No clamp at desktop.
- **Seen, low:** on the Flow beat the bubble sits just under the ringed item and covers the next sidebar items (Budget, Accounts, Savings, Debts), as it does on the other sidebar beats. Owner's call.
- **F3** above.

![arabic](shots/6-ar-dark-320.png)

**320x568 (AR dark):**
- Passed with no overflow and all 44px buttons.
- **Header below the tour bar:** **Yes** (header top 44).
- Findings: the bottom-tab clamp, plus a ring on the narrow Flow and Debts tabs that is 0px left and right (the tab fills its column), and Goals with 3px left and right in the menu grid. All are the known edge clamp, no new defect.
- The layout stays LTR in Arabic (`documentElement.dir = ltr`). That is by design (`src/lib/i18n/index.tsx:42`, "Arabic is language + text alignment only"), not a defect.

## Labels

- **Automated verification:**
  - O1, O2 (2 runs), O3, O4 (P0-P6 incl. P6) passed.
  - The three sweeps (EN 390, AR dark 320, EN 1440) passed.
  - A2 passed; A4 passed in 2 of 2 runs.
  - Dim layers over sheets were measured at 0, and the Accounts "see" beat at 1.
  - Bubble and sheet gaps were measured in px.
- **Manual verification required:**
  - F2 Pro card side clip.
  - The ring over an open sheet (no beat on the walked paths draws one).
  - The bottom-tab ring clamp (carried over from #154).
  - The 1440 bubble covering sidebar items.
- **Open defects:** F1 (Subscriptions sheet cap) and F3 (desktop Budget beat).
- **Native verification required:** the hardware-Back guard (P2 on Android), iOS swipe-back, voice, SMS.
- **Blocked:** none.

## Files

- `o2-findings.log`, `o2-frames.jsonl`: the second O2 run, with the probe fields (`dims`, `overSheet`, `holeShadow`, `header`, `aside`, `sheetBox`).
- `sw-en-findings.log`, `sw-ar320-findings.log`, `sw-1440-frames.jsonl`: sweep output.
- `probes/tourProbe-dim-header.diff.txt`: the measurement-only change to `e2e/journeys/lib/tourProbe.ts` used for this run (not committed to the lib).

## Not covered

- Reduced motion was not re-run.
- Unit tests were not run (not asked).
