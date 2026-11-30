# G4: gate UI sweep (round 4 `flows.mjs`) on dev `46b6b20c`

Runner: cloud session, 2026-11-30, 19:02-20:40 UTC. Target **https://dev.buddget.app** only. Same script and method as R9b (`e2e/ui/round4/flows.mjs`, unchanged from the gate branch; `QA_BASE=https://dev.buddget.app`, `timeout -s INT`, `TZ=Africa/Cairo`, 1 browser context, 1 synthetic user per variant).
Compared against `runs/R9b-flows.json` (dev `7e3fb65b`).

Data:
- `runs/G4-flows.json`: full matrix (20 variants + 14 scenario users), 790 records. Screenshots of flagged records: `runs/G4-ui-evidence/`.
- `runs/G4-rerun-flows.json`: re-run of the variants that had reach failures (320 + 375, light, en + ar, with their noincome / conflict / slider scenarios), 186 records, on a quiet database. Screenshots: `runs/G4-ui-evidence/rerun/`.
- Studio amount fields: `e2e/journeys/specs/round4/ios-1-scroll-prefill.spec.ts` I-P1, I-P2 (existing) and **I-N4 (new, this run)**.

## 0. Pre-checks and safety

| Check | Result |
|---|---|
| `dev` HEAD | `46b6b20c` (= `claude/qa-gate-1130`) |
| Deployed build | `https://dev.buddget.app/api/health` → `"commit":"46b6b20"` before the run (19:02) and after it (20:12) |
| Supabase project of the deployed bundle | `tzioppxwsljhlglyducm.supabase.co` (only ref in the `/login` chunks); runner env points at the same project |
| `cleanup.ts --check-mine` before | **0** |
| Email endpoints (`/auth/v1/{otp,recover,signup,resend,magiclink}`) | **0 hits**: `emailHits: []` in both runs; the Playwright guard (`guard.ts`) aborts the same endpoints and all 4 test runs passed |
| Users | only `qa-e2e-ui-*` / `qa-e2e-i-*@buddget-qa.test`, admin API with `email_confirm: true`, signed in by API cookie. No UI sign-up, OTP, magic link or password reset |
| `/api/budget/ai` | stubbed (no real Gemini call; I-N4 annotation `qa-ai: calls 1, real 0`) |
| **Users alive at once** | **Rule broken once, not by design (see below): 2 alive from 19:35:48 to 20:11:06** |
| `cleanup.ts --mine`, then `--check-mine` at the end | **0** (ledger 48, still on the server 0) |
| App code changed | none. Test-only change: I-N4 added to the iOS spec |

**One user left behind by the full run (exit 3).** At 19:35 the admin `DELETE` for the noincome-scenario user (375 dark ar) answered **500**. The auth log writes a `user_deleted` event for it at 19:35:48, but the user was still there afterwards, so the delete most likely failed partway and rolled back. The script logged `DELETE FAILED` and went on to the next variant. So from 19:35 until the run ended, two of this run's synthetic users were alive at once. `cleanup.ts --mine` deleted it at 20:11:06, and the server count has been 0 since. The script treats a failed delete as non-fatal and keeps going. It should stop instead, or retry and confirm.

**Database load during the full run.** Between 19:00 and 19:50 UTC, another QA process on the same project created **28-39 other `qa-e2e-*` users every 10 minutes**. In the same window the auth log shows **9-15 `request_timeout` errors (10 s) every 10 minutes**: admin `GET`/`POST /admin/users` and `GET /user`. Both dropped to 0 after 19:50. This load explains the reach failures in section 1 and the 500 on delete.

## 1. Full-run reach failures: caused by load and a harness cascade, not an app regression

| | Full run (under load) | Re-run (quiet) |
|---|---|---|
| `reachFailed` | 11: S09 ×4 (320-light-ar, 375-light-en, 375-dark-en, 430-light-en), UI05-studio ×4 (same variants), slider `OPEN` ×3 (320-light-en, 375-light-ar, 390-light-ar) | **0** |
| `markerMissing` | 6: S08-chooser ×5 and S16-chooser ×1 (`main button` not visible within 15 s) | **0** |
| `noSliderCard` | 3 (the 3 slider runs whose `OPEN` failed) | **0** |
| S18 `blankPage` / `hOverflow 413>375` | 1 / 2 (375-light-en) | **0 / 0** |

Every failing variant started between 19:02 and 19:52, during the load. None after 19:55 had a failure (430-light-ar, 1440 ×4 and the rest).

