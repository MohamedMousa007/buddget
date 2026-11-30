# G2 gate, stu-b + iOS: stu-5, stu-6, stu-7, ios-1 against dev.buddget.app

Run 2026-11-30, cloud QA session. Testing only: no app code changed; nothing pushed to `dev` or `main`.

## Preflight (all passed)

| Check | Result |
|---|---|
| `dev` HEAD | `46b6b20cec9149965a8e95382cccad41a1407f16` (= `claude/qa-gate-1130`) |
| dev.buddget.app serves it | `GET /api/health` → `{"commit":"46b6b20","region":"fra1"}`; Vercel deployment for that SHA: success |
| Supabase project in the app bundle | `tzioppxwsljhlglyducm` (only ref found in the served chunks) |

## Run settings

- Specs: `stu-5-entry`, `stu-6-seeded`, `stu-7-edge` (main config, `mobile` project, Chromium 390x844); `ios-1-scroll-prefill` (`playwright.ios.config.ts`: `iphone-se-webkit` 375x667, `iphone-15-webkit` 393x852, WebKit 2388).
- `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 --reporter=line,json --trace off`. The `json` reporter was added next to `line` because `line` alone replaces the config's JSON output; it does not change what is printed. The first stu-5 run had `line` only, so its 9 tests have no annotations (see the safety notes).
- One spec file per run. After each run: `cleanup.ts --mine`, then `--check-mine` returned **0 left** every time.
- AI stubbed everywhere: the guard's `/api/budget/ai` stub in every file; E8/E9 fulfil `/api/buddgy/turn` themselves. No `realAi` / `@real-ai` test is in these four files.
- One-off failures were rerun alone (`-g`) and the rerun result is listed next to the first.

## Safety counts

| Count | Value | How measured |
|---|---|---|
| Synthetic users created | **77** (`qa-e2e-*@buddget-qa.test`, `createConfirmedUser` only) | ledger `e2e/.qa-users.local.txt`, 77 unique |
| Users left | **0** | `cleanup.ts --check-mine` after every file and at the end |
| Guard email hits | **0** | no "email-capable auth endpoints were attempted" in any log; no test failed on the guard |
| Real AI calls | **0** | `qa-ai` annotations: 67 annotated test runs, 93 stubbed calls, 0 real. The 9 un-annotated first-run stu-5 tests have no real-AI path (no `realAi`, no `'real'` mode; E8/E9 answer the chat route themselves) |
| UI sign-up / OTP / magic link / reset | none used | cookie sign-in via the auth API (`HOSTED` path) |

Two runs (stu-5 run 1, stu-7 run 1) each left 1 user on the server after the file. This was the `email_exists` infrastructure case below: the first `POST /auth/v1/admin/users` created the user, but the fixture received a 422 and never owned it. `cleanup.ts --mine` deleted both straight away, and `--check-mine` then returned 0.

## Summary

| Spec | Tests | Final pass | Fixed-confirmed | REGRESSION? | Infra / flake |
|---|---|---|---|---|---|
| stu-5-entry | 9 | 8 + E9 on rerun | E1 (ENG-21) | none | E9 run 1 (`email_exists`) |
| stu-6-seeded | 3 | 2 (S5 on rerun) | S7 (STU-07) | S5 run 1 (skeleton hang, intermittent) | |
| stu-7-edge | 38 | 37 (incl. 5 reruns) | E1 (ENG-21) | **STU-11 not fixed for back / full navigation**; L-started-back run 1 (plan without its income record, intermittent); skeleton hang x3 (intermittent) | C-save-notright run 1 (`email_exists`) |
| ios-1 (x2 devices) | 20 | 10 | I-N1, I-N2, I-N3 on both devices (IOS-01); I-P1, I-P2 pass (IOS-02) | none | I-W1, I-W2: known R8 F8, not new |

## Per-test results

