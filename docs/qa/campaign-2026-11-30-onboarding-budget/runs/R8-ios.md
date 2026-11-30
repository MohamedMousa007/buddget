# R8: iPhone WebKit, scroll and prefill (IOS-01..04)

**This is WebKit emulation on Linux (Playwright 1.65.1, WebKit 2388), not the iOS app's WKWebView.**
- The viewports are iPhone sized and touch is on.
- `env(safe-area-inset-*)` is 0.
- The keyboard is simulated.
- The app-path tests (I-N*) use a fake Capacitor bridge, so that money fields render as the in-app NumberPad, and they inject the CSS from `BuddgetViewController.swift`.

Every finding below still needs **Native verification** on a real iPhone.

| Item | Value |
|---|---|
| Date | 2026-11-30, cloud `qa-runner` |
| Target | https://dev.buddget.app. `dev` HEAD is `7e3fb65b` and has a successful Vercel deployment. The bundle's Supabase project is `tzioppxwsljhlglyducm`, the project the run seeds |
| Spec | `e2e/journeys/specs/round4/ios-1-scroll-prefill.spec.ts` with `e2e/journeys/playwright.ios.config.ts`, as fixed on this branch (see "Harness fixes") |
| Command | `QA_BASE=https://dev.buddget.app QA_WORKERS=1 QA_RETRIES=0 npx playwright test -c e2e/journeys/playwright.ios.config.ts --reporter=line,json --trace off` |
| AI | Stubbed. There were 0 real `/api/budget/ai` calls in every run (guard annotation `qa-ai: … real 0`) |
| Email guard | 0 hits on the five GoTrue email endpoints. The grep gate (`signupOtp\|generateLink\|signInWithOtp\|resetPasswordForEmail`) printed nothing before every run |

## Run history

| Run | Spec state | SE pass/fail/skip | 15 pass/fail/skip | Note |
|---|---|---|---|---|
| 1, 2 | as delivered (`a4f31f3f`) + service workers blocked | 0/9/1 | 0/9/1 | Identical. Most tests stopped at artifacts or spec gaps before their checks |
| 3-6 | council fixes, applied step by step | — | — | Used to remove the remaining artifacts, one at a time |
| **7 (final)** | all fixes (`fade455`) | **3 / 7 / 0** | **3 / 7 / 0** | Every test reaches its checks. **All 14 failures are soft findings**, with no artifacts and no hard stops |

In run 7, I-W3, I-P3 and I-P4 pass on both phones. The rest fail **only** on `expect.soft` checks of suspected defects. A soft failure is a finding, not a broken test (README-ios.md).

## Synthetic users

- Only `qa-e2e-*@buddget-qa.test` users were used. They were created confirmed through the admin API and signed in with an API session cookie.
- The count was sampled every 30 s during runs:
  - At most **1** at a time in runs 1-5 and 7.
  - In run 6, one test's user creation collided ("email_exists") and that user was left until `cleanup.ts --mine` removed it. The count reached **2** for a time. That is within the "more than 2" stop rule.
- After every run, `--mine` was run and then `--check-mine`, which reported **0**. The final reading was `still on the server 0`.
- No stop rule triggered, and no `STOPPED.md` was written.

## Findings (run 7, both phones unless noted)

