# Round 4 UI sweep (onboarding + budget builder)

Script: `flows.mjs`. Spec: `docs/qa/campaign-2026-11-30-onboarding-budget/discovery/ui.md` (states S01-S18, UI-01..UI-20). Runs only against dev.buddget.app, never written to by hand.

## Run

```
QA_BASE=https://dev.buddget.app node e2e/ui/round4/flows.mjs
```

Needs `.env.local` (or env): `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `node_modules` (axe-core, @playwright/test, @supabase/ssr). Before a run: confirm the deployed SHA equals `dev` HEAD (the script cannot check it). Optional filters: `VPS=375,1440 THEMES=light LOCS=en STATES=S01,S02` (comma lists).

Output: `e2e/ui/round4/out/flows.json` (one record per state x variant: `violations`, `axe`, `flagged`, `shot`, or `markerMissing` / `reachFailed`) and screenshots of flagged records only in `docs/qa/campaign-2026-11-30-onboarding-budget/runs/ui-evidence/`. Exit code: 0 clean run, 2 an email-capable auth endpoint was hit, 3 a synthetic user was left behind. SIGINT, SIGTERM, SIGHUP and uncaught errors all run the same cleanup (delete the user, flush JSON) before exiting, so `timeout` without `-s INT` is safe. Every delete is confirmed (the user must answer 404 afterwards, one retry); if it is still there the run stops at once with exit 3 instead of creating the next variant's user (G4). S09 always sets the context back online, even when its offline step fails. `NOFOCUS=1` skips the keyboard pass (faster).

## Safety

- Refuses unless `QA_BASE` starts with `https://dev.buddget.app`.
- Sign-in only by API cookie (`@supabase/ssr` writes the cookies, as `store-shots.mjs`); no password is ever typed.
- One synthetic `qa-e2e-ui-*@buddget-qa.test` user per variant (admin API, `email_confirm: true`, no email), at most one alive, written to `e2e/.qa-users.local.txt` so `cleanup.ts --mine` finds it, deleted in `finally`; the run ends by counting what is left (must be 0).
- Aborts `/auth/v1/{otp,recover,signup,resend,magiclink}` and fails the run if any is hit.
- `/api/budget/ai`: `situation` returns `{data:{income:9000,incomeType:'salary',hasDebts:false, ...extra}}` (income and extra change per scenario, see below), every other op 503 (engine fallback). S09 temporarily switches `situation` to 500, 429 and empty.
- `/api/flags` is rewritten with `onboarding_v1: true` (same as `apiShim.forceFlags`).

## Matrix

Variants: 320, 375, 390, 430, 1440 wide x light/dark x en/ar (20), one browser context at a time. States marked F in ui.md (S01-S04, S08, S09, S12, S15) run in all 20; the rest only in 375 en light, 375 ar dark, 1440 en light.

## Scenarios (extra synthetic users, run one after another after the main variant)

Records carry `scenario` (`main`, `noincome`, `conflict`, `slider`); screenshot names get the scenario suffix.

| Scenario | Runs in | What it does | States |
|---|---|---|---|
| `main` | all 20 (F states) / reduced 3 | S01-S18 as before. In `ar`, step 1 clicks the segmented 'العربية' first, so S01-S06 are measured in Arabic copy and RTL (`S01-locale` records `lang`/`dir`; `arabicNotApplied` if `dir` is not rtl) | S01-S15, S17, UI05, S18 |
| `noincome` | reduced 3 | onboarding Step 4 'I don't have regular income', then the builder: chooser, Blank (start screen, 'Start empty'), Template (records whether the needIncome alert is shown) | S06-noincome-handoff, S16-chooser, S16-blank-start, S16-blank-empty, S16-template, S16-needIncome, S16-build-start |
| `conflict` | reduced 3 | onboarding income 5000, opener reading income 20000, so the conflict step ('Keep my records for now') appears; answers it and stops. `noConflictStep` if it never shows | S10-conflict |
| `slider` | 320, 375, 390, 430 light, en + ar | opener reading 'couple, partner shares costs' so `partnerSharePct` is asked; the walk stops at the `input[type=range]` card (range wins over checkbox/chips in the card classifier). `noSliderCard` if it never shows | S12-slider-N |