Status legend:
- **pass**: assertions held. For a pinned known bug that is not on the fixed list, the pin still holds.
- **fixed-confirmed**: a pinned-defect assertion now fails, and the error or screenshot shows the corrected behaviour.
- **REGRESSION?**: unexpected; evidence attached.
- **infra**: failure outside the app.
- **known (pre-existing)**: matches an earlier round's finding.

### stu-5-entry (Chromium mobile)

| Test | Result | Notes |
|---|---|---|
| E1 Template "Use my data" with no income | **fixed-confirmed (ENG-21)** | Expected the alert "Add your income under Flow first…". Instead the builder opened with 7 empty segments and "Finish and review" disabled. Commit 329298a removes that dead end on purpose. The spec's alert expectation is stale and needs flipping |
| E2 Template "Use my data", income 9,000 | pass | 10 lines (Safety net 2,951, Buffer 2,456, Everyday 8 lines) |
| E3 only "Use my data" / "Start empty" | pass | finding note (legacy builder flag) |
| E4 Blank, skip segment | pass | |
| E5 empty Blank draft deleted | pass | |
| E6 Continue New budget | pass | |
| E7 Copy a plan | pass | |
| E8 chat → Open the budget builder | pass | |
| E9 chat → Build it here | infra in run 1, **pass** on rerun | run 1: `POST /auth/v1/admin/users -> 422 email_exists` on a fresh random email (create replayed; see below) |

### stu-6-seeded (Chromium mobile)

| Test | Result | Notes |
|---|---|---|
| S5 STU-05 bills "Not right" | run 1 **REGRESSION? (intermittent)**, rerun **pass** (STU-05 pin holds, not on the fixed list) | run 1: `/budget-setup` stayed on its 4-card loading skeleton for over 30 s (no "Save more"). Not reproduced. Same symptom as the three in stu-7 below |
| S6 STU-06 declined card keeps knownHighApr | pass (STU-06 pin holds) | STU-06 is not on the fixed list |
| S7 STU-07 couple → "Just me" | **fixed-confirmed (STU-07)** | `today: the remembered partner role survives — Expected "shares", Received undefined`: after "Just me", `known.partnerRole` is cleared. The test stops there, so the Rent line (should be the full 6,000) was not observed |

### stu-7-edge (Chromium mobile)

| Test | Result | Notes |
|---|---|---|
| E1 ENG-21 no income, natural path | **fixed-confirmed (ENG-21 path A)** | `blank income: expected Continue disabled, received enabled`. The income card opens prefilled at **0** (onboarding `noIncomeDeclared`) with Continue enabled. Evidence `G2-stu7-E1-ENG21-income-0-continue-enabled.png` |
| L-started-tab | pass | before 0, after 0; return shows the chooser |
| L-started-back | run 1 **REGRESSION? (intermittent)**; rerun pass with the STU-11 pin holding | run 1: after 10 s there were 0 plans; on return a draft "New budget" (income 7,000) was on the Budget page, but **0 `income_sources` rows** (expected 1 reused). Evidence `G2-stu7-L-started-back-run1-no-income-record.png`. Rerun: a draft was written after leaving (after = 1) |
| L-started-goto | run 1 **REGRESSION? (intermittent)** skeleton hang; rerun pass with the **STU-11 pin holding** (after = 1 draft) | `G2-stu7-L-started-goto-run1-skeleton.png` |
| L-hang-tab | pass | after 0, chooser on return |
| L-hang-back | pass with the **STU-11 pin holding**: after 1 draft | see the STU-11 note |
| L-hang-goto | pass with the **STU-11 pin holding**: after 1 draft | see the STU-11 note |
| L-fallback-tab / -back / -goto | pass | after 1 draft (fallback plan saved before leaving, as designed) |
| T1 double tap last Continue | pass | |
| T2 double tap Build now | pass | |
| T3 double tap Activate | run 1 **REGRESSION? (intermittent)** skeleton hang; rerun **pass** | `G2-stu7-T3-run1-skeleton.png` |
| T4 reload half-filled card | pass | |
| T5 two tabs | pass | last write 9,000 in the draft, but the build was sized on 7,000 (annotation; the spec allows it) |
| T6 offline build | pass | |
| C-save-right / C-goal-right / C-goal-notright / C-debt-right / C-debt-notright / C-mixed-right / C-mixed-notright | pass | |
| C-save-notright | infra in run 1 (`email_exists`), **pass** on rerun | |
| N1 Not sure (debt, own, toddler) | run 1 **REGRESSION? (intermittent)** skeleton hang (no "Get out of debt"); rerun **pass** | 9 of 14 skipped |
| N2 Not sure (goal, business, school) | pass | |
| B1 Build now at 85% | pass | first shown at 85% after 13 cards |
| O1 opener 1,000 cap | pass | |
| P-USD, P-EGP | pass | ONB-02 note: `profile.country` null for "Other" |
| P-types, P-own, P-paid, P-family | pass | |
| P-debt40, P-debt60 | pass | 36% and 50% warnings present |
| P-zakat | pass | STU-10 (only via the opener) unchanged |
| P-history | pass | |

