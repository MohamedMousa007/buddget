# R5: UI sweep, onboarding and budget builder (round 4 `flows.mjs`)

Runner: cloud `qa-runner`, 2026-11-30. Target **https://dev.buddget.app**, never a dev server or build.
Script: `e2e/ui/round4/flows.mjs` from `claude/buddgy-qa-campaign-plan-833337`, with the selector fixes listed in section 5 (commit `qa(r5): fix round4 flows.mjs selectors …` on this branch).
Raw data: `runs/R5-flows.json` (copy of `e2e/ui/round4/out/flows.json`, 731 records). Screenshots of flagged records: `runs/ui-evidence/<vp>-<theme>-<loc>-<state>.png` (579 files).

## 0. Pre-checks and safety

| Check | Result |
|---|---|
| Deployed build | `dev` HEAD `7e3fb65b`; GitHub deployments for that SHA: Production + Preview (2026-11-29). Bundle on dev.buddget.app points at Supabase `tzioppxwsljhlglyducm` (same project as the runner's env) |
| `cleanup.ts --check-mine` before the first run | **0** |
| Email endpoints (`/auth/v1/{otp,recover,signup,resend,magiclink}`) | **0 hits** in every run (`emailHits: []`); no run exited 2 |
| Synthetic users alive at once | never more than 1 (one per variant, deleted in `finally`) |
| `/api/budget/ai` | stubbed by the script (`situation` canned; every other op 503 → engine fallback). No real Gemini call |
| Full run | exit **0**, 08:17-08:47 UTC, 20 variants, 731 records, 0 `reachFailed`, 0 `markerMissing`, 0 variant errors |
| `cleanup.ts --check-mine` at the end | **0** (ledger 29, still on the server 0) |

No STOP condition was hit, so there is no `runs/STOPPED.md`. One incident, handled: the first smoke run was killed by my shell `timeout` (SIGTERM; the script cleans up only on SIGINT), which left 1 synthetic user. It was deleted at once with `cleanup.ts --mine` and `--check-mine` went back to 0. Only that one user was alive at the time. Every later run used `timeout -s INT`, so the script's own cleanup ran.

## 1. Headline findings (eye-checked against screenshots)

| # | UI id | Finding | Where | Evidence |
|---|---|---|---|---|
| F1 | **UI-05** | `history.back()` from the review overview, and from the studio opener, leaves `/budget-setup` for `/flow` instead of stepping back inside the builder. Same in all 20 variants. A manual walk also showed it from a segment page (Home & bills → back → `/flow`) | UI05-review, UI05-studio | `historyBackLeavesFlow` × 40 records (no screenshot: URL check) |
| F2 | **UI-01 / UI-17** | Studio opener example chip "Freelancer, income changes a lot, I live with family" is 363 px wide at x=16, so it runs off the right edge (`scrollWidth 379 > 375 / 320`): horizontal page overflow and a cut-off chip. `en` at 320 and 375; at 390 the chips are flagged `chipOverflow` but the page does not scroll sideways. `ar` copy fits | S09-empty/filled/failed/quota, 320 + 375 + 390 en, light + dark | `ui-evidence/375-light-en-S09-empty.png`, `320-light-en-S09-empty.png` |
| F3 | **UI-02** | The follow-up toggle "Is it in the accounts you track here?" (Yes/No under "How much do you have saved right now?") is a `role=radiogroup` with no radio at `tabindex=0` while unanswered, so Tab cannot reach it | S12-amounttoggle, all 20 variants (en and ar) | `ui-evidence/375-light-en-S12-amounttoggle-4.png` |
| F4 | **UI-14** | AddLineSheet icon chips are labelled with lowercase lucide slugs (`shopping-basket`, `utensils-crossed`, `shopping-bag`, `heart-pulse`, and in ar also `fuel`, `bus`, `gift`): screen readers read slugs, in English, in the Arabic UI | S17-addline, 375 en light, 375 ar dark, 1440 en light | `ui-evidence/375-light-en-S17-addline.png`, `375-dark-ar-S17-addline.png` |
| F5 | **UI-20** | At short viewports the review's fixed "Check 2 flagged" bar sits over the last segment rows ("Grow & give", "Debts", "Nothing planned · 0 EGP") when scrolled to the end, and the floating Buddgy button overlaps the CTA itself | S15-review / S14-building / S17-adjust, 320 (all 4) and 375 en | `ui-evidence/320-light-en-S15-review.png` |
| F6 | UI-20 (likely) | Opener problem states: when scrolled to the end, the "Try again" / "Continue without it" actions overlap the fixed bottom bar (tab bar) at 320-390. The screenshot (taken back at the top) shows the problem box running under the tab bar. The scrolled-to-end overlap is metric-only: confirm by hand | S09-failed / quota / empty, 320-390, en + ar | `ui-evidence/375-light-en-S09-failed.png` |
| F7 | i18n (no UI id) | Untranslated English in `ar`: "Buddgy is offline" (S09-offline, all 20 variants, also clipped: `textClipped`), line name "Shopping" in the Arabic segment page (S17-segment 375 ar; may be engine data rather than UI copy; the Latin "EGP" code may be intended) | S09-offline, S17-segment | `ui-evidence/375-dark-ar-S09-offline.png`, `375-dark-ar-S17-segment.png` |
| F8 | design rule 44 px | Recurring hit areas under 44 px (after hit-box expansion): onboarding chips are 40 px tall (country, currency, account type, payday 1/15/25/28: 43 px effective), segmented controls 36 px (language, Steady/It varies, All/In/Out, Yes/No), header icon buttons "Budget" and "Profile menu" 36×36, sheet "Close" and "Delete line" 32×32, cash sheet "Balance today" input 25 px wide, AddLine "Essential" toggle 44×24, desktop sidebar links 151×32 (1440 only) | see section 2 | per row below |
| F9 | axe | `color-contrast` (serious) on the Flow setup card (uppercase eyebrow `.opacity-90.tracking-[0.08em]`, `.bg-white/20` chip) and on a `.text-primary` link on the segment page, **light theme only** | S07-flow, S17-segment; 375 + 1440 light en | `ui-evidence/375-light-en-S07-flow.png`, `375-light-en-S17-segment.png` |

Clean everywhere it was measured: `scrollLockLeak` (0 of 15 sheet closes: Add account, Known, Adjust, Line, Add line), `rtlChevron` (0), `numberDir` (0).

## 2. Flagged records by check and UI id

Totals: 731 records, 671 with metrics, **639 flagged**, 60 skipped (S05/S16/S18 × 20). Most flags carry `hitTarget44`, and every onboarding state carries the `textClipped` noise described below, so the flag count overstates the issues. 232 records carry a check other than `hitTarget44` / `textClipped` / `slugAriaLabel`. Per-element lists with every state and variant are in the appendix. Per-record data (state, vp, theme, loc, `shot`) is in `R5-flows.json`.

### historyBackLeavesFlow, UI-05: 40 records
UI05-review and UI05-studio × 20 variants; `before /budget-setup → after /flow`. Finding F1.

### hOverflow, UI-17: 20 records
`379>320` (10) and `379>375` (10): S09-empty, S09-filled, S09-failed, S09-quota (S09-empty is recorded twice per variant: the empty textarea and the empty-AI-answer state). Variants 320/light/en, 320/dark/en, 375/light/en, 375/dark/en. Shot `ui-evidence/320-light-en-S09-empty.png`. Finding F2.

### chipOverflow, UI-01: 13 distinct elements
- Opener examples (en): 30 records each, S09-*, 320/375/390 × light/dark × en. Finding F2. `ui-evidence/390-light-en-S09-empty.png`.
- Payday chip "1": 92 records, S03-reveal + S04-*, all 20 variants. The chip's text is wider than its 36 px box (`scrollWidth > clientWidth`). On screen it shows as "1". **Needs an eye check**: probably the check firing on padding, not a visible cut.
- S08 chooser "Blank / Template / Copy a plan": 320 en (light + dark) only, `ui-evidence/320-light-en-S08-chooser.png`.
- "Preview changes" (S17-adjust), "Add line" (S17-addline), the `ar` equivalents, and "Add an expense" / "Bank texts" (S07-flow): reduced variants. Low.

### radiogroupNoTabStop, UI-02: 20 records
"Is it in the accounts you track here?" / "هل هو في الحسابات التي تتابعها هنا؟", S12-amounttoggle-4/5, all 20 variants. Finding F3.

### slugAriaLabel, UI-14
- Real: AddLineSheet icon chips (see F4), 3 records.
- **False positive**: `buddget` (164 records, every ar state after onboarding). This is the brand logo link's label, a proper name, not a slug.

### stickyCtaOverlap, UI-20: 33 distinct elements
- Real (eye-checked): review CTA over the last rows at 320 and 375 en (F5). Opener problem actions over the tab bar at 320-390 (F6). S08 chooser "Get out of debt" card at 320 under the tab bar (metric only, not eye-checked).
- **Likely false positive**: records where a sheet is open (S13-known, S17-adjust, S17-line, S17-addline). The check picks the sheet's own fixed overlay as "the bar" and reports the sheet's content. S17-segment "Estimate / 3.8% / Shopping" at 375 and 1440: the fixed bar is the tab bar or sidebar, and the screenshot shows normal list padding. Treat as unconfirmed.

### hitTarget44, design rule: 119 distinct elements
The recurring offenders are in F8 (counts: header icons ~100 records each, payday chips 76, country chips 64, account chips 32, segmented controls 20 per width, sheet Close 17). **False positive**: "Skip to main content" / "تخطّي إلى المحتوى الرئيسي" (the 1×1 sr-only skip link). It is in nearly every record and was filtered out of these counts.

### textClipped, UI-17
- "Buddgy is offline": S09-offline, all 20 variants (see F7).
- "BANK ACCOUNT" (uppercase eyebrow): S03-reveal at 320 (4 records); "المصروفات اليومية": S15-review 320 ar (2 records). Small, real truncation candidates, `ui-evidence/320-light-en-S03-reveal.png`.
- **False positive / harness**: "Hi, I'm Buddgy. What should I call you?" (319 records). The Step 1 heading appears to stay in the DOM, hidden, through every later onboarding step, and the check does not test visibility (not visible in any screenshot). The sr-only skip link is excluded too.

### scrollLockLeak: 0 of 15 closes. rtlChevron: 0. numberDir: 0.

## 3. axe violations by rule

| Rule | Impact | Records | Nodes | States | Variants |
|---|---|---|---|---|---|
| color-contrast | serious | 3 | 5 | S07-flow, S17-segment | 375/light/en, 1440/light/en |

That is the only rule axe reported in 671 measured records (moderate and minor included). No critical violations. Dark theme and `ar` had none.

## 4. States skipped or not reached

| State | Why |
|---|---|
| S05 Automate | Native only (`isNative`). **Native verification required** (×20) |
| S16 Build mode | Needs an account with no income (second seed); not in the script (×20) |
| S18 Missing plan | Needs the `__finance` QA hook; not in the script (×20) |
| S03 Reveal and S04 Reveal | Not shown on dev.buddget.app in this flow: Accounts → Continue goes straight to Income, and Income → Continue goes straight to Step 6. So `S03-reveal` holds the **Income** screen and `S04-reveal` / `S04-reveal-today` hold **Step 6**. The records are valid metrics for those screens, under misleading names |
| S03 bank / wallet sheet | The Add-account sheet has no `role=radio` type switch; the type is chosen by the chip before the sheet opens. So only the cash sheet was measured. The provider picker was not reached |
| S07-expanded | Captured only where an `aria-expanded=false` button showed (reduced variants) |
| S10 Conflict | The canned `situation` answer (income 9000, no debts) raises no conflict. Not reached |
| S11-understood, S13, S14, S17 | Reduced variants only (375 en light, 375 ar dark, 1440 en light), by design. S14-building: the stubbed `build` (503 → engine) returns at once, so the record shows the finished review, not the thinking screen |
| S12 slider | The slider card was only classified as `slider` at 1440 (4 variants). At 320-430 the walk hit the build first, or the card was classified `multi` (it also has checkboxes). Slider metrics at mobile widths are **not covered** |
| **Arabic onboarding (S01-S06 in `ar`)** | Onboarding ignores the stored language and the `bdg-lang` cookie that the script sets. Step 1's own language toggle stays on English. So S01-S06 in the 10 `ar` variants measured **English copy with an Arabic browser locale**, and Arabic onboarding copy and RTL layout are **not covered**. The app switches to Arabic from `/flow` on. A future run should click "العربية" on Step 1 (`ui-evidence/375-light-ar-S01-empty.png` shows the toggle on English) |
| Not in this script (from README) | UI-03/04/06..10/12/15/16/18/19 need VoiceOver, native or manual steps. UI-12 (AdjustSheet arrow in RTL) was not asserted |

## 5. Selector changes in `e2e/ui/round4/flows.mjs`

Only selector and step-driving logic changed. No metric, guard, matrix or cleanup code was touched.

1. `capture()`: the marker wait uses `.filter({ visible: true }).first()`. Before, `.first()` was the first match in DOM order, often a hidden heading or button, so every studio state timed out as `markerMissing: heading` after 15 s.
2. `cta()`: among the wide buttons, take the lowest one **with a filled background**. Before, it took the lowest wide button, which on Accounts, Income and Step 6 is the ghost secondary ("I'll add balances later", "I don't have regular income", "Maybe later"), so the walk skipped steps and left onboarding early.
3. S04 Back: `p.locator('button:visible').first()` instead of `button.first()` (the DOM-first button can be hidden).
4. S04 "payday today": Back from Step 6 returns to Income with the take-home amount **empty** (Continue disabled), so the step now fills 9000 again before the day. Then it advances only if Step 6 ("Maybe later" / "ربما لاحقًا") is not already on screen. Otherwise the filled CTA "Build my budget" would leave onboarding. *Side observation for the onboarding stream: the cleared amount after Back may be a product issue. Not asserted here.*
5. S10-S12 card walk (rewritten): the card kind comes from the live DOM: `input[type=range]` → slider, `[role=checkbox]` → multi, decimal input → amount / amounttoggle, a radiogroup with more than 2 radios → chips, 2 radios → toggle, `aria-pressed` → pressed. Answers: the first radio of every unanswered radiogroup, the first checkbox, the first `aria-pressed`, and 100 in empty decimal inputs. The walk stops when the studio sends `op: "build"` to `/api/budget/ai`. The old stop (any fixed bar with a button) matched the app's fixed tab bar and ended the walk on card 2. The first card is named `S11-understood`.
6. S13: the "What I know" button is found structurally (top-right labelled icon button in `main` on the first question card) instead of the first `button[aria-label]` with an svg on the page, which was the header "Budget" button.
7. S15: review readiness means a ≥ 200 px button inside a fixed or sticky ancestor outside a dialog ("Check N flagged" / activate). The old wait matched the tab bar at once.
8. S17 (rewritten): Adjust via "Ask Buddgy to change" / "اطلب من بادجي التعديل", then a segment row with a non-zero amount (segment rows open a **page**, not a sheet). Inside it: a line → LineSheet, "Add to …" / "أضف إلى …" → AddLineSheet, then "< Budget" back to the overview before UI05-review.

## 6. Synthetic users

| Run | Users created | Alive at once | Left after |
|---|---|---|---|
| Smoke 1 (killed by SIGTERM) | 1 | 1 | 1 → deleted with `--mine` → 0 |
| Smoke 2-4 (375 light en) | 3 | 1 | 0 |
| Smoke ar (375 dark ar) | 1 | 1 | 0 |
| Exploration walks (scratch script, same guards, not committed) | 4 | 1 | 0 |
| **Full matrix** | **20** | 1 | **0** |

All of them were `qa-e2e-ui-*@buddget-qa.test`, made by the admin API (`email_confirm: true`) and signed in by API cookie. Ledger `e2e/.qa-users.local.txt`: 29 entries. Final `cleanup.ts --check-mine`: **ledger 29, still on the server 0**.

## Appendix: per-element listing (full run)

Shot paths are relative to `runs/`. Each row: element | records | states | variants | example screenshot. Single-record rows are included.

<details><summary>Expand</summary>

#### hitTarget44: 119 distinct
- قائمة الملف الشخصي. أمر واحد بحاجة إليك 36x36->47x43 | 102 rec | states S08-chooser S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S15-review S09-offline S07-flow S11-understood S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-multi-8 S14-building S17-segment | 8 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar | ui-evidence/320-light-ar-S08-chooser.png
- Profile menu. 1 thing needs you 36x36->47x43 | 98 rec | states S08-chooser S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S15-review S07-flow S11-understood S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-multi-8 S14-building S17-segment S09-offline | 8 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en 430/light/en 430/dark/en | ui-evidence/320-light-en-S08-chooser.png
- Budget 36x36->47x43 | 96 rec | states S08-chooser S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S15-review S07-flow S11-understood S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-multi-8 S14-building S17-segment | 8 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en 430/light/en 430/dark/en | ui-evidence/320-light-en-S08-chooser.png
- الميزانية 36x36->47x43 | 96 rec | states S08-chooser S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S15-review S07-flow S11-understood S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-multi-8 S14-building S17-segment | 8 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar | ui-evidence/320-light-ar-S08-chooser.png
- Flow 151x32->175x35 | 91 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S06-handoff S07-flow S07-expanded S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S11-understood S12-chips-1 S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-slider-8 S14-building S15-review S17-segment S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 | 4 variants: 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/1440-light-en-S01-empty.png
- Budget 151x32->175x39 | 91 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S06-handoff S07-flow S07-expanded S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S11-understood S12-chips-1 S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-slider-8 S14-building S15-review S17-segment S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 | 4 variants: 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/1440-light-en-S01-empty.png
- Accounts 151x32->175x39 | 91 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S06-handoff S07-flow S07-expanded S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S11-understood S12-chips-1 S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-slider-8 S14-building S15-review S17-segment S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 | 4 variants: 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/1440-light-en-S01-empty.png
- Savings 151x32->175x39 | 91 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S06-handoff S07-flow S07-expanded S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S11-understood S12-chips-1 S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-slider-8 S14-building S15-review S17-segment S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 | 4 variants: 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/1440-light-en-S01-empty.png
- Debts 151x32->175x39 | 91 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S06-handoff S07-flow S07-expanded S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S11-understood S12-chips-1 S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-slider-8 S14-building S15-review S17-segment S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 | 4 variants: 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/1440-light-en-S01-empty.png
- 1 36x40->45x43 | 76 rec | states S04-empty S04-day45 S04-day0 S04-filled S03-reveal | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S04-empty.png
- 15 44x40->44x43 | 76 rec | states S04-empty S04-day45 S04-day0 S04-filled S03-reveal | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S04-empty.png
- 25 47x40->47x43 | 76 rec | states S04-empty S04-day45 S04-day0 S04-filled S03-reveal | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S04-empty.png
- 28 47x40->47x43 | 76 rec | states S04-empty S04-day45 S04-day0 S04-filled S03-reveal | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S04-empty.png
- Egypt 66x40->66x43 | 64 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S01-empty.png
- UAE 56x40->56x43 | 64 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S01-empty.png
- Saudi Arabia 108x40->108x43 | 64 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S01-empty.png
- Other 66x40->66x43 | 64 rec | states S01-empty S01-filled S01-longname40 S01-other-currency | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S01-empty.png
- Cash 84x40->84x43 | 32 rec | states S03-empty S03-list | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-empty.png
- Bank account 138x40->138x43 | 32 rec | states S03-empty S03-list | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-empty.png
- Wallet 92x40->92x43 | 32 rec | states S03-empty S03-list | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-empty.png
- أعمل في شركة، أستأجر شقة، بلا ديون 233x40->233x43 | 30 rec | states S09-empty S09-filled S09-failed S09-quota | 6 variants: 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar | ui-evidence/375-light-ar-S09-empty.png
- أملك منزلي، عليّ بطاقة، وأريد الادخار 234x40->234x43 | 30 rec | states S09-empty S09-filled S09-failed S09-quota | 6 variants: 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar | ui-evidence/375-light-ar-S09-empty.png
- المعاملات 151x32->175x35 | 26 rec | states S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 S15-review | 2 variants: 1440/light/ar 1440/dark/ar | ui-evidence/1440-light-ar-S08-chooser.png
- الميزانية 151x32->175x39 | 26 rec | states S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 S15-review | 2 variants: 1440/light/ar 1440/dark/ar | ui-evidence/1440-light-ar-S08-chooser.png
- الحسابات 151x32->175x39 | 26 rec | states S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 S15-review | 2 variants: 1440/light/ar 1440/dark/ar | ui-evidence/1440-light-ar-S08-chooser.png
- المدخرات 151x32->175x39 | 26 rec | states S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 S15-review | 2 variants: 1440/light/ar 1440/dark/ar | ui-evidence/1440-light-ar-S08-chooser.png
- الديون 151x32->175x39 | 26 rec | states S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S12-slider-9 S15-review | 2 variants: 1440/light/ar 1440/dark/ar | ui-evidence/1440-light-ar-S08-chooser.png
- Steady 163x36->163x43 | 20 rec | states S03-reveal S04-empty S04-day45 S04-day0 S04-filled | 4 variants: 375/light/en 375/light/ar 375/dark/en 375/dark/ar | ui-evidence/375-light-en-S03-reveal.png
- Steady 170x36->170x43 | 20 rec | states S03-reveal S04-empty S04-day45 S04-day0 S04-filled | 4 variants: 390/light/en 390/light/ar 390/dark/en 390/dark/ar | ui-evidence/390-light-en-S03-reveal.png
- عمل حر، دخلي يتغير كثيرًا، أعيش مع العائ 265x40->265x43 | 20 rec | states S09-empty S09-filled S09-failed S09-quota | 4 variants: 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar | ui-evidence/390-light-ar-S09-empty.png
- Steady 190x36->190x43 | 20 rec | states S03-reveal S04-empty S04-day45 S04-day0 S04-filled | 4 variants: 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/430-light-en-S03-reveal.png
- Close 32x32->43x43 | 17 rec | states S03-sheet-cash S17-line | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-sheet-cash.png
- Cash 84x40->84x40 | 16 rec | states S03-sheet-cash | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-sheet-cash.png
- Bank account 138x40->138x40 | 16 rec | states S03-sheet-cash | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-sheet-cash.png
- Wallet 92x40->92x40 | 16 rec | states S03-sheet-cash | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-sheet-cash.png
- Balance today 25x40->30x40 | 16 rec | states S03-sheet-cash | 16 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/320-light-en-S03-sheet-cash.png
- Steady 135x36->135x43 | 16 rec | states S04-empty S04-day45 S04-day0 S04-filled | 4 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar | ui-evidence/320-light-en-S04-empty.png
- العربية 135x36->135x43 | 12 rec | states S01-empty S01-filled S01-longname40 | 4 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar | ui-evidence/320-light-en-S01-empty.png
- العربية 163x36->163x43 | 12 rec | states S01-empty S01-filled S01-longname40 | 4 variants: 375/light/en 375/light/ar 375/dark/en 375/dark/ar | ui-evidence/375-light-en-S01-empty.png
- USD 57x40->57x43 | 12 rec | states S01-other-currency | 12 variants: 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar | ui-evidence/375-light-en-S01-other-currency.png

#### textClipped: 4 distinct
- Hi, I'm Buddgy. What should I call you? | 319 rec | states S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-sheet-cash S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S04-reveal-today S06-handoff | 20 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/320-light-en-S01-empty.png
- Buddgy is offline | 20 rec | states S09-offline | 20 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/320-light-en-S09-offline.png
- BANK ACCOUNT | 4 rec | states S03-reveal | 4 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar | ui-evidence/320-light-en-S03-reveal.png
- المصروفات اليومية | 2 rec | states S15-review | 2 variants: 320/light/ar 320/dark/ar | ui-evidence/320-light-ar-S15-review.png

#### chipOverflow: 13 distinct
- 1 | 92 rec | states S04-empty S04-day45 S04-day0 S04-filled S03-reveal | 20 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | ui-evidence/320-light-en-S04-empty.png
- I work for a company, rent a flat, no debts | 30 rec | states S09-empty S09-filled S09-failed S09-quota | 6 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en | ui-evidence/320-light-en-S09-empty.png
- Freelancer, income changes a lot, I live with family | 30 rec | states S09-empty S09-filled S09-failed S09-quota | 6 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en | ui-evidence/320-light-en-S09-empty.png
- I own my home, owe a card, want to save | 30 rec | states S09-empty S09-filled S09-failed S09-quota | 6 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en | ui-evidence/320-light-en-S09-empty.png
- Blank | 2 rec | states S08-chooser | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S08-chooser.png
- Template | 2 rec | states S08-chooser | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S08-chooser.png
- Copy a plan | 2 rec | states S08-chooser | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S08-chooser.png
- Preview changes | 2 rec | states S17-adjust | 2 variants: 375/light/en 1440/light/en | ui-evidence/375-light-en-S17-adjust.png
- Add line | 2 rec | states S17-addline | 2 variants: 375/light/en 1440/light/en | ui-evidence/375-light-en-S17-addline.png
- Add an expense | 1 rec | states S07-flow | 1 variants: 375/light/en | ui-evidence/375-light-en-S07-flow.png
- Bank texts | 1 rec | states S07-flow | 1 variants: 375/light/en | ui-evidence/375-light-en-S07-flow.png
- معاينة التغييرات | 1 rec | states S17-adjust | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-adjust.png
- إضافة بند | 1 rec | states S17-addline | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-addline.png

#### slugAriaLabel: 8 distinct
- buddget | 164 rec | states S08-chooser S09-offline S09-empty S09-filled S09-failed S09-quota S12-chips-1 S12-multi-3 S12-amount-4 S12-amounttoggle-5 S15-review S07-flow S11-understood S13-known S12-multi-2 S12-amount-3 S12-amounttoggle-4 S12-chips-5 S12-chips-6 S12-multi-7 S12-multi-8 S14-building S17-adjust S17-segment S17-line S17-addline S01-empty S01-filled S01-longname40 S01-other-currency S02-0 S02-2 S03-empty S03-sheet-cash S03-list S03-reveal S04-empty S04-day45 S04-day0 S04-filled S04-reveal S12-slider-9 | 10 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar 1440/light/ar 1440/dark/ar | ui-evidence/320-light-ar-S08-chooser.png
- shopping-basket | 3 rec | states S17-addline | 3 variants: 375/light/en 375/dark/ar 1440/light/en | ui-evidence/375-light-en-S17-addline.png
- utensils-crossed | 3 rec | states S17-addline | 3 variants: 375/light/en 375/dark/ar 1440/light/en | ui-evidence/375-light-en-S17-addline.png
- shopping-bag | 3 rec | states S17-addline | 3 variants: 375/light/en 375/dark/ar 1440/light/en | ui-evidence/375-light-en-S17-addline.png
- heart-pulse | 3 rec | states S17-addline | 3 variants: 375/light/en 375/dark/ar 1440/light/en | ui-evidence/375-light-en-S17-addline.png
- fuel | 1 rec | states S17-addline | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-addline.png
- bus | 1 rec | states S17-addline | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-addline.png
- gift | 1 rec | states S17-addline | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-addline.png

#### stickyCtaOverlap: 33 distinct
- Continue without it | 18 rec | states S09-failed S09-quota S09-empty | 6 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en | ui-evidence/320-light-en-S09-failed.png
- تابع بدونه | 18 rec | states S09-failed S09-quota S09-empty | 6 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar | ui-evidence/320-light-ar-S09-failed.png
- Continue | 16 rec | states S09-offline S09-quota S09-empty S12-amounttoggle-5 | 6 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en | ui-evidence/320-light-en-S09-offline.png
- Nothing planned | 8 rec | states S15-review S14-building S17-adjust | 4 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en | ui-evidence/320-light-en-S15-review.png
- 0 EGP | 8 rec | states S15-review S14-building S17-adjust | 6 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/dark/en | ui-evidence/320-light-en-S15-review.png
- متابعة | 8 rec | states S09-quota S09-empty | 4 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar | ui-evidence/320-light-ar-S09-quota.png
- لا شيء مخطط | 6 rec | states S15-review S14-building S17-adjust | 4 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar | ui-evidence/320-light-ar-S15-review.png
- Estimate | 6 rec | states S17-segment S17-line | 2 variants: 375/light/en 1440/light/en | ui-evidence/375-light-en-S17-segment.png
- Try again | 4 rec | states S09-failed | 4 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en | ui-evidence/320-light-en-S09-failed.png
- Grow & give | 4 rec | states S14-building S15-review S17-adjust | 2 variants: 375/light/en 375/dark/en | ui-evidence/375-light-en-S14-building.png
- Shopping | 4 rec | states S17-segment S17-line | 2 variants: 375/light/en 375/dark/ar | ui-evidence/375-light-en-S17-segment.png
- Get out of debt | 2 rec | states S08-chooser | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S08-chooser.png
- Pay off cards and loans in the smartest  | 2 rec | states S08-chooser | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S08-chooser.png
- Debts | 2 rec | states S15-review | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S15-review.png
- سدّد البطاقات والقروض بأذكى ترتيب. | 2 rec | states S08-chooser | 2 variants: 320/light/ar 320/dark/ar | ui-evidence/320-light-ar-S08-chooser.png
- الديون | 2 rec | states S15-review | 2 variants: 320/light/ar 320/dark/ar | ui-evidence/320-light-ar-S15-review.png
- المصروفات اليومية | 2 rec | states S15-review | 2 variants: 320/light/ar 320/dark/ar | ui-evidence/320-light-ar-S15-review.png
- 3.8% | 2 rec | states S17-segment S17-line | 1 variants: 375/light/en | ui-evidence/375-light-en-S17-segment.png
- حاول مجددًا | 2 rec | states S09-failed | 2 variants: 375/light/ar 375/dark/ar | ui-evidence/375-light-ar-S09-failed.png
- تقديري | 2 rec | states S17-segment S17-line | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-segment.png
- 641 EGP | 2 rec | states S17-segment S17-line | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-segment.png
- 7.1% | 2 rec | states S17-segment S17-line | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-segment.png
- Other | 2 rec | states S17-segment S17-line | 1 variants: 1440/light/en | ui-evidence/1440-light-en-S17-segment.png
- 128 EGP | 2 rec | states S17-segment S17-line | 1 variants: 1440/light/en | ui-evidence/1440-light-en-S17-segment.png
- 1.4% | 2 rec | states S17-segment S17-line | 1 variants: 1440/light/en | ui-evidence/1440-light-en-S17-segment.png
- Bank texts | 1 rec | states S07-flow | 1 variants: 375/light/en | ui-evidence/375-light-en-S07-flow.png
- Do you owe money anywhere? | 1 rec | states S13-known | 1 variants: 375/light/en | ui-evidence/375-light-en-S13-known.png
- No | 1 rec | states S13-known | 1 variants: 375/light/en | ui-evidence/375-light-en-S13-known.png
- Icon | 1 rec | states S17-addline | 1 variants: 375/light/en | ui-evidence/375-light-en-S17-addline.png
- رسائل البنك | 1 rec | states S07-flow | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S07-flow.png
- هل عليك ديون في أي مكان؟ | 1 rec | states S13-known | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S13-known.png
- لا | 1 rec | states S13-known | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S13-known.png
- الأيقونة | 1 rec | states S17-addline | 1 variants: 375/dark/ar | ui-evidence/375-dark-ar-S17-addline.png

#### numberDir: none

#### radiogroupNoTabStop: 2 distinct
- Is it in the accounts you track here? | 10 rec | states S12-amounttoggle-5 S12-amounttoggle-4 | 10 variants: 320/light/en 320/dark/en 375/light/en 375/dark/en 390/light/en 390/dark/en 430/light/en 430/dark/en 1440/light/en 1440/dark/en | ui-evidence/320-light-en-S12-amounttoggle-5.png
- هل هو في الحسابات التي تتابعها هنا؟ | 10 rec | states S12-amounttoggle-5 S12-amounttoggle-4 | 10 variants: 320/light/ar 320/dark/ar 375/light/ar 375/dark/ar 390/light/ar 390/dark/ar 430/light/ar 430/dark/ar 1440/light/ar 1440/dark/ar | ui-evidence/320-light-ar-S12-amounttoggle-5.png

#### hOverflow: 2 distinct
- 379>320 | 10 rec | states S09-empty S09-filled S09-failed S09-quota | 2 variants: 320/light/en 320/dark/en | ui-evidence/320-light-en-S09-empty.png
- 379>375 | 10 rec | states S09-empty S09-filled S09-failed S09-quota | 2 variants: 375/light/en 375/dark/en | ui-evidence/375-light-en-S09-empty.png

#### rtlChevron: none

#### scrollLockLeak: none

#### historyBackLeavesFlow: 1 distinct
- {"before":"/budget-setup","after":"/flow","screenChanged":true} | 40 rec | states UI05-review UI05-studio | 20 variants: 320/light/en 320/light/ar 320/dark/en 320/dark/ar 375/light/en 375/light/ar 375/dark/en 375/dark/ar 390/light/en 390/light/ar 390/dark/en 390/dark/ar 430/light/en 430/light/ar 430/dark/en 430/dark/ar 1440/light/en 1440/light/ar 1440/dark/en 1440/dark/ar | -

</details>