| # | Maps to | What the run showed | Tests | Evidence | Verdict |
|---|---|---|---|---|---|
| F1 | **IOS-01 / S1** | Every money field on the NumberPad covers the step's Continue while the pad is up:<br>• onboarding step 4: Continue sits under the pad's **"2"** key<br>• Studio income and rent: under the **"5"** key<br>• reopened income: under "5"<br>Each time the page behind is `inert`, `body{overflow:hidden}` is set, and the pad has **no Done / Next / OK key** (`doneKey: 0`). With the injected app CSS, the pad root, scrim and handle compute `touch-action: pan-x pan-y` (S11; the same CSS ships in the app, `BuddgetViewController.swift:58`) | I-N1, I-N2, I-N3 | `*-probe-PC-1-pad-up-first-entry.png` | **Confirmed in emulation** |
| F2 | **IOS-01 / S1 + S6** | Onboarding AddAccountSheet (Cash): with the pad up, the centre of "Add account" is the pad's transparent scrim (`Close number pad`). Its only handler is `close` (`NumberPad.tsx:184-192`), so **a tap on "Add account" while the pad is up only closes the pad.** Tapping the empty area above the pad closed it in every test | I-N1 | hit-test + code (no screenshot catches the pad-up state in the sheet) | **Confirmed** by hit-test and code. The run did not make a real tap on "Add account" |
| F3 | **IOS-02 / P1**, app path | A reopened Studio income of 8000 on the pad:<br>• each Delete gives **800 → 80 → 8 → 8000**, because the empty field snaps back to the saved answer;<br>• typing 6500 then gives **"80006500"**.<br>The spec's hard check "the number shown is the number saved" **passed, so the draft saved 80,006,500 as the income**. Root cause: `ScreenStep.tsx:101` drops the key when the field is empty; `valueOf` (`:49`) falls back to `defaultFor` (`flow.ts:104`), which returns the saved answer; `nextValue` (`NumberPad.tsx:60`) appends | I-N2 (spec) and the earlier probe | `*-probe-PC-2-after-4-deletes.png`, `*-probe-PC-3-after-typing-6500.png`, `*-run7-I-N2-after-garbled-income-saved.png` | **Confirmed in emulation**. The wrong income is saved, not only shown |
| F4 | **IOS-02 / P1**, web path | A reopened income (from "I picked up", 8000; from the Known sheet, 5000):<br>• `fill('')` snaps back to the old value;<br>• typed digits append ("80006500");<br>• select-all + Backspace also snaps back.<br>Only replacing the whole text in one step works; the replacement is then saved | I-P1, I-P2 | `*-run7-I-P1-…`, `*-run7-I-P2-…` | **Confirmed** |
| F5 | **IOS-02 / P2 + S2** | Review → Everyday → Groceries LineSheet on the pad:<br>• **Save is not rendered while the pad is up** (`display:none`, `globals.css:745`), and there is no Done key (S2);<br>• the prefill "736" plus one digit gives **"7367"**: digits append to the prefill and never replace it (P2). The 2-decimal case, where every digit is a no-op, was not hit, because this prefill was an integer;<br>• Delete-all followed by 1234 is saved | I-N3 | `*-run7-I-N3-lineSheet-end.png` | **Confirmed** (append). The no-op case was not reproduced |
| F6 | IOS-03 / P3 | `dependents` starts at 1. The number is a plain span with no text entry; More moves it and the value is saved | I-P3 (pass) | — | Works as designed. The perception issue stays a UX note |
| F7 | P4 | `partnerSharePct` starts at 50, moves with the keyboard and is saved. Its computed `touch-action` is `pan-x pan-y` once the app CSS is injected | I-P4 (pass) | — | Web layer OK. Dragging the thumb needs a device |
| F8 | S5 (keyboard) | With the **overlay** keyboard model (layout unchanged, `visualViewport.height` −300), Continue lies below the visible area even at maximum scroll on every screen with a text field. Examples:<br>• Studio CTA at 475-523 on SE vs a visible 0-367;<br>• onboarding steps 1 and 4;<br>• the opener.<br>With the **shrink** model every CTA is reachable | I-W1, I-W2 | `*-run7-I-W2-studio-end.png` | **Inconclusive: native verification required.** The stub cannot model iOS panning the visual viewport under the keyboard, which is exactly the device question in S5 |

### Retracted after the council review

| Earlier claim | Why it does not hold |
|---|---|
| "On iPhone SE the Studio Continue is under Quick add even at max scroll" (old F5) | Both readings were taken mid-scroll: `html` is `scroll-smooth` (`globals.css:500`), and the spec read positions two frames later. At a settled maximum scroll, Continue is clear of Quick add. Main reserves 9rem for the tab bar (`AppShell.tsx:348`). See `se-probe-PB-opener-end.png` |
| Scroll "stopped short" after sheets close (old F6) and "last segment row under the sticky CTA" (old F7) | The same smooth-scroll artifact. Settled values in run 7: review end, last row 438 vs bar 455 on SE and 623 vs 640 on iPhone 15, so no overlap. Every `scrollsToBottom` check passes. See `*-probe-PD-review-end.png` and `*-probe-PD-segment-end.png` |
| "WebKit hit-tests a disabled button to its parent" (old A1) | The cause is `disabled:pointer-events-none` (`buttonVariants.ts:6`) in every engine. Disabled CTAs are now reported as "disabled, hit test skipped" |
| "A tap on Continue only closes the pad" on Studio pages | On Studio pages Continue lies under the pad's keys (F1), not under the scrim. The tap-only-closes behaviour is shown for the AddAccountSheet (F2) |

