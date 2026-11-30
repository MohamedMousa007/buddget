# R8: iPhone WebKit, scroll and prefill (IOS-01..04)

**This is WebKit emulation on Linux (Playwright 1.65.1, WebKit 2388), not the iOS app's WKWebView.** The viewports are iPhone sized, touch is on, and `env(safe-area-inset-*)` is 0. The keyboard is simulated. The "app path" tests (I-N*) use a fake Capacitor bridge so that money fields render as the in-app NumberPad. Nothing here replaces a run on a real iPhone; every finding below still needs **Native verification**.

| Item | Value |
|---|---|
| Date | 2026-11-30, cloud `qa-runner` |
| Target | https://dev.buddget.app. `dev` HEAD `7e3fb65b` has a successful Vercel deployment; the bundle's Supabase project is `tzioppxwsljhlglyducm`, the same project the run seeds |
| Spec | `e2e/journeys/specs/round4/ios-1-scroll-prefill.spec.ts` at `a4f31f3f`, run with `e2e/journeys/playwright.ios.config.ts` |
| Command | `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 npx playwright test -c e2e/journeys/playwright.ios.config.ts e2e/journeys/specs/round4/ios-1-scroll-prefill.spec.ts --reporter=line,json --trace off` (path filter added, see "Deviations") |
| Runs | Two full runs with identical results. Run 2 exists only to regenerate screenshots, see "Deviations" |
| AI | Stubbed. 0 real `/api/budget/ai` calls in either run (guard annotation `qa-ai: real 0` on every test) |
| Email guard | 0 hits on the five GoTrue email endpoints. The grep gate (`signupOtp\|generateLink\|signInWithOtp\|resetPasswordForEmail` on round4) printed nothing |

## Synthetic users

- Only `qa-e2e-*@buddget-qa.test` users, created confirmed through the admin API and signed in with an API session cookie.
- At most **1** existed at a time. The count was sampled every 30 s during both runs and was never above 1.
- `cleanup.ts --check-mine` reported 0 before the job and 0 after `--mine`, both after each run and after the probe. The final reading was `still on the server 0`.
- Stop rules: none triggered. No `STOPPED.md` was written.

## Results per project

The counts are the same in run 1 and run 2.

| Project | Passed | Failed | Skipped |
|---|---|---|---|
| iphone-se-webkit (375x667) | 0 | 9 | 1 (I-P4: "no slider screen reached on this path") |
| iphone-15-webkit (393x852) | 0 | 9 | 1 (I-P4, same reason) |

"Failed" here does not mean "broken". Each failure falls into one of three kinds:
- a **real finding**, from a soft or hard assertion on a suspected defect;
- an **emulation or measurement artifact**;
- a **spec gap**: the spec does not match the current flow, so the test stopped before its checks.

The table below sorts every failure into one of these. To separate the kinds, I ran a small supplementary probe: 3 tests per project, the same guard, one user at a time, not committed. Its numbers are quoted as "probe".

## Findings mapped to IOS-01..04 and the discovery candidates