The cascade has one cause. `/budget-setup` rendered no content buttons in time (S08 `markerMissing`), so S09's first click timed out. S09 had already called `ctx.setOffline(true)`, and the step threw before `ctx.setOffline(false)`. **The rest of that variant therefore ran offline.** That accounts for the 25 `S10-other-*` cards in 375-light-en, UI05-studio failing, and the S18 pages reading "You're offline" / "Loading chunk 3067 failed" (counted as the `blankPage` and `hOverflow`). This is a fault in the test script, not in the app. The fix is to set the context back online in a `finally`.

On a quiet database, the same variants reach every state: S08, S09 (all 5 opener states), UI05-studio, the slider card in all 4 slider runs, and S18 with normal pages. **No REGRESSION? item comes out of the full run.**

## 2. What changed against R9b

### 2.1 New failures

**None** that hold on the quiet re-run. The new flags below are R9b's known patterns showing up on Studio cards the walk now reaches, or on different plan content. None is a regression of a fix.

| Item | Where | Evidence | Reading |
|---|---|---|---|
| `radiogroupNoTabStop` on "Do you regularly send money to family?" / "هل ترسل مالًا لعائلتك بانتظام؟" | S12-toggle-5, 320 + 375, en + ar (and 1440 in the full run) | `G4-ui-evidence/rerun/375-light-en-S12-toggle-5.png` | **F3 (UI-02), same defect on a newly reached card.** The card is asked now because of the STU-03 fix (follow-ups after a passed module). Not a regression |
| `stickyCtaOverlap` "Monthly" / "Every 3 months" (rent frequency), "ادخار قوي أم عيش مريح؟" (securityLean slider) | S12-amounttoggle-3 at 320 en/ar; S12-slider-12 at 320 ar | `G4-ui-evidence/rerun/320-light-en-S12-amounttoggle-3.png` | **F5/F6 pattern (UI-20), metric-only.** The page is measured scrolled to the end, under the fixed bottom nav. Not confirmed by eye, like R9b's S17-segment items. Cards newly reached |
| `stickyCtaOverlap` "Continue" on S09-offline | 320-light-en | `G4-ui-evidence/rerun/320-light-en-S09-offline.png` | Floating Buddgy button over the left end of Continue: **F5**. In R9b this state was flagged only at 320 dark en |
| `hitTarget44` "1–31" (due-day chip, 32 px tall) | S17-addline 375-light-en | `G4-ui-evidence/rerun/375-light-en-S17-addline.png` | **F8**, newly visible: the add-line sheet now opens on Bills (plan content changed), not Everyday |
| `slugAriaLabel` `car`, `droplets`, `graduation-cap`, `house`, `smartphone`, `wifi`, `zap` | S17-addline | `G4-ui-evidence/375-light-en-S17-addline.png` | **F4 (UI-14) still holds.** The icon set differs because the sheet is for Bills |
| `stickyCtaOverlap` "Subscriptions" / "2,310 left of 2,310" / "Groceries" | S15-review 320, S18-missing-0 | `G4-ui-evidence/rerun/320-light-en-S15-review.png` | F5 and R9b's unconfirmed S18 overlap, with different plan lines |

### 2.2 R9b items that are now gone

| R9b item | G4 | Cause |
|---|---|---|
| **N3**: the partner-share slider (`partnerSharePct`) is never asked | **Gone.** "What share of the shared costs do you cover?" (50%) appears in all 4 re-run slider runs and 5 of 8 full-run slider runs (the other 3 = load). Main walk now also reaches the `securityLean` slider (`S12-slider-12`) in every variant | STU-03 fix (6805a6c). `G4-ui-evidence/375-light-en-slider-S12-slider-4.png` |
| **N2**: Tab leaves the needIncome alert | **Gone, by design.** "Use my data" on a no-income account no longer raises the alert (`needIncomeAlertOnUseMyData: false`, 3 of 3) | ENG-21 fix (329298a removed the alert from `PlanFlow`). The script captures nothing after "Use my data" now, so the screen that replaced the alert was not measured |
| `focusInvisible` (17 distinct, all N2) | 0 | as above |
| `radiogroupNoTabStop` on "Is it in the accounts you track here?" | still at 375-light-en (S12-amounttoggle-11); gone from the ar card positions | Card order changed. **F3 still holds** |
| `stickyCtaOverlap` "Continue" on S12 cards; S14/S15 "Grow & give" at some widths; S17-segment "Estimate", "3.8%", "Shopping" | gone from those records | Changed card order and plan content; S17-segment overlap was unconfirmed in R9b |
| `hitTarget44` "Profile menu. 1 thing needs you" | label is now "Profile menu" (still 36×36, F8) | Account state, not a fix |

### 2.3 R9b findings that still hold