## The simulated-app (NumberPad) questions

1. **Is Continue covered or unreachable while the pad is open?** Covered, at every money field tested:
   - On onboarding step 4 and on Studio income, rent and the reopened income, Continue lies under the pad's keys, the page is inert and scroll-locked, and there is no Done key.
   - In the AddAccountSheet, "Add account" lies under the pad's scrim.
   - In the LineSheet, Save is not rendered at all.
2. **Does a tap on Continue only close the pad?** In the AddAccountSheet, yes: the element under "Add account" is the scrim, whose only action is to close the pad.
   - On Studio pages a tap there lands on a pad key and types a digit. For example, a tap aimed at Studio Continue on the SE hits "5".
   - The run tested this by hit-test, not with a real tap.
3. **Can a prefilled amount be changed (IOS-02)?** **No, not on the pad.**
   - A reopened amount snaps back when emptied, and digits append to it.
   - The appended value is **saved**: income 80,006,500 instead of 6,500.
   - LineSheet prefills also only append (736 → 7367).

## Harness fixes on this branch (test code only; nothing in `src/`, no expected value changed)

1. `playwright.ios.config.ts`:
   - `serviceWorkers: 'block'`. In WebKit, requests made by the site's service worker bypass `context.route`, so the flag and AI stubs never applied. The app never registers that service worker (`usePwaUpdate.ts:47`).
   - `testMatch` limited to `round4/ios-*`. It also caught `round2/ios-sms-settings.spec.ts`, which runs outside the round4 email guard.
2. Spec, from an independent two-agent council review. Each item is a measurement or flow fix:
   - Read settled geometry. Smooth scrolling is off during measurements, and the spec waits until the target stops moving (sheets slide in).
   - Scroll past a covering fixed or sticky bar the way a user would (to the end of the page if needed). A CTA still covered after that is reported as a finding.
   - Skip the hit test on disabled CTAs, which have `pointer-events:none`.
   - Inside dialogs, don't reserve the 34 px home inset by hand: `env()` is 0 here, so a sheet never lifts its footer. This stays a device check.
   - Answer the income card's chips (`incomeType`, `incomeStability`, `jobSecurity`) before Continue (I-P1, I-N2).
   - Route I-P3 to the dependents stepper card and I-P4 to the partner-share slider.
   - The native walk records reach failures as soft findings and keeps walking, so I-N3 reaches the LineSheet.
   - Measure the hidden LineSheet Save with a CSS locator.

## Not covered: native verification required

The following need a real iPhone SE and iPhone 15:
- real WKWebView scrolling with `bounces = false`;
- the OS keyboard and visual-viewport panning (F8 / S5);
- safe-area insets (S4 / IOS-04, and sheet footers);
- swipe-to-dismiss on the pad and on sheets (S11);
- a real tap on a covered CTA;
- dragging the slider thumb (P4);
- a 2-decimal LineSheet prefill (P2 no-op case).

## Evidence (`runs/R8-evidence/`; the prefix is `se-` or `15-`)

| File | Shows |
|---|---|
| `*-probe-PC-1-pad-up-first-entry.png` | F1: the pad up on Studio income; no Done key; Continue hidden |
| `*-probe-PC-2-after-4-deletes.png`, `*-probe-PC-3-after-typing-6500.png` | F3: back to 8000, then 80006500 |
| `*-run7-I-N2-after-garbled-income-saved.png` | F3: the walk continued after the garbled value was saved |
| `*-run7-I-P1-reopened-income-web.png`, `*-run7-I-P2-known-sheet-income-web.png` | F4 |
| `*-run7-I-N3-lineSheet-end.png`, `*-run7-I-N1-owner-route-end.png` | F1, F2, F5 (end-of-test state) |
| `*-run7-I-W1-onboarding-end.png`, `*-run7-I-W2-studio-end.png` | F8 (end-of-test state) |
| `*-probe-PB-opener-end.png`, `*-probe-PD-review-end.png`, `*-probe-PD-segment-end.png` | Retractions: CTAs clear at a settled maximum scroll |

Failure screenshots are taken when a test ends, not at each soft assertion. The pad-up states come from a one-off probe with the same guard, one synthetic user per test, not committed.