#### STU-11 (R4 B10): REGRESSION? / fix not effective for two exits

STU-11 is on the fixed list. Across both runs, leaving mid-build by **browser back** or a **full navigation** still wrote a draft plan after the user left. Leaving by the **in-app Flow tab** wrote none.

| Exit | as the build starts | 12 s into a hanging refinement |
|---|---|---|
| Flow tab | 0 plans ✅ | 0 plans ✅ |
| browser back | run 1: 0 at +10 s, then a draft with no income record; rerun: 1 draft ❌ | 1 draft ❌ |
| full navigation (`page.goto('/flow')`) | rerun: 1 draft ❌ (run 1 hit the skeleton hang) | 1 draft ❌ |

Activation stayed safe: there was never more than one plan, nothing was activated, and `active_plan_id` stayed null. The pin did not turn red, because the spec only annotates STU-11 (`knownBug` + `<= 1`). The design note in the spec is "StudioPage.tsx:243: no plan after leaving mid-build". d2d0b20 ("cancel the build on pagehide only") was expected to cover the full-navigation exit. The evidence is the `STU-11:` annotations in `G2-evidence/G2-results.jsonl`.

#### `/budget-setup` stuck on the loading skeleton (intermittent)

There were 4 hits in 57 Chromium test runs: S5, L-started-goto, T3 and N1, all in first runs. None reproduced on rerun.

What happens: after a cookie sign-in, the service-role seed and `goto('/budget-setup')`, `<main>` stays on four grey placeholder cards for more than 30 s, so neither the intent chooser nor the Budget page ever renders. The snapshot shows an empty `main`.

It could be app-side (a load that never resolves) or caused by the runner and network. It is listed as REGRESSION? so someone checks it. Evidence: `G2-stu7-*-run1-skeleton.png`.

### ios-1-scroll-prefill (WebKit iPhone emulation)