S18 (main, reduced variants): the builder is client state with no plan-id route, so the script probes `/budget-setup?plan=<uuid>`, `/budget-setup/<uuid>`, `/budget/<uuid>` and records status, final path, text and `blankPage` (UI-08) per probe (`S18-probe-N`, `S18-missing-N`), plus whether `window.__finance` exists (`S18-hook`). A true missing-plan PlanFlow (`!view -> null`) is not reachable by URL on hosted dev.

## Checks (record `violations[].check`)

| Check | Meaning | Verifies |
|---|---|---|
| `chipOverflow` | option chip wider than viewport or its container (long opener examples, roomy chips) | UI-01 |
| `radiogroupNoTabStop` | a visible `role=radiogroup` where no radio has `tabindex=0` (unanswered toggle cannot be reached by Tab) | UI-02 |
| `slugAriaLabel` | visible `aria-label` that is a lowercase English slug (icon chips in AddLineSheet; any pure-ascii label in `ar`); the brand link `buddget` is ignored | UI-14 |
| `stickyCtaOverlap` | fixed/sticky bottom bar overlaps text content when scrolled to the end; skipped while a sheet is open (the sheet's own overlay is not a page bar) | UI-20 |
| `scrollLockLeak` | body/html still `overflow:hidden` (or fixed) after a sheet closed | scroll-lock regression (ModalShell) |
| `historyBackLeavesFlow` | `history.back()` from review / studio opener leaves `/budget-setup` instead of stepping back | UI-05 |
| `rtlChevron` | `chevron-right` in `ar` with no flip (`rtl:rotate-180`) | UI-11 |
| `numberDir` | `ar`: unit rendered left of its number in a flex row | UI-13 |
| `hOverflow` | horizontal page overflow (also catches long unbroken names at 320) | UI-17 |
| `textClipped` | visible leaf text (not hidden, inert, opacity 0, off-screen or sr-only) with `overflow:hidden` and `scrollWidth > clientWidth` | UI-17 |
| `hitTarget44` | button/link/radio/input under 44x44 after hit-box expansion (same method as `sweep.mjs`) | design system rule |
| `focusInvisible` | one of the first 15 Tab stops is hidden, off-screen or under 2px (skip links excepted) | a11y |
| `focusOrder` | a Tab stop jumps up the page, or runs against the row direction (ltr/rtl); fixed bars are skipped | a11y |
| `ctaKeyboardUnreachable` | the primary CTA (same picker as the walk's click) is enabled but not focused within 40 Tabs (loop, leaves the document, or limit). Only Tab is pressed | a11y |
| `blankPage` | S18 probe renders no text | UI-08 |
| `arabicNotApplied` | `ar` run, but `html[dir]` is not rtl after clicking 'العربية' | i18n |
| `axe` | axe-core violations; a record is flagged on serious/critical | a11y |

## Known limits

- Selectors are English labels from discovery section 7; in `ar` the script falls back to structure (lowest wide button = primary CTA, first content button = first chip). A wrong guess shows as `reachFailed` or `markerMissing`, never as a pass.
- Not covered: S05 (native only), a URL-reachable missing plan (S18 probes only), S06 with income but no goal, `Reveal` for an unfinished plan-limit chooser, UI-03/04/06..10/12/15/16/18/19 (need VoiceOver, native, or manual steps; UI-12 AdjustSheet arrow only if the sheet opens).
- The question-card walk (S10-S12) is generic: first chip / first radio / amount 100 until a sticky bar appears. It records the first card of each control type; S11 understood appears only if the canned answer triggers it; S10 conflict and the S12 slider have their own scenarios.
- The R5 round fixed the original selectors; the scenario code, the Arabic switch, the S16 button labels (Blank/Template/Start empty) and the S18 probes are new and have only been syntax-checked, so expect one tuning pass.