| # | Maps to | What the run showed | Where | Evidence | Verdict |
|---|---|---|---|---|---|
| F1 | **IOS-01 / S1** | Studio income on the NumberPad: while the pad is up, Continue lies under the pad. Its hit target is the pad's scrim layer (`inert=true`), so the page is inert. The pad has **no Done key** (`doneKey: 0`), `body{overflow:hidden}` is set, and the computed `touch-action` of the pad root, scrim and handle is `pan-x pan-y` once the shell CSS is injected (S11). Probe: with the pad up, the Continue button's box starts at y=969, below the 667 / 852 px screen, so it is **not on screen at all** and the page cannot scroll to it | I-N3, both projects; probe PC | `se-probe-PC-1-pad-up-first-entry.png`, `15-probe-PC-1-...`, `se-I-N3-studio-income.png` | **Confirmed in emulation** |
| F2 | **IOS-01 / S1 + S6** | Onboarding AddAccountSheet (Cash) on the pad: the centre of "Add account" is hit by `button[aria-label="Close number pad"]`, the transparent scrim. **A tap on "Add account" while the pad is up lands on the scrim, and the scrim's only action is to close the pad.** No Done key. After the pad is closed with a tap on the empty area, "Add account" is reachable, and the pad closes on that tap (no soft failure on `padClose`) | I-N1, both projects | `se-I-N1-addaccount-sheet.png`, `15-I-N1-addaccount-sheet.png` | **Confirmed in emulation** |
| F3 | **IOS-02 / P1** (app path) | A reopened Studio income (8000, Known sheet → Change) on the pad. Each Delete gives **800 → 80 → 8 → 8000**: the field snaps back to the old answer as soon as it is empty. Typing 6500 then shows **80006500**. With the pad there is no way to get from 8000 to 6500. Same on both phones | probe PC (I-N2 could not reach this point, see G2) | `*-probe-PC-2-after-4-deletes.png`, `*-probe-PC-3-after-typing-6500.png` | **Confirmed in emulation** |
| F4 | **IOS-02 / P1** (web path) | A reopened income (from "I picked up", 8000; from the Known sheet, 5000). `fill('')` leaves the old value. Typing after it **appends** (8000 → "80006500"). Select-all + Backspace also snaps back to the old value. Only replacing the whole text in one step works | I-P1, I-P2, both projects (3 soft failures each) | `*-I-P1-reopened-income-web.png`, `*-I-P2-known-sheet-income-web.png` | **Confirmed** |
| F5 | IOS-01 / S3 (new place: Studio question pages) | iPhone SE: on the Studio opener and on the income question, the centre of Continue is under the tab bar's **Quick add (+)** button. The probe scrolled to the very end of the page (`scrollY == maxY`), and Quick add [595-649] still overlaps Continue [575-623] at the button's centre, so Continue cannot be scrolled clear of the bottom bar on SE. On iPhone 15 the opener's Continue clears it at the end of the page (probe), but the income screen's Continue was measured under Quick add after the pad closed (I-N3, 753-801 vs 780-834) | I-W2 and I-N3 (SE), probe PB | `se-probe-PB-opener-end.png`, `se-I-W2-studio-opener.png` | **Confirmed for SE in emulation**. iPhone 15: needs a device |
| F6 | S7-like (not a lock) | After closing the AddAccountSheet (app path, SE) and on the review and Studio income screens, `scrollTo(scrollHeight)` stopped short of the computed maximum (63 of 144; 243 of 280; 219 of 273). `body` was **not** locked (`overflow ""`). The screenshots show the CTA reachable, so this is likely a layout or measurement effect rather than a scroll lock | I-N1 SE, I-W3 SE, I-N3 15 | `se-I-W3-review.png` | Inconclusive; low |
| F7 | S3 (review) | The spec reports the last segment row under the sticky CTA (`lastBottom 657` vs `barTop 527`). In the screenshot at the end of the page, the last row ends above "Check 3 flagged" with no overlap, so the spec's row or bar selectors likely picked the wrong elements | I-W3 SE | `se-I-W3-review.png` | **Not confirmed** (likely a selector artifact) |

### Artifacts (not findings)

| # | Test | What failed | Why it is an artifact |
|---|---|---|---|
| A1 | I-W1, both projects; I-W2 iPhone 15 | "step 1 Continue / opener Continue: centre covered by div" | Continue was **disabled** (empty name or empty opener). WebKit hit-tests a disabled button to its parent. Probe PA: the same button reports `hitIsEl: true` as soon as it is enabled. The hard assertion stops I-W1 at its first check, so its keyboard and AddAccountSheet checks never ran (see G1) |
| A2 | I-N1 iPhone 15 ("Add account" 788-836 vs visible 818); I-W3 iPhone 15 (Adjust sheet send 784-832 vs 818) | "outside the visible area" | The spec reserves 34 px by hand for the home indicator, but `env()` is 0, so the sheet does not pad itself. In the screenshot "Add account" is fully on screen. **S4 / IOS-04-class question: needs a device** |

### Spec gaps: checks that did not run

| # | Test | Why | Effect |
|---|---|---|---|
| G1 | I-W1 | Stops at A1 (hard `reach` on a disabled Continue) | The onboarding keyboard checks (S5) and the web AddAccountSheet checks did not run |
| G2 | I-N2 | Fills only the income amount. The income screen now also asks "How do you earn it?", pay stability and job security (chips), so **Continue stays disabled** (`se-I-N2-continue-disabled.png`) | P1 on the pad was not checked by the spec. The probe covered it (F3) |
| G3 | I-P1 (trailing) | After the soft P1 checks, the same unanswered chips keep Continue disabled, so the "saved in the draft" step timed out | The draft save of the replacement was not verified |
| G4 | I-P3 | After "Family", the screen asks "How does your partner fit in?" before any stepper, so the stepper locator finds nothing (`*-I-P3-stepper-not-reached.png`) | **IOS-03 / P3 not exercised** |
| G5 | I-P4 | No slider screen on the default walk | P4 not exercised (skipped) |
| G6 | I-N3 | Stops at F5 (hard `reach` after the pad on SE) and at F6 (iPhone 15) on the first Studio screen | **IOS-02 / P2 (LineSheet pad prefill) and S2 (LineSheet Save hidden) were not reached** |