F1 (UI-05 `history.back()` leaves for `/flow`: 36/36 measured, 8/8 in the re-run), F2 (opener chips overflow in en: `379>320` and chip overflow 320-390, same three chips), F3, F4, F5, F6 (metric-only), F8, F9 (axe `color-contrast` light theme on S07 / S17-segment: 4 records), N1 (conflict title punctuation), N4 (S18 soft 404, `page-has-heading-one` ×3), `arabicNotApplied` ×16 (by design, Arabic onboarding stays LTR).

Totals, full run (R9b → G4): records 799 → 790, flagged 721 → 708, `chipOverflow` 119 → 107, `hOverflow` 20 → 12, `historyBackLeavesFlow` 40 → 36, `radiogroupNoTabStop` 28 → 18, `stickyCtaOverlap` 61 → 42, `slugAriaLabel` 3 → 2, `textClipped` 4 → 3, `focusInvisible` 3 → 0, axe `color-contrast` 5 → 4, `page-has-heading-one` 3 → 3. The drops in `hOverflow`, `chipOverflow` and `historyBackLeavesFlow` come from the states lost to load. Re-run against the same 10 R9b variants: `chipOverflow` 30 → 30, `hOverflow` 10 → 10, `historyBackLeavesFlow` 8 → 8, `textClipped` 2 → 2, `slugAriaLabel` 1 → 1, axe unchanged; `hitTarget44` 151 → 157, `stickyCtaOverlap` 24 → 27, `radiogroupNoTabStop` 8 → 5, `focusInvisible` 1 → 0, `noSliderCard` 4 → 0 (items in 2.1 and 2.2).

## 3. Studio amount fields (custom_numpad off, IOS-01/02/05)

| Test | What it checks | Result |
|---|---|---|
| **I-N4** (new, `@native-sim`) | Fake iOS bridge (`Capacitor.isNativePlatform()` true), Studio "Save more" → income amount. `/api/flags` for the user: `custom_numpad` **absent (= off)**. Field: `{"tag":"INPUT","inputMode":"decimal","type":"text","readOnly":false}`. A tap opens **no NumberPad dialog and no pad scrim**. 8000 typed and saved; reopened from the Known sheet it still has `inputMode` decimal; cleared with `fill('')` it **stays empty**; 6500 typed shows 6500; select-all + Backspace empties it; 6500 is saved in the draft | **passed** (twice) |
| I-P1 (existing) | Web: amount read by the opener (8000), reopened from "I picked up", clear / retype 6500 / select-all + Backspace, saved | **passed** |
| I-P2 (existing) | Web: answered amount (5000) reopened from the Known sheet, clear / retype 4200 / select-all + Backspace, saved | **passed** |

All three run in the Chromium `mobile` project (390×844), with one worker, no retries, and a fresh `qa-e2e-i-*` user each. Every expect.soft passed, so there was no snap-back and the first digit was always taken.

**Answer:** yes, with the flag off the app path renders a real input with `inputMode` decimal in place of the custom pad. A prefilled number can be cleared and retyped, and the new number is saved. **Not shown here:** whether iOS / Android actually raise their decimal keyboard, and the Continue reach with that keyboard up. Both need a real device. The old I-N1 to I-N3 tests still assume the pad, so they were not run. They now apply only with `custom_numpad` on.

## 4. States skipped

Same as R9b: S05 native only (×20), S03 bank/wallet provider picker, S16 `blank-empty` (no screen behind Blank), S18 `!view → null` unreachable by URL, UI-03/04/06..10/12/15/16/18/19 need VoiceOver, native or manual steps. New gap: the S16 screen after "Use my data" on a no-income account (the alert is gone and the script does not capture what replaced it).

## 5. Harness notes (not app defects)

1. `flows.mjs` S09: `setOffline(true)` without a `finally`, so a failed click leaves the rest of the variant offline (section 1).
2. `cleanup()` logs `DELETE FAILED` and continues to the next variant, so a failed delete leaves 2 users alive. It should retry and confirm, or stop.
3. `/budget-setup` waits are fixed at 1.5 s plus a 15 s marker wait. Under a loaded database that is not enough.
4. The S16 step should capture the screen after "Use my data" now that the needIncome alert is gone.

## Final labels

- **Automated verification**: I-N4, I-P1, I-P2 passed. The numpad-off field type and inputMode, the absence of the pad, and clear / retype / save of a prefilled Studio amount were verified on the web layer and the simulated iOS bridge.
- **Manual verification required**: everything in sections 2.1 and 2.3 (screenshots for the owner). The metric-only overlaps on the new S12 cards should be checked by scrolling to the end by hand.
- **Native verification required**: the real decimal keyboard on iOS and Android, and Continue reachable with it up; S05; the UI ids listed in section 4.
- **Blocked**: none. The full-run states lost to load were all reached on the quiet re-run.
