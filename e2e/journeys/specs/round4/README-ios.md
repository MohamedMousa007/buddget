# IOS-1: iOS "can't reach Continue" and "prefilled number I can't edit"

**Emulation only. Native verification required on a real iPhone / WKWebView.** Nothing here has been run yet.

- Spec: `ios-1-scroll-prefill.spec.ts`.
- Config: `../../playwright.ios.config.ts`, with projects `iphone-se-webkit` (375x667) and `iphone-15-webkit` (393x852). Each runs on WebKit with touch and mobile on, 1 worker, 0 retries.
- Candidates and file:line evidence: `docs/qa/campaign-2026-11-30-onboarding-budget/discovery/ios-scroll-prefill.md` (S1-S10 scroll, P1-P7 prefill).

Run against dev.buddget.app only (`guard.ts` refuses anything else):

```
npx playwright install webkit
QA_BASE=https://dev.buddget.app npx playwright test -c e2e/journeys/playwright.ios.config.ts
```

The spec also matches the main config's Chromium `mobile` project (390x844). Use that as a fallback if the fake WKWebView bridge (`asNative`) does not take in WebKit. Note that an unfiltered run of the main config also picks this spec up, under Chromium with its retries.

## How to read a result

- Assertions state the expected behaviour. The checks on a suspected defect are `expect.soft`, so one run reports every finding and still verifies persistence. **A soft failure is a finding, not a broken test.** No `known-bug` pins: none of these candidates has been seen at runtime yet.
- Annotations: `S1`/`S2`/`S3` record the CTA geometry and what covered it. `P1`-`P4` record the values seen. `scroll` records the scroll state after each sheet closes. `coverage` records which Studio control kinds were met.
- Keyboard: the OS keyboard cannot be emulated, so each check runs with two simulations.
  - `shrink`: viewport −300 px plus a `visualViewport` resize. This is Android-like.
  - `overlay`: `visualViewport.height` is stubbed −300 px and the layout is unchanged. This is what WKWebView does.

  The keyboard checks are geometric: the CTA's bottom must be within the visible height after scrolling.
- `env(safe-area-inset-*)` is 0 in emulation. On `iphone-15-webkit` the spec reserves 34 px at the bottom by hand. The double top inset on `/start` (S4) cannot show here.
- `I-N*` (tag `@native-sim`) fake the iOS bridge so the app code path renders, and inject the CSS from `BuddgetViewController.swift:58`. With `custom_numpad` off (the default since ce4153c) money fields are real inputs with `inputMode` decimal, and the tests assert that no NumberPad opens. They do not reproduce WKWebView scrolling, `bounces = false` or a real keyboard.

## Tests and candidates

| Test | What it checks | Candidates |
|---|---|---|
| I-W1 | Onboarding steps 1-5 (web) and the AddAccountSheet (Cash). Each Continue is reachable and uncovered with no keyboard, and with each keyboard simulation on the name, balance, take-home and custom-day fields. The page scrolls to its end after the sheet closes. Income is saved on the server. Then "Build my budget" leads to the Studio opener, whose Continue is checked with the textarea focused, and to the first question | S5, S6, S7, S4 (only partly: insets are 0) |
| I-W2 | Every Studio question screen until review, measured with all of the screen's fields filled (its longest state): Continue reachable and uncovered, the document scrolls to its end, and amount screens also pass with each keyboard simulation. The control kinds met are recorded | S5, S7, S9 |
| I-W3 | Review: the sticky CTA is uncovered and the last segment row does not run under it (R5 F5). Adjust sheet, segment page, LineSheet (Save reachable after blur; hidden by design while typing) and Add-line sheet each pass with and without the keyboard. After each close, the page is not scroll-locked and scrolls | S3, S2 (web side), S6, S7 |
| I-P1 | An amount read by the opener, reopened via "I picked up" → Change. Clearing with `fill('')` must leave it empty; typing after that must show only the new number; select-all + Backspace must empty it. The replacement is saved in the draft | **P1** |
| I-P2 | The same, reopened from the Known sheet ("What I know" → Change) | **P1** |
| I-P3 | A stepper default (payday / dependents) shows its `defaultFor` value, moves with Less/More, and the moved value is saved | P3 |
| I-P4 | A slider default moves (keyboard) and is saved. Its computed `touch-action` with the app CSS injected is recorded | P4 |
| I-N1 | **The owner's route in the app, `custom_numpad` off (default since ce4153c):** onboarding with Cash ("Balance today"), take-home, Automate, Build my budget, then the Studio "Not right" income card and the income amount. Every money field is a real input with `inputMode` decimal and no NumberPad opens; "Add account" and Continue are reachable. Values are saved (server income 5000; draft income 8000) | **S1** / IOS-01 (fixed by the flag), S6, S7 |
| I-N3 | The app Studio walked to review (every amount a real input). In the LineSheet: a real input, the typed 1234 replaces the prefill, Save reachable once the keyboard closes, 1234 saved | **S2**, **P2**, S1, S7 |
| I-N4 | (G4, 2026-11-30) The app path with `custom_numpad` off (ce4153c, the default): the Studio income amount is a real input with `inputMode` decimal, no NumberPad opens on tap, and a reopened prefill clears, retypes and saves. Records the user's `custom_numpad` flag | IOS-01/02/05 |

I-N2 (a reopened Studio amount on the pad) was removed: with the flag off it is the same check as I-N4. The NumberPad itself (R8 F1-F5) is no longer covered, since it shows only with `custom_numpad` on; a test forcing the flag would need a `page.route` on `/api/flags` and would still hit R8's open pad findings.

## Not covered here

- The real OS keyboard and WKWebView behaviour: whether the page scrolls past the keyboard with `bounces = false` and no Keyboard plugin.
- The double safe-area top on `/start` (S4).
- Dragging the range thumb (P4).
- Android hardware Back closing the pad.

For each of these: **Native verification required** on iPhone SE and iPhone 15, through the Studio reached from onboarding.
