# R9b: round-5 UI sweep, onboarding and budget builder (round 4 `flows.mjs`)

Runner: cloud `qa-runner`, 2026-11-30. Re-run of R9 (blocked by empty Supabase variables in its runner). Target **https://dev.buddget.app**, never a dev server or build.
Script: `e2e/ui/round4/flows.mjs` from `claude/buddgy-qa-campaign-plan-833337` at `5f021f0`, with the selector and wait fixes in section 5 (commits `c199ca8`, `81728ea` on this branch).
Raw data: `runs/R9b-flows.json` (copy of `e2e/ui/round4/out/flows.json`, 799 records; `shot` paths point at `runs/R9b-ui-evidence/`). Screenshots of flagged records: `runs/R9b-ui-evidence/<vp>-<theme>-<loc>[-<scenario>]-<state>.png` (645 files).

## 0. Pre-checks and safety

| Check | Result |
|---|---|
| Supabase variables | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` all non-empty in this runner (the R9 blocker is gone) |
| Deployed build | `dev` HEAD `7e3fb65b` (same SHA as R5); GitHub deployments for it: Production + Preview (2026-11-29). The dev.buddget.app bundle points at Supabase `tzioppxwsljhlglyducm`, the same project as the runner's env |
| `cleanup.ts --check-mine` before the first run | **0** (ledger 0) |
| Email endpoints (`/auth/v1/{otp,recover,signup,resend,magiclink}`) | **0 hits** in every run (`emailHits: []`); no run exited 2 |
| Synthetic users alive at once | never more than 1: one per variant/scenario, deleted in `finally`; a watch polled `--check-mine` every 90 s through both full runs and never saw more than 1 |
| `/api/budget/ai` | stubbed by the script (`situation` canned per scenario; every other op 503 → engine fallback). No real Gemini call |
| Full run (final) | exit **0**, 15:08-15:53 UTC, 20 variants + 14 scenario users, 799 records, **0 `reachFailed`, 0 `markerMissing`, 0 variant errors** |
| `cleanup.ts --check-mine` at the end | **0** (ledger 94, still on the server 0) |

No STOP condition was hit, so there is no `runs/STOPPED.md`. Every command ran under `timeout -s INT`, so the script's own cleanup ran each time.

One process slip, no safety impact: the first full run (14:03-14:54, exit 0, 786 records, 0 users left) skipped S07-S09 in the four 1440 variants (selector bug, fix 6 below). While diagnosing it, I ran a probe that overwrote that run's `out/flows.json` before I had copied it. I fixed the selector and ran the full matrix again. Every number in this report comes from that second run.

## 1. Headline findings (eye-checked against screenshots unless marked metric-only)

| # | UI id | Finding | Where | Evidence | vs R5 |
|---|---|---|---|---|---|
| F1 | **UI-05** | `history.back()` from the review overview and from the studio opener leaves `/budget-setup` for `/flow` instead of stepping back inside the builder | UI05-review, UI05-studio, all 20 variants | `historyBackLeavesFlow` × 40 (URL check, no shot) | still holds |
| F2 | **UI-01 / UI-17** | Opener example chips run off the right edge in `en`: page scrolls sideways (`379>320`, `379>375`); at 390 the chips still overflow their row. `ar` fits | S09-empty/filled/failed/quota; 320+375 (hOverflow), 320-390 (chipOverflow), light+dark, en | `R9b-ui-evidence/375-light-en-S09-empty.png`, `320-light-en-S09-empty.png` | still holds |
| F3 | **UI-02** | "Is it in the accounts you track here?" Yes/No is a `role=radiogroup` with no radio at `tabindex=0` while unanswered: Tab cannot reach it | S12-amounttoggle-4, every variant where the card shows (14 en + 14 ar incl. slider scenario) | `R9b-ui-evidence/375-light-en-S12-amounttoggle-4.png` | still holds |
| F4 | **UI-14** | AddLineSheet icon chips are labelled with lucide slugs (`shopping-basket`, `utensils-crossed`, `shopping-bag`, `heart-pulse`; in ar also `fuel`, `bus`, `gift`, now `clapperboard`) | S17-addline, 375 en light, 375 ar dark, 1440 en light | `R9b-ui-evidence/375-light-en-S17-addline.png`, `375-dark-ar-S17-addline.png` | still holds |
| F5 | **UI-20** | At 320/375 the review's fixed "Check 2 flagged" bar covers the last segment rows and the floating Buddgy button overlaps the CTA | S15-review / S14-building, 320 (en+ar) and 375 | `R9b-ui-evidence/320-light-en-S15-review.png` | still holds |
| F6 | UI-20 (metric-only) | Opener problem states: scrolled to the end, "Try again" / "Continue without it" overlap the fixed bottom bar at 320-390 | S09-failed/quota/empty, en+ar | `R9b-ui-evidence/320-light-en-S09-failed.png` | still holds (unconfirmed by eye, as in R5) |
| F7 | i18n | Line name "Shopping" stays English on the Arabic segment page (may be engine data). "Buddgy is offline" was **not re-observed**: with income now saved in onboarding, S09-offline lands on the "Here is what I found" card, whose offline banner is Arabic. The string is still hard-coded English at `src/lib/ai/useBuddgyMood.ts:107` | S17-segment 375 ar dark | `R9b-ui-evidence/375-dark-ar-S17-segment.png`, `375-dark-ar-S09-offline.png` | partly holds |
| F8 | design rule 44 px | Same recurring sub-44 targets as R5: header "Budget" / "Profile menu" 36×36 (~120 records each), onboarding chips 40 px tall (country, currency, account type, payday 1/15/25/28), segmented controls 36 px (language, Steady/It varies, Yes/No), sheet "Close" 32×32, cash sheet "Balance today" 25 px wide, desktop sidebar links 151×32 | section 2 | per appendix row | still holds |
| F9 | axe | `color-contrast` (serious) on the Flow setup card eyebrow (`.opacity-90.tracking-[0.08em].uppercase`) and `.bg-white/20` chip, and on the segment page link, **light theme only** | S07-flow, S07-expanded, S17-segment; 375 + 1440 light en | `R9b-ui-evidence/375-light-en-S07-flow.png`, `1440-light-en-S07-expanded.png` | still holds |
| **N1** | copy (P3) | **New.** Conflict step title doubles the punctuation: "What do you take home in a normal month?**:** which is right?" (ar: "كم يصلك صافيًا في شهر عادي؟: أيهما الصحيح؟"). The template appends `: which is right?` to a label that already ends in "?" (`src/lib/i18n/budgetPage/studioCopy.ts:163`, `:278`) | S10-conflict, 375 en light, 375 ar dark, 1440 en light | `R9b-ui-evidence/375-light-en-conflict-S10-conflict.png`, `375-dark-ar-conflict-S10-conflict.png` | new state |
| **N2** | a11y (unconfirmed) | **New.** With the needIncome alert open ("Start from / Add your income under Flow first…"), Tab reaches page controls behind it (skip link, header, sidebar, "Close builder", "Use my data"), all marked `aria-hidden` by the modal. `DialogProvider.tsx:21-23` says the Base UI `AlertDialog` is focus-trapped, so this may be the harness (focus was on "Use my data" when the alert opened). **Needs a manual keyboard check** | S16-needIncome-alert, 375 en light, 375 ar dark, 1440 en light (noincome) | `R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png` | new state |
| **N3** | studio flow (observation) | **New.** The partner-share slider (`partnerSharePct`) is never asked. The opener reading supplies `household: couple, partnerRole: shares` ("I picked up 5 things"), and the walk goes on to build without the follow-up, so the plan uses the silent 50% default. Consistent with **STU-02** (opener answers move the cursor past a module; its follow-ups are not asked). Lead to triage; not separately confirmed here | slider scenario, 320/375/390/430 light, en+ar (8) | `noSliderCard` records; trace in section 4 | new state |
| **N4** | routing (P3) | **New.** S18 probes: no blank page anywhere (UI-08 not reproduced). `/budget-setup?plan=<uuid>` ignores the id and shows the plan overview. `/budget-setup/<uuid>` and `/budget/<uuid>` render "Page not found" but answer **HTTP 200** (soft 404). The `/budget/<uuid>` not-found page has no `h1` (axe `page-has-heading-one`, moderate). `window.__finance` is absent on hosted dev | S18-probe-0..2, S18-missing-0..2, S18-hook; 375 en light, 375 ar dark, 1440 en light | `R9b-ui-evidence/375-light-en-S18-missing-1.png` | new state |

Clean everywhere it was measured: `scrollLockLeak` (0 of 35 sheet/alert closes, now including the needIncome alert), `rtlChevron` (0), `numberDir` (0), `blankPage` (0), `ctaKeyboardUnreachable` (0 of 765 measured records).

## 2. Flagged records by check and UI id

Totals: 799 records, 765 with metrics, **721 flagged**, 20 skipped (S05 × 20). Almost every flag carries `hitTarget44`. 662 records list the 1×1 sr-only skip link in `hitTarget44` (false positive, see 7.3), so the flag count overstates the issues. The per-element lists in the appendix leave the skip link out. Per-record data (state, vp, theme, loc, scenario, `shot`) is in `R9b-flows.json`.

| Check | Records | Distinct | Notes |
|---|---|---|---|
| historyBackLeavesFlow (UI-05) | 40 | 1 | F1. `before /budget-setup → after /flow` in all 20 variants |
| hOverflow (UI-17) | 20 | 2 | F2. `379>320` ×10, `379>375` ×10 |
| chipOverflow (UI-01) | 119 | 13 | F2 opener chips (30 each); payday chip "1" ×80 on S04 (needs an eye check: on screen it reads "1"); S08 chooser at 320 en; S17 "Preview changes" / "Add line" (low) |
| radiogroupNoTabStop (UI-02) | 28 | 2 | F3 |
| slugAriaLabel (UI-14) | 3 | 8 | F4 only; the `buddget` brand-link false positive is gone |
| stickyCtaOverlap (UI-20) | 61 | 32 | Real: F5, F6, S08 chooser "Get out of debt" at 320 (metric-only). Unconfirmed: S17-segment ("Estimate", "3.8%", "Shopping") and S18-missing-0 (the `?plan=` overview, "513 left of 513", "Transport"): same pattern R5 called likely list padding. Sheets are no longer reported |
| textClipped (UI-17) | 4 | 2 | "BANK ACCOUNT" eyebrow on the accounts reveal at 320 en; "المصروفات اليومية" on S15-review at 320 ar. Small, real truncation candidates |
| hitTarget44 (design rule) | 662 | 148 | F8 |
| focusInvisible (a11y) | 3 | 17 | N2 only |
| focusOrder (a11y) | 1 | 1 | S07-expanded 1440 light en: "Bank texts → Check your week…" jumps up 588 px (metric-only; probably the desktop right-column card) |
| ctaKeyboardUnreachable (a11y) | 0 | 0 | the primary CTA is reached by Tab within 40 stops on every measured screen |
| arabicNotApplied (i18n) | 16 | 1 | `lang=ar, dir=ltr` on every ar run. **By design**: the owner confirmed on 2026-11-30 that Arabic onboarding stays LTR (commit `a6003db`, onb-7 A1/A2). Not a defect; the check should expect ltr |
| blankPage (UI-08) | 0 | 0 | N4 |

## 3. axe violations by rule

| Rule | Impact | Records | Nodes | States | Variants |
|---|---|---|---|---|---|
| color-contrast | serious | 5 | 11 | S07-flow, S07-expanded, S17-segment | 375/light/en, 1440/light/en |
| page-has-heading-one | moderate | 3 | 3 | S18-missing-2 (`/budget/<uuid>` not-found) | 375/light/en, 375/dark/ar, 1440/light/en |

No other rule fired in 765 measured records. No critical violations; dark theme had none.

## 4. States skipped or not reached

| State | Status this run |
|---|---|
| S05 Automate | Native only (`isNative`). **Native verification required** (×20) |
| S03 / S04 Reveal | **Now reached.** `S03-reveal` is the accounts reveal ("That's your starting point, Layla", 5,000 EGP), `S04-reveal` the income reveal ("There it is, Layla: your month in one number", 200 EGP a day, Dec 25 payday, 9,000 income: 5,000 / 25 days = 200), `S04-reveal-today` the same with payday today. R5's "not shown" was a harness fault (section 7.3) |
| S03 bank / wallet sheet | Same as R5: no in-sheet type switch, so only the cash sheet is measured; the provider picker is not reached |
| S10 Conflict | **Reached** in 3 variants (scenario `conflict`). The walk picks the first option ("In Buddget", E£ 5,000), so the next card reads "Kept your records E£ 5,000" |
| S12 slider | **Not covered at mobile widths.** The slider scenario never shows the `partnerSharePct` card (N3), and the main walk did not reach the `securityLean` slider this round (it builds first). Trace (375 light en): understood (5 things incl. household and partner role) → save target → what makes saving hard → saved now → tracked toggle → retirement → big events → priorities → `op: build` |
| S16 Build mode | **Reached** in 3 variants (scenario `noincome`). Chooser, Blank (opens the empty builder at once; no "Use my data / Start empty" screen behind Blank, so `S16-blank-empty` is never captured), Template via "New plan" (shows the "Build your plan: Use my data / Start empty" screen, `S16-template`, `S16-build-start`), "Use my data" → needIncome alert (`needIncomeAlertOnUseMyData: true`). Opening Template alone shows no alert (`needIncomeAlert: false`), as the code intends (`PlanFlow.tsx:89-93`) |
| S18 Missing plan | **Probed** in 3 variants (N4). The real `PlanFlow` `!view → null` branch is still not reachable by URL on hosted dev |
| S11, S13, S14, S17 | Reduced variants only (375 en light, 375 ar dark, 1440 en light), by design. S14-building shows the finished review because the stubbed `build` returns at once |
| Not in this script | UI-03/04/06..10/12/15/16/18/19 need VoiceOver, native or manual steps |

## 5. Selector and wait changes in `e2e/ui/round4/flows.mjs`

Only selectors, waits and step driving changed. No metric, guard, matrix, stub or cleanup code was touched.

1. `switchArabic()`: after clicking 'العربية', wait for Arabic text in an `h1`/`h2` instead of `dir=rtl`. Onboarding keeps `dir=ltr` in Arabic by design, so the old wait always timed out (8 s per ar run). The `arabicNotApplied` record is unchanged.
2. S16 Template: once Blank has made a draft, `/budget-setup` shows the plan overview. If "Template" is not on screen, click "New plan" / "خطة جديدة" first.
3. S16 needIncome: the alert is raised by "Use my data" (`PlanFlow.useMyData`), not by opening Template. The step now clicks "Use my data" after `S16-build-start`, captures `S16-needIncome-alert`, closes it, runs a scroll-lock check, and records `needIncomeAlertOnUseMyData` beside the old `needIncomeAlert`.
4. `capture()`: a capture that is not wanted for the variant still waits for its marker (15 s, then 700 ms), as a wanted one does. Before, it returned at once and the scenarios raced ahead of the screens. The repeated-card skip `S12x` keeps the old no-wait behaviour.
5. `cta()`: park the pointer at (1,1) and wait 300 ms before picking the primary CTA. The ghost secondaries ("I'll add balances later", "I don't have regular income") sit where the previous screen's CTA was clicked, so the hovered ghost had a background and `markCta` picked it as the "filled" primary. The walk then skipped both reveals and the Income step, and onboarding saved **no income** (store: `incomeSources: []`; Flow: "Step 2 of 4 Income and payday"). That is also why the conflict step never appeared.
6. S04 Back: `getByRole('button', { name: /^(Back|رجوع)$/ })` instead of the first visible button. At 1440 the first visible button is the header's profile menu, so the walk stayed on the income reveal and never left onboarding (S07-S09 were lost at 1440 in the first full run).

## 6. Synthetic users

| Run | Users created | Alive at once | Left after |
|---|---|---|---|
| Smokes (Arabic, noincome, conflict, slider, S18, S08/S09, 1440 check) and diagnosis probes (temporary copies of the script with the same guards; deleted, not committed) | 26 | 1 | 0 |
| Full matrix, first run (superseded) | 34 | 1 | 0 |
| **Full matrix, final** | **34** | 1 | **0** |

All of them were `qa-e2e-ui-*@buddget-qa.test`, made by the admin API (`email_confirm: true`) and signed in by API cookie. No password was typed into the hosted page. Ledger `e2e/.qa-users.local.txt`: 94 entries. Final `cleanup.ts --check-mine`: **ledger 94, still on the server 0**.

## 7. Diff versus R5

### 7.1 New coverage

| Area | R5 | R9b |
|---|---|---|
| Arabic onboarding (S01-S06 in ar) | not covered: English copy under an Arabic locale | **covered**: copy is Arabic from Step 1 to Step 6 (`R9b-ui-evidence/375-dark-ar-S01-empty.png`, `375-dark-ar-S04-reveal.png`); layout LTR by design; 0 `rtlChevron`, 0 `numberDir` |
| S10 conflict | not reached | reached, 3 variants; N1 |
| S16 build mode (no income) | skipped | reached, 3 variants; N2 |
| S18 missing plan | skipped | probed, 3 variants; N4 |
| Mobile slider | only at 1440 | scenario ran in 8 variants, but the card never shows (N3): **still not covered** |
| Focus checks (`focusInvisible`, `focusOrder`, `ctaKeyboardUnreachable`) | not in the script | 765 records: CTA always reachable, 1 order jump (metric-only), N2 |
| S03 / S04 reveals | mislabeled (held Income / Step 6) | real reveal screens |

### 7.2 Earlier findings that still hold

F1, F2, F3, F4, F5, F6 (metric-only), F8 and F9 hold unchanged. F7 holds in part: "Shopping" in ar, and the English "Buddgy is offline" string in code (not re-observed on screen). Contrast still fails in light theme only.

### 7.3 False positives that are gone, and harness faults corrected

| R5 item | R9b |
|---|---|
| `slugAriaLabel` on the `buddget` brand link (164 records) | **gone** (0) |
| `textClipped` on the hidden Step 1 heading "Hi, I'm Buddgy…" (319 records) | **gone** (0) |
| `stickyCtaOverlap` inside open sheets (S13-known, S17-adjust/line/addline) | **gone** (0) |
| `chipOverflow` on payday "1" in S03-reveal | gone from S03 (that record is now the accounts reveal); **still** 80 records on the S04 income step, needs an eye check |
| `hitTarget44` on the 1×1 sr-only skip link | **still present** (662 records); the focus checks exempt it, `hitTarget44` does not |
| "S03/S04 reveal not shown in this flow" | **harness fault**, now fixed (5.5): the R5 walk clicked the hovered ghost buttons, so it skipped the reveals and, most likely, Income. R5's studio states then ran for accounts with no onboarding income (the opener reading supplied it) |
| S17-segment `stickyCtaOverlap` | still flagged, still unconfirmed |

## Final labels

- **Automated verification**: none. This is a UI sweep with no assertions; results are metrics plus eye checks.
- **Manual verification required**: F1-F9, N1, N4 (owner check of the screenshots); N2 (keyboard check of the needIncome alert); F6 and the S17-segment / S18-missing-0 overlaps (scroll to the end by hand); payday "1" chip.
- **Native verification required**: S05 Automate; UI-03/04/06..10/12/15/16/18/19.
- **Blocked**: mobile slider metrics (N3: the card is not reachable with the scenario's opener reading, and the stub was not changed); a URL-reachable missing plan (S18).

## Appendix: per-element listing (final full run)

Shot paths are relative to `runs/`. Each row: element | records | states | variants | example screenshot. The skip link is left out of `hitTarget44`.

<details><summary>Expand</summary>

#### arabicNotApplied: 1 distinct, 16 records
- {"lang": "ar", "dir": "ltr"} | 16 rec | states S01-locale | 16 variants: 1440/dark/ar 1440/light/ar 320/dark/ar 320/light/ar 320/light/ar/slider 375/dark/ar 375/dark/ar/conflict 375/dark/ar/noincome 375/light/ar 375/light/ar/slider 390/dark/ar 390/light/ar 390/light/ar/slider 430/dark/ar 430/light/ar 430/light/ar/slider | -

#### chipOverflow: 13 distinct, 119 records
- 1 | 80 rec | states S04-day0 S04-day45 S04-empty S04-filled | 20 variants: 1440/dark/ar 1440/dark/en 1440/light/ar 1440/light/en 320/dark/ar 320/dark/en 320/light/ar 320/light/en 375/dark/ar 375/dark/en 375/light/ar 375/light/en 390/dark/ar 390/dark/en 390/light/ar 390/light/en 430/dark/ar 430/dark/en 430/light/ar 430/light/en | R9b-R9b-ui-evidence/320-light-en-S04-empty.png
- I work for a company, rent a flat, no debts | 30 rec | states S09-empty S09-failed S09-filled S09-quota | 6 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- Freelancer, income changes a lot, I live with family | 30 rec | states S09-empty S09-failed S09-filled S09-quota | 6 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- I own my home, owe a card, want to save | 30 rec | states S09-empty S09-failed S09-filled S09-quota | 6 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- Blank | 2 rec | states S08-chooser | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- Template | 2 rec | states S08-chooser | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- Copy a plan | 2 rec | states S08-chooser | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- Preview changes | 2 rec | states S17-adjust | 2 variants: 1440/light/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-adjust.png
- Add line | 2 rec | states S17-addline | 2 variants: 1440/light/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-addline.png
- Add an expense | 1 rec | states S07-flow | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S07-flow.png
- Bank texts | 1 rec | states S07-flow | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S07-flow.png
- معاينة التغييرات | 1 rec | states S17-adjust | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-adjust.png
- إضافة بند | 1 rec | states S17-addline | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-addline.png

#### focusInvisible: 17 distinct, 3 records
- Skip to main content (171x44 hidden) | 2 rec | states S16-needIncome-alert | 2 variants: 1440/light/en/noincome 375/light/en/noincome | R9b-R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png
- buddget home (101x44 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/light/en/noincome | R9b-R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png
- Budget (36x36 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/light/en/noincome | R9b-R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png
- Profile menu. 1 thing needs you (36x36 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/light/en/noincome | R9b-R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png
- Close builder (44x44 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/light/en/noincome | R9b-R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png
- Use my data (309x48 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/light/en/noincome | R9b-R9b-ui-evidence/375-light-en-noincome-S16-needIncome-alert.png
- تخطّي إلى المحتوى الرئيسي (177x44 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/dark/ar/noincome | R9b-R9b-ui-evidence/375-dark-ar-noincome-S16-needIncome-alert.png
- الصفحة الرئيسية لبدجت (101x44 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/dark/ar/noincome | R9b-R9b-ui-evidence/375-dark-ar-noincome-S16-needIncome-alert.png
- الميزانية (36x36 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/dark/ar/noincome | R9b-R9b-ui-evidence/375-dark-ar-noincome-S16-needIncome-alert.png
- قائمة الملف الشخصي. أمر واحد بحاجة إليك (36x36 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/dark/ar/noincome | R9b-R9b-ui-evidence/375-dark-ar-noincome-S16-needIncome-alert.png
- إغلاق المنشئ (44x44 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/dark/ar/noincome | R9b-R9b-ui-evidence/375-dark-ar-noincome-S16-needIncome-alert.png
- استخدم بياناتي (309x48 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 375/dark/ar/noincome | R9b-R9b-ui-evidence/375-dark-ar-noincome-S16-needIncome-alert.png
- buddget home (143x24 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-noincome-S16-needIncome-alert.png
- Flow (151x32 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-noincome-S16-needIncome-alert.png
- Budget (151x32 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-noincome-S16-needIncome-alert.png
- Accounts (151x32 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-noincome-S16-needIncome-alert.png
- Savings (151x32 hidden) | 1 rec | states S16-needIncome-alert | 1 variants: 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-noincome-S16-needIncome-alert.png

#### focusOrder: 1 distinct, 1 records
- Bank texts -> Check your week A minute to keep your st (up 588px) | 1 rec | states S07-expanded | 1 variants: 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S07-expanded.png

#### hOverflow: 2 distinct, 20 records
- 379>320 | 10 rec | states S09-empty S09-failed S09-filled S09-quota | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- 379>375 | 10 rec | states S09-empty S09-failed S09-filled S09-quota | 2 variants: 375/dark/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S09-empty.png

#### historyBackLeavesFlow: 1 distinct, 40 records
- {"before": "/budget-setup", "after": "/flow", "screenChanged": true} | 40 rec | states UI05-review UI05-studio | 20 variants: 1440/dark/ar 1440/dark/en 1440/light/ar 1440/light/en 320/dark/ar 320/dark/en 320/light/ar 320/light/en 375/dark/ar 375/dark/en 375/light/ar 375/light/en 390/dark/ar 390/dark/en 390/light/ar 390/light/en 430/dark/ar 430/dark/en 430/light/ar 430/light/en | -

#### hitTarget44: 148 distinct, 662 records
- قائمة الملف الشخصي. أمر واحد بحاجة إليك 36x36->47x43 | 127 rec | states S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 14 variants: 320/dark/ar 320/light/ar 320/light/ar/slider 375/dark/ar 375/dark/ar/conflict 375/dark/ar/noincome 375/light/ar 375/light/ar/slider 390/dark/ar 390/light/ar 390/light/ar/slider 430/dark/ar 430/light/ar 430/light/ar/slider | R9b-R9b-ui-evidence/320-light-ar-S08-chooser.png
- Profile menu. 1 thing needs you 36x36->47x43 | 123 rec | states S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 14 variants: 320/dark/en 320/light/en 320/light/en/slider 375/dark/en 375/light/en 375/light/en/conflict 375/light/en/noincome 375/light/en/slider 390/dark/en 390/light/en 390/light/en/slider 430/dark/en 430/light/en 430/light/en/slider | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- Budget 36x36->47x43 | 121 rec | states S07-flow S08-chooser S09-empty S09-failed S09-filled S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 14 variants: 320/dark/en 320/light/en 320/light/en/slider 375/dark/en 375/light/en 375/light/en/conflict 375/light/en/noincome 375/light/en/slider 390/dark/en 390/light/en 390/light/en/slider 430/dark/en 430/light/en 430/light/en/slider | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- الميزانية 36x36->47x43 | 121 rec | states S07-flow S08-chooser S09-empty S09-failed S09-filled S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 14 variants: 320/dark/ar 320/light/ar 320/light/ar/slider 375/dark/ar 375/dark/ar/conflict 375/dark/ar/noincome 375/light/ar 375/light/ar/slider 390/dark/ar 390/light/ar 390/light/ar/slider 430/dark/ar 430/light/ar 430/light/ar/slider | R9b-R9b-ui-evidence/320-light-ar-S08-chooser.png
- Flow 151x32->175x35 | 74 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S06-handoff S06-noincome-handoff S07-expanded S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 4 variants: 1440/dark/en 1440/light/en 1440/light/en/conflict 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-S01-empty.png
- Budget 151x32->175x39 | 74 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S06-handoff S06-noincome-handoff S07-expanded S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 4 variants: 1440/dark/en 1440/light/en 1440/light/en/conflict 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-S01-empty.png
- Accounts 151x32->175x39 | 74 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S06-handoff S06-noincome-handoff S07-expanded S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 4 variants: 1440/dark/en 1440/light/en 1440/light/en/conflict 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-S01-empty.png
- Savings 151x32->175x39 | 74 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S06-handoff S06-noincome-handoff S07-expanded S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 4 variants: 1440/dark/en 1440/light/en 1440/light/en/conflict 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-S01-empty.png
- Debts 151x32->175x39 | 74 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S06-handoff S06-noincome-handoff S07-expanded S07-flow S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S10-conflict S10-other-1 S11-understood S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-chips-5 S12-chips-6 S12-multi-2 S12-multi-7 S12-multi-8 S14-building S15-review S16-blank-start S16-build-start S16-chooser S16-template S17-segment S18-missing-0 S18-missing-1 S18-missing-2 | 4 variants: 1440/dark/en 1440/light/en 1440/light/en/conflict 1440/light/en/noincome | R9b-R9b-ui-evidence/1440-light-en-S01-empty.png
- المعاملات 151x32->175x35 | 54 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-multi-2 S15-review | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S01-empty.png
- الميزانية 151x32->175x39 | 54 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-multi-2 S15-review | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S01-empty.png
- الحسابات 151x32->175x39 | 54 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-multi-2 S15-review | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S01-empty.png
- المدخرات 151x32->175x39 | 54 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-multi-2 S15-review | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S01-empty.png
- الديون 151x32->175x39 | 54 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-day0 S04-day45 S04-empty S04-filled S04-reveal S04-reveal-today S08-chooser S09-empty S09-failed S09-filled S09-offline S09-quota S12-amount-3 S12-amounttoggle-4 S12-chips-1 S12-multi-2 S15-review | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S01-empty.png
- Egypt 66x40->66x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S01-empty.png
- UAE 56x40->56x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S01-empty.png
- Saudi Arabia 108x40->108x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S01-empty.png
- Other 66x40->66x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S01-empty.png
- 1 36x40->45x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S04-empty.png
- 15 44x40->44x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S04-empty.png
- 25 47x40->47x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S04-empty.png
- 28 47x40->47x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S04-empty.png
- مصر 52x40->52x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S01-empty.png
- الإمارات 68x40->68x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S01-empty.png
- السعودية 77x40->77x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S01-empty.png
- أخرى 57x40->57x43 | 32 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S01-empty.png
- 1 38x40->45x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S04-empty.png
- 15 46x40->46x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S04-empty.png
- 25 46x40->46x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S04-empty.png
- 28 46x40->46x43 | 32 rec | states S04-day0 S04-day45 S04-empty S04-filled | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S04-empty.png
- أعمل في شركة، أستأجر شقة، بلا ديون 233x40->233x43 | 30 rec | states S09-empty S09-failed S09-filled S09-quota | 6 variants: 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/375-light-ar-S09-empty.png
- أملك منزلي، عليّ بطاقة، وأريد الادخار 234x40->234x43 | 30 rec | states S09-empty S09-failed S09-filled S09-quota | 6 variants: 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/375-light-ar-S09-empty.png
- عمل حر، دخلي يتغير كثيرًا، أعيش مع العائ 265x40->265x43 | 20 rec | states S09-empty S09-failed S09-filled S09-quota | 4 variants: 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/390-light-ar-S09-empty.png
- Cash 84x40->84x43 | 16 rec | states S03-empty S03-list | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-empty.png
- Bank account 138x40->138x43 | 16 rec | states S03-empty S03-list | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-empty.png
- Wallet 92x40->92x43 | 16 rec | states S03-empty S03-list | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-empty.png
- نقد 69x40->69x43 | 16 rec | states S03-empty S03-list | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-empty.png
- حساب بنكي 112x40->112x43 | 16 rec | states S03-empty S03-list | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-empty.png
- محفظة 89x40->89x43 | 16 rec | states S03-empty S03-list | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-empty.png
- العربية 135x36->135x43 | 12 rec | states S01-empty S01-filled S01-longname40 | 4 variants: 320/dark/ar 320/dark/en 320/light/ar 320/light/en | R9b-R9b-ui-evidence/320-light-en-S01-empty.png
- العربية 163x36->163x43 | 12 rec | states S01-empty S01-filled S01-longname40 | 4 variants: 375/dark/ar 375/dark/en 375/light/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S01-empty.png
- العربية 170x36->170x43 | 12 rec | states S01-empty S01-filled S01-longname40 | 4 variants: 390/dark/ar 390/dark/en 390/light/ar 390/light/en | R9b-R9b-ui-evidence/390-light-en-S01-empty.png
- العربية 190x36->190x43 | 12 rec | states S01-empty S01-filled S01-longname40 | 4 variants: 430/dark/ar 430/dark/en 430/light/ar 430/light/en | R9b-R9b-ui-evidence/430-light-en-S01-empty.png
- I work for a company, rent a flat, no de 309x40->309x43 | 10 rec | states S09-empty S09-failed S09-filled S09-quota | 2 variants: 430/dark/en 430/light/en | R9b-R9b-ui-evidence/430-light-en-S09-empty.png
- I own my home, owe a card, want to save 303x40->303x43 | 10 rec | states S09-empty S09-failed S09-filled S09-quota | 2 variants: 430/dark/en 430/light/en | R9b-R9b-ui-evidence/430-light-en-S09-empty.png
- Close 32x32->43x43 | 9 rec | states S03-sheet-cash S17-line | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-sheet-cash.png
- إغلاق 32x32->43x43 | 9 rec | states S03-sheet-cash S17-line | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-sheet-cash.png
- Cash 84x40->84x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-sheet-cash.png
- Bank account 138x40->138x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-sheet-cash.png
- Wallet 92x40->92x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-sheet-cash.png
- Balance today 25x40->30x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/320-light-en-S03-sheet-cash.png
- Steady 135x36->135x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S04-empty.png
- USD 56x40->56x43 | 8 rec | states S01-other-currency | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S01-other-currency.png
- نقد 69x40->69x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-sheet-cash.png
- حساب بنكي 112x40->112x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-sheet-cash.png
- محفظة 89x40->89x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-sheet-cash.png
- الرصيد اليوم 25x40->30x40 | 8 rec | states S03-sheet-cash | 8 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/320-light-ar-S03-sheet-cash.png
- ثابت 135x36->135x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S04-empty.png
- Steady 163x36->163x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 375/dark/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S04-empty.png
- ثابت 163x36->163x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 375/dark/ar 375/light/ar | R9b-R9b-ui-evidence/375-light-ar-S04-empty.png
- Steady 170x36->170x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 390/dark/en 390/light/en | R9b-R9b-ui-evidence/390-light-en-S04-empty.png
- ثابت 170x36->170x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 390/dark/ar 390/light/ar | R9b-R9b-ui-evidence/390-light-ar-S04-empty.png
- Steady 190x36->190x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 430/dark/en 430/light/en | R9b-R9b-ui-evidence/430-light-en-S04-empty.png
- ثابت 190x36->190x43 | 8 rec | states S04-day0 S04-day45 S04-empty S04-filled | 2 variants: 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/430-light-ar-S04-empty.png
- Budget 36x36->36x39 | 6 rec | states S09-offline | 6 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en | R9b-R9b-ui-evidence/320-light-en-S09-offline.png
- USD 57x40->57x43 | 6 rec | states S01-other-currency | 6 variants: 375/dark/en 375/light/en 390/dark/en 390/light/en 430/dark/en 430/light/en | R9b-R9b-ui-evidence/375-light-en-S01-other-currency.png
- buddget home 143x24->143x24 | 6 rec | states S03-sheet-cash S13-known S17-addline S17-adjust S17-line | 2 variants: 1440/dark/en 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S03-sheet-cash.png
- Flow 151x32->151x32 | 6 rec | states S03-sheet-cash S13-known S17-addline S17-adjust S17-line | 2 variants: 1440/dark/en 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S03-sheet-cash.png
- Budget 151x32->151x32 | 6 rec | states S03-sheet-cash S13-known S17-addline S17-adjust S17-line | 2 variants: 1440/dark/en 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S03-sheet-cash.png
- Accounts 151x32->151x32 | 6 rec | states S03-sheet-cash S13-known S17-addline S17-adjust S17-line | 2 variants: 1440/dark/en 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S03-sheet-cash.png
- Savings 151x32->151x32 | 6 rec | states S03-sheet-cash S13-known S17-addline S17-adjust S17-line | 2 variants: 1440/dark/en 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S03-sheet-cash.png
- I work for a company, rent a flat, no de 309x40->309x40 | 4 rec | states S09-empty S09-filled | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- Freelancer, income changes a lot, I live 363x40->363x40 | 4 rec | states S09-empty S09-filled | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- I own my home, owe a card, want to save 303x40->303x40 | 4 rec | states S09-empty S09-filled | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-empty.png
- عمل حر، دخلي يتغير كثيرًا، أعيش مع العائ 265x40->265x40 | 4 rec | states S09-empty S09-filled | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-empty.png
- أملك منزلي، عليّ بطاقة، وأريد الادخار 234x40->234x40 | 4 rec | states S09-empty S09-filled | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-empty.png
- Budget 36x36->36x36 | 4 rec | states S13-known S17-addline S17-adjust S17-line | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S13-known.png
- Profile menu. 1 thing needs you 36x36->36x36 | 4 rec | states S13-known S17-addline S17-adjust S17-line | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S13-known.png
- الميزانية 36x36->43x39 | 4 rec | states S09-offline | 4 variants: 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar | R9b-R9b-ui-evidence/375-light-ar-S09-offline.png
- الميزانية 36x36->36x36 | 4 rec | states S13-known S17-addline S17-adjust S17-line | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S13-known.png
- قائمة الملف الشخصي. أمر واحد بحاجة إليك 36x36->36x36 | 4 rec | states S13-known S17-addline S17-adjust S17-line | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S13-known.png
- Yes 139x36->139x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 320/dark/en 320/light/en 320/light/en/slider | R9b-R9b-ui-evidence/320-light-en-S12-amounttoggle-4.png
- No 139x36->139x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 320/dark/en 320/light/en 320/light/en/slider | R9b-R9b-ui-evidence/320-light-en-S12-amounttoggle-4.png
- نعم 139x36->139x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 320/dark/ar 320/light/ar 320/light/ar/slider | R9b-R9b-ui-evidence/320-light-ar-S12-amounttoggle-4.png
- لا 139x36->139x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 320/dark/ar 320/light/ar 320/light/ar/slider | R9b-R9b-ui-evidence/320-light-ar-S12-amounttoggle-4.png
- Close 32x32->43x44 | 3 rec | states S13-known S17-addline S17-adjust | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S13-known.png
- Yes 167x36->167x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 375/dark/en 375/light/en 375/light/en/slider | R9b-R9b-ui-evidence/375-light-en-S12-amounttoggle-4.png
- No 167x36->167x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 375/dark/en 375/light/en 375/light/en/slider | R9b-R9b-ui-evidence/375-light-en-S12-amounttoggle-4.png
- نعم 167x36->167x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 375/dark/ar 375/light/ar 375/light/ar/slider | R9b-R9b-ui-evidence/375-light-ar-S12-amounttoggle-4.png
- لا 167x36->167x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 375/dark/ar 375/light/ar 375/light/ar/slider | R9b-R9b-ui-evidence/375-light-ar-S12-amounttoggle-4.png
- إغلاق 32x32->43x44 | 3 rec | states S13-known S17-addline S17-adjust | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S13-known.png
- Yes 174x36->174x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 390/dark/en 390/light/en 390/light/en/slider | R9b-R9b-ui-evidence/390-light-en-S12-amounttoggle-4.png
- No 174x36->174x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 390/dark/en 390/light/en 390/light/en/slider | R9b-R9b-ui-evidence/390-light-en-S12-amounttoggle-4.png
- نعم 174x36->174x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 390/dark/ar 390/light/ar 390/light/ar/slider | R9b-R9b-ui-evidence/390-light-ar-S12-amounttoggle-4.png
- لا 174x36->174x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 390/dark/ar 390/light/ar 390/light/ar/slider | R9b-R9b-ui-evidence/390-light-ar-S12-amounttoggle-4.png
- Yes 194x36->194x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 430/dark/en 430/light/en 430/light/en/slider | R9b-R9b-ui-evidence/430-light-en-S12-amounttoggle-4.png
- No 194x36->194x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 430/dark/en 430/light/en 430/light/en/slider | R9b-R9b-ui-evidence/430-light-en-S12-amounttoggle-4.png
- نعم 194x36->194x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 430/dark/ar 430/light/ar 430/light/ar/slider | R9b-R9b-ui-evidence/430-light-ar-S12-amounttoggle-4.png
- لا 194x36->194x43 | 3 rec | states S12-amounttoggle-4 | 3 variants: 430/dark/ar 430/light/ar 430/light/ar/slider | R9b-R9b-ui-evidence/430-light-ar-S12-amounttoggle-4.png
- USD 57x40->57x42 | 2 rec | states S01-other-currency | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S01-other-currency.png
- Profile menu. 1 thing needs you 36x36->39x39 | 2 rec | states S09-offline | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-offline.png
- Right 122x36->122x43 | 2 rec | states S09-offline | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-offline.png
- Not right 122x36->122x43 | 2 rec | states S09-offline | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S09-offline.png
- الميزانية 36x36->36x39 | 2 rec | states S09-offline | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-offline.png
- قائمة الملف الشخصي. أمر واحد بحاجة إليك 36x36->39x43 | 2 rec | states S09-offline | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-offline.png
- صحيح 122x36->122x43 | 2 rec | states S09-offline | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-offline.png
- غير صحيح 122x36->122x43 | 2 rec | states S09-offline | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-offline.png
- Profile menu. 1 thing needs you 36x36->39x43 | 2 rec | states S09-offline | 2 variants: 375/dark/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S09-offline.png
- Right 150x36->150x43 | 2 rec | states S09-offline | 2 variants: 375/dark/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S09-offline.png
- Not right 150x36->150x43 | 2 rec | states S09-offline | 2 variants: 375/dark/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S09-offline.png
- صحيح 150x36->150x43 | 2 rec | states S09-offline | 2 variants: 375/dark/ar 375/light/ar | R9b-R9b-ui-evidence/375-light-ar-S09-offline.png
- غير صحيح 150x36->150x43 | 2 rec | states S09-offline | 2 variants: 375/dark/ar 375/light/ar | R9b-R9b-ui-evidence/375-light-ar-S09-offline.png
- Profile menu. 1 thing needs you 36x36->42x43 | 2 rec | states S09-offline | 2 variants: 390/dark/en 390/light/en | R9b-R9b-ui-evidence/390-light-en-S09-offline.png
- Right 157x36->157x43 | 2 rec | states S09-offline | 2 variants: 390/dark/en 390/light/en | R9b-R9b-ui-evidence/390-light-en-S09-offline.png
- Not right 157x36->157x43 | 2 rec | states S09-offline | 2 variants: 390/dark/en 390/light/en | R9b-R9b-ui-evidence/390-light-en-S09-offline.png
- صحيح 157x36->157x43 | 2 rec | states S09-offline | 2 variants: 390/dark/ar 390/light/ar | R9b-R9b-ui-evidence/390-light-ar-S09-offline.png
- غير صحيح 157x36->157x43 | 2 rec | states S09-offline | 2 variants: 390/dark/ar 390/light/ar | R9b-R9b-ui-evidence/390-light-ar-S09-offline.png
- Budget 36x36->43x39 | 2 rec | states S09-offline | 2 variants: 430/dark/en 430/light/en | R9b-R9b-ui-evidence/430-light-en-S09-offline.png
- Right 177x36->177x43 | 2 rec | states S09-offline | 2 variants: 430/dark/en 430/light/en | R9b-R9b-ui-evidence/430-light-en-S09-offline.png
- Not right 177x36->177x43 | 2 rec | states S09-offline | 2 variants: 430/dark/en 430/light/en | R9b-R9b-ui-evidence/430-light-en-S09-offline.png
- الميزانية 36x36->43x43 | 2 rec | states S09-offline | 2 variants: 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/430-light-ar-S09-offline.png
- صحيح 177x36->177x43 | 2 rec | states S09-offline | 2 variants: 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/430-light-ar-S09-offline.png
- غير صحيح 177x36->177x43 | 2 rec | states S09-offline | 2 variants: 430/dark/ar 430/light/ar | R9b-R9b-ui-evidence/430-light-ar-S09-offline.png
- الصفحة الرئيسية لبدجت 143x24->143x24 | 2 rec | states S03-sheet-cash | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S03-sheet-cash.png
- المعاملات 151x32->151x32 | 2 rec | states S03-sheet-cash | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S03-sheet-cash.png
- الميزانية 151x32->151x32 | 2 rec | states S03-sheet-cash | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S03-sheet-cash.png
- الحسابات 151x32->151x32 | 2 rec | states S03-sheet-cash | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S03-sheet-cash.png
- المدخرات 151x32->151x32 | 2 rec | states S03-sheet-cash | 2 variants: 1440/dark/ar 1440/light/ar | R9b-R9b-ui-evidence/1440-light-ar-S03-sheet-cash.png
- All 93x36->93x43 | 1 rec | states S07-flow | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S07-flow.png
- In 93x36->93x43 | 1 rec | states S07-flow | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S07-flow.png
- Out 93x36->93x43 | 1 rec | states S07-flow | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S07-flow.png
- Spend less on dining 181x40->181x43 | 1 rec | states S17-adjust | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-adjust.png
- Add 500 to savings 174x40->174x43 | 1 rec | states S17-adjust | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-adjust.png
- Delete line 32x32->43x43 | 1 rec | states S17-line | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-line.png
- Monthly amount 109x40->109x40 | 1 rec | states S17-line | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-line.png
- Essential 44x24->65x41 | 1 rec | states S17-addline | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-addline.png
- Month 167x36->167x43 | 1 rec | states S18-missing-0 | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S18-missing-0.png
- Plan 167x36->167x43 | 1 rec | states S18-missing-0 | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S18-missing-0.png
- الكل 93x36->93x43 | 1 rec | states S07-flow | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S07-flow.png
- وارد 93x36->93x43 | 1 rec | states S07-flow | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S07-flow.png
- صادر 93x36->93x43 | 1 rec | states S07-flow | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S07-flow.png
- قلل المطاعم 118x40->118x43 | 1 rec | states S17-adjust | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-adjust.png
- أضف 500 للادخار 144x40->144x43 | 1 rec | states S17-adjust | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-adjust.png
- حذف البند 32x32->43x43 | 1 rec | states S17-line | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-line.png
- المبلغ الشهري 109x40->109x40 | 1 rec | states S17-line | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-line.png
- أساسي 44x24->65x41 | 1 rec | states S17-addline | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-addline.png
- الشهر 167x36->167x43 | 1 rec | states S18-missing-0 | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S18-missing-0.png
- الخطة 167x36->167x43 | 1 rec | states S18-missing-0 | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S18-missing-0.png

#### radiogroupNoTabStop: 2 distinct, 28 records
- Is it in the accounts you track here? | 14 rec | states S12-amounttoggle-4 | 14 variants: 1440/dark/en 1440/light/en 320/dark/en 320/light/en 320/light/en/slider 375/dark/en 375/light/en 375/light/en/slider 390/dark/en 390/light/en 390/light/en/slider 430/dark/en 430/light/en 430/light/en/slider | R9b-R9b-ui-evidence/320-light-en-S12-amounttoggle-4.png
- هل هو في الحسابات التي تتابعها هنا؟ | 14 rec | states S12-amounttoggle-4 | 14 variants: 1440/dark/ar 1440/light/ar 320/dark/ar 320/light/ar 320/light/ar/slider 375/dark/ar 375/light/ar 375/light/ar/slider 390/dark/ar 390/light/ar 390/light/ar/slider 430/dark/ar 430/light/ar 430/light/ar/slider | R9b-R9b-ui-evidence/320-light-ar-S12-amounttoggle-4.png

#### slugAriaLabel: 8 distinct, 3 records
- shopping-basket | 3 rec | states S17-addline | 3 variants: 1440/light/en 375/dark/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-addline.png
- utensils-crossed | 3 rec | states S17-addline | 3 variants: 1440/light/en 375/dark/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-addline.png
- shopping-bag | 3 rec | states S17-addline | 3 variants: 1440/light/en 375/dark/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-addline.png
- heart-pulse | 3 rec | states S17-addline | 3 variants: 1440/light/en 375/dark/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-addline.png
- fuel | 1 rec | states S17-addline | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-addline.png
- bus | 1 rec | states S17-addline | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-addline.png
- gift | 1 rec | states S17-addline | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-addline.png
- clapperboard | 1 rec | states S17-addline | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-addline.png

#### stickyCtaOverlap: 32 distinct, 61 records
- Continue without it | 18 rec | states S09-empty S09-failed S09-quota | 6 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en 390/dark/en 390/light/en | R9b-R9b-ui-evidence/320-light-en-S09-failed.png
- تابع بدونه | 18 rec | states S09-empty S09-failed S09-quota | 6 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar 390/dark/ar 390/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-failed.png
- Continue | 16 rec | states S09-empty S09-offline S09-quota S12-amounttoggle-4 | 7 variants: 320/dark/en 320/light/en 320/light/en/slider 375/dark/en 375/light/en 390/dark/en 390/light/en | R9b-R9b-ui-evidence/320-light-en-S09-quota.png
- متابعة | 8 rec | states S09-empty S09-quota | 4 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar | R9b-R9b-ui-evidence/320-light-ar-S09-quota.png
- Nothing planned | 7 rec | states S14-building S15-review | 4 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en | R9b-R9b-ui-evidence/320-light-en-S15-review.png
- 0 EGP | 7 rec | states S14-building S15-review | 6 variants: 320/dark/ar 320/dark/en 320/light/ar 320/light/en 375/dark/en 375/light/en | R9b-R9b-ui-evidence/320-light-en-S15-review.png
- لا شيء مخطط | 5 rec | states S14-building S15-review | 4 variants: 320/dark/ar 320/light/ar 375/dark/ar 375/light/ar | R9b-R9b-ui-evidence/320-light-ar-S15-review.png
- Try again | 4 rec | states S09-failed | 4 variants: 320/dark/en 320/light/en 375/dark/en 375/light/en | R9b-R9b-ui-evidence/320-light-en-S09-failed.png
- Grow & give | 3 rec | states S14-building S15-review | 2 variants: 375/dark/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S14-building.png
- Estimate | 3 rec | states S17-segment | 2 variants: 1440/light/en 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-segment.png
- Get out of debt | 2 rec | states S08-chooser | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- Pay off cards and loans in the smartest  | 2 rec | states S08-chooser | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S08-chooser.png
- Debts | 2 rec | states S15-review | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S15-review.png
- سدّد البطاقات والقروض بأذكى ترتيب. | 2 rec | states S08-chooser | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S08-chooser.png
- الديون | 2 rec | states S15-review | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S15-review.png
- المصروفات اليومية | 2 rec | states S15-review | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S15-review.png
- Shopping | 2 rec | states S17-segment | 2 variants: 375/dark/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-segment.png
- EGP | 2 rec | states S18-missing-0 | 2 variants: 375/dark/ar 375/light/en | R9b-R9b-ui-evidence/375-light-en-S18-missing-0.png
- حاول مجددًا | 2 rec | states S09-failed | 2 variants: 375/dark/ar 375/light/ar | R9b-R9b-ui-evidence/375-light-ar-S09-failed.png
- Bank texts | 1 rec | states S07-flow | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S07-flow.png
- 3.8% | 1 rec | states S17-segment | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S17-segment.png
- Transport | 1 rec | states S18-missing-0 | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S18-missing-0.png
- 513 left of 513 | 1 rec | states S18-missing-0 | 1 variants: 375/light/en | R9b-R9b-ui-evidence/375-light-en-S18-missing-0.png
- رسائل البنك | 1 rec | states S07-flow | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S07-flow.png
- تقديري | 1 rec | states S17-segment | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-segment.png
- 641 EGP | 1 rec | states S17-segment | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-segment.png
- 7.1% | 1 rec | states S17-segment | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S17-segment.png
- باقي 513 من 513 | 1 rec | states S18-missing-0 | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S18-missing-0.png
- صحة | 1 rec | states S18-missing-0 | 1 variants: 375/dark/ar | R9b-R9b-ui-evidence/375-dark-ar-S18-missing-0.png
- Other | 1 rec | states S17-segment | 1 variants: 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S17-segment.png
- 128 EGP | 1 rec | states S17-segment | 1 variants: 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S17-segment.png
- 1.4% | 1 rec | states S17-segment | 1 variants: 1440/light/en | R9b-R9b-ui-evidence/1440-light-en-S17-segment.png

#### textClipped: 2 distinct, 4 records
- BANK ACCOUNT | 2 rec | states S03-reveal | 2 variants: 320/dark/en 320/light/en | R9b-R9b-ui-evidence/320-light-en-S03-reveal.png
- المصروفات اليومية | 2 rec | states S15-review | 2 variants: 320/dark/ar 320/light/ar | R9b-R9b-ui-evidence/320-light-ar-S15-review.png

</details>