I did not fix G1-G6. Each fix needs new answers or a change to the flow logic in the spec, which is beyond "selectors and waits".

## The simulated-app (NumberPad) questions

1. **Is Continue covered or unreachable while the pad is open?** Both.
   - On Studio question pages, Continue is under the pad, the page is inert and scroll-locked, and its box is below the screen edge (F1).
   - In the AddAccountSheet, "Add account" is visible but its centre is covered by the scrim (F2).
   - The pad offers no Done, Next or OK key on any of the screens tested.
2. **Does a tap on Continue only close the pad?** Yes, where Continue is visible at all.
   - In the AddAccountSheet the element under the "Add account" centre is the pad's scrim (`Close number pad`). Tapping there closes the pad and does not add the account (F2).
   - On Studio pages Continue cannot be tapped at all while the pad is up, because it is off screen and the page is inert (F1).
3. **Can a prefilled amount be changed (IOS-02)?** **No, not on the pad.**
   - Deleting down to empty brings back the old value, and digits append to it: 8000 → 80006500 (F3).
   - On the web path, only replacing the whole text in one step works (F4).
   - The LineSheet case (P2) was not reached (G6).

## Not covered: native verification required

The following were not covered by this run and need a real iPhone SE and iPhone 15:
- real WKWebView scrolling with `bounces = false`;
- the real OS keyboard;
- safe-area insets (S4 / IOS-04, A2);
- swipe-to-dismiss on the pad (S11);
- IOS-03 (G4), P2 / S2 (G6) and P4 (G5).

## Deviations from the brief (all in the test harness; nothing in `src/`)

1. **`e2e/journeys/playwright.ios.config.ts`: `serviceWorkers: 'block'`.** On the first smoke test, a user with `onboarding_v1` forced off still landed on `/start`. In WebKit, requests made by the site's `/sw.js` bypass Playwright's `context.route`, so the flag stub never applied; Chromium routes them, so the problem never showed there. The same applies to the `/api/budget/ai` stub. The native app never registers the service worker (`usePwaUpdate.ts:47`), so blocking it is also closer to the app. No selector, wait or expected value was changed in the spec.
2. **Path filter added to the command.** The config's `testMatch: /ios-.*\.spec\.ts$/` also matches `round2/ios-sms-settings.spec.ts`, which is outside R8 and outside the round4 email guard. The first unfiltered start ran 1 of those tests. I stopped it with SIGINT; its user was cleaned up and `--check-mine` showed 0.
3. **Run 2 and the probe.** My probe wrote to the same `outputDir`, which Playwright clears at start, so run 1's failure screenshots were lost. I reran the identical command (run 2: same counts and same assertions). The evidence below comes from run 2 and from the probe. The probe spec is not committed.
4. WebKit needed `npx playwright install-deps webkit` (system libraries) before `npx playwright install webkit`.

## Evidence (`runs/R8-evidence/`; the prefix is `se-` or `15-`)

| File | Shows |
|---|---|
| `*-probe-PC-1-pad-up-first-entry.png` | F1: the pad up on Studio income; no Done key; Continue not on screen |
| `*-probe-PC-2-after-4-deletes.png`, `*-probe-PC-3-after-typing-6500.png` | F3: back to 8000, then 80006500 |
| `*-probe-PC-4-after-tap-on-continue.png` | The pad still open after a tap at the bottom of the screen; Continue was off screen |
| `*-I-N1-addaccount-sheet.png` | F2 context (failure state); A2 on iPhone 15 |
| `*-I-N3-studio-income.png` | F1 / F5 on the income screen after the pad |
| `*-I-P1-reopened-income-web.png`, `*-I-P2-known-sheet-income-web.png` | F4 |
| `se-probe-PB-opener-end.png`, `*-I-W2-studio-opener.png` | F5: Continue against Quick add at the end of the page |
| `*-I-W3-review.png` | F6 / F7 |
| `*-probe-PA-step1-filled.png`, `*-I-W1-onboarding-step1.png` | A1 |
| `*-I-N2-continue-disabled.png`, `*-I-P3-stepper-not-reached.png` | G2, G4 |

The failure screenshots are taken when a test ends, not at the moment of each soft assertion. The pad-up states are therefore shown by the probe screenshots.