| Test | SE 375x667 | iPhone 15 393x852 | Notes |
|---|---|---|---|
| I-W1 onboarding + AddAccountSheet + opener | soft fail: **known (R8 F8)** | soft fail: **known (R8 F8)** | Only the **overlay** keyboard model fails: step 1 name, step 4 take-home and custom payday, and the opener. Continue sits below the visible area at maximum scroll, the R8 F8 finding. Every no-keyboard and **shrink** check passes. Native verification required |
| I-W2 Studio every screen | soft fail: **known (R8 F8)**, 6 overlay checks | soft fail: **known (R8 F8)**, 5 overlay checks | opener, income, housing, childcare, cardPayFull, savingsOnHand (SE). No other failures |
| I-W3 review and sheets | pass | pass | review end: last row 438 vs bar 455 (SE), 623 vs 640 (15) |
| I-P1 opener amount reopened ("I picked up") | **pass: IOS-02 fixed-confirmed (web)** | **pass** | R8 F4: `fill('')` snapped back to 8000 and typing gave "80006500". Now clear, retype and select-all + Backspace all work, and the new value is saved |
| I-P2 Known-sheet amount reopened | **pass: IOS-02 fixed-confirmed (web)** | **pass** | same as I-P1 |
| I-P3 stepper default | pass | pass | dependents starts at 1 |
| I-P4 slider default | pass | pass | touch-action `pan-x pan-y` |
| I-N1 owner route on the pad (@native-sim) | **fixed-confirmed (IOS-01)** | **fixed-confirmed (IOS-01)** | Spec waits for the pad trigger `button[aria-label^="Balance today"]`. With the simulated iOS bridge the Cash sheet now has a plain `textbox "Balance today"`, no pad, and **"Add account" fully visible**. Evidence `G2-ios-I-N1-se-plain-input-no-pad.png` |
| I-N2 reopened amount on the pad | **fixed-confirmed (IOS-01)** | **fixed-confirmed (IOS-01)** | Studio income is a plain `textbox "What do you take home in a normal month?"` (no pad button). The pad-specific IOS-02 path (F3, "80006500") no longer exists while `custom_numpad` is off |
| I-N3 LineSheet on the pad | **fixed-confirmed (IOS-01)** | **fixed-confirmed (IOS-01)** | same: plain input |

The I-N* specs and the stu-7 E1 / stu-5 E1 expectations are now stale: they assert the old behaviour. They need flipping, or the I-N* tests need `custom_numpad: true` forced, to keep covering the pad behind the flag.

## IOS-02: can a prefilled amount be cleared and retyped?

**Yes, on the web path. Verified in WebKit on both iPhone SE and iPhone 15 emulation.**
- I-P1 (an amount read by the opener, reopened through "I picked up → Change") and I-P2 (an answered amount reopened from "What I know"):
  - `fill('')` leaves the field empty;
  - typing then shows only the new number;
  - select-all + Backspace empties it;
  - the replacement is saved in the draft.
- In R8 every one of these snapped back to the old value (F4).
- Under the simulated iOS bridge (I-N1..N3), money fields now render as the same plain input, because the custom NumberPad is off by default. So the pad's "first digit cannot change" case (F3/F5) is no longer reachable.

**Native verification required:** real iPhone WKWebView and real OS keyboard, on the reopened Studio income and the LineSheet amount.

## Infrastructure notes

- `email_exists` on create, seen twice (stu-5 E9 and stu-7 C-save-notright, both first runs). `qaEmail` is time plus random, so a real collision is implausible. The likely cause is that the create POST was replayed on the way (the agent proxy), so the first attempt created the user and the second got a 422. The fixture then never owned that user. `cleanup.ts --mine` caught both, and the final count is 0. Both tests passed on rerun.
- WebKit needed `npx playwright install webkit` plus `install-deps webkit` on this runner. Chromium was left untouched.

## Evidence (`G2-evidence/`)

- `G2-results.jsonl`: every test run (run, title, project, status, duration, annotations including `qa-ai` counts, first error lines).
- `G2-stu7-E1-ENG21-income-0-continue-enabled.png`: ENG-21 fixed.
- `G2-stu7-L-started-back-run1-no-income-record.png`: draft plan on return, 0 income records.
- `G2-stu7-{L-started-goto,T3,N1}-run1-skeleton.png`: the intermittent skeleton hang.
- `G2-ios-I-N{1,2,3}-se-plain-input-no-pad.png`: IOS-01 fixed (no pad; Continue / Add account visible).
- `G2-ios-I-W{1,2}-se-F8-overlay.png`: end state of the known F8 overlay checks.

The stu-5 E1 and stu-6 S5/S7 first-run screenshots were overwritten by the reruns before they were copied. They are described above from the logs and from viewing them during the run.
