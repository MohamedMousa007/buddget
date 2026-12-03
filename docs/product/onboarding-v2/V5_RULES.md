# Design v5: owner round 5 (2026-12-03)

These rules add to `V4_RULES.md`, which still applies. Prototype: `docs/mockups/onboarding-journey-v5/` (copied from v4). v1 to v4 are kept as history.

## The owner's pattern, as rules
1. **Bubbles hug their content.** A short line gives a short bubble, with no empty space beside the text. Kit: `.ob-say-bub` is content-width.
2. **The bubble sits next to what it points at.** It goes directly above a target in the lower half of the screen, or directly below one in the upper half. When a sheet is open, it goes just above the sheet's top edge. It never sits at the far end of the screen.
   - Kit: positioning is automatic from the screen's `.ob-spot` and the open sheet; `pos` is only the fallback.
   - `pos="mid"` and `pos="sheet"` keep their own rules; class `fixed` opts out.
3. **The highlight is larger than the target and pulses slowly**, like the v3 add-account pulse, now on every highlight.
   - The ring sits 6 px outside the target. On the + button it sits 12 px outside, so the teal button reads as highlighted.
   - The whole screen dims evenly, as in v4. With reduced motion on, nothing pulses.
4. **The tour bar is teal tour chrome.** It merges with the status bar into one teal strip, so it reads as outside the dimmed app.
5. **Labels name the step, not "Your money".** One list of 9 tour stops drives the tour bar, the bubble's step label and Finish setup progress: Flow, Accounts, Bank messages, Income, Subscriptions, Savings, Debts, Goals, Budget.
   - Each guide screen carries `data-tour="<stop>"`. Bubbles no longer take `chapter`/`step` attributes.
6. **No filler steps.**
   - Removed: "Now let me show you around"; the "open the menu" steps (the profile menu opens by itself, animated: `.ob-menu-open`); the budget branded pop-up (its empty state is enough); "Nothing here" for debts and savings; Rewards in the guide.
7. **Name the real features where they live.**
   - The + menu names receipt scan ("snap it, I fill it in"), voice and card.
   - Voice practice starts with the ring on the + button: "Hold + and say it". The real gesture is a 600 ms hold on +.
8. **Every result surface uses the current sheet design.** The voice practice result uses the current sheet look: rounded sheet, transaction-row preview, pill actions. It no longer uses the old form-field card.
9. **Subscriptions: no "Scan my messages" option.**
   - It sits behind the flag `SUBS_SMS_SCAN` (off) until reading past SMS is allowed.
   - The empty state offers only adding one.
10. **Highlight the actual menu row**: Income, Subscriptions and Goals each get the ring when the menu opens.
11. **Savings starts by explaining what savings are.**
    - Money set aside in the bank, gold, property, stocks and funds, crypto; gold, stocks and crypto track at live prices.
    - The user decides there whether they have any.
    - "Add savings" opens the add flow straight from the empty state. No example-then-empty for Savings, and no Goal tile in the savings empty state: another savings type takes its place.
12. **Debts offer a way out.** The debts step has "No debts" as its secondary action, which goes straight on to Goals. There is no "Nothing here" screen.
13. **Rewards is renamed Tiers** (AR: المستويات) everywhere in the app, and leaves the guide.
14. **Pop-ups are compact.**
    - The notifications pop-up is a small card: Buddgy with a bell badge, a title, one line, four one-line topics, and two actions (`.ob-cpop`).
    - No tall hero, and nothing is clipped.
15. **Pausing the tour is Finish setup.**
    - The tour's progress is the setup progress (`useSetupProgress`, extended to the 9 tour stops).
    - When paused, the user sees it in two places, both with "Resume the tour":
      - the Setup card on Flow (`SetupChecklist`);
      - the profile menu's "Finish setup" row, with its progress bar.
    - The floating pill is retired.
16. **Budget hands over to the deterministic budget builder.** The Budget empty state's intent cards open the builder, which is designed in the Buddget financial planning architecture session. This prototype only shows the hand-over point.

## Builder notes (for anyone editing the v5 screens)
- Kit tags: `src/partials.js`.
  - `x-say` attributes: `pos`, `moods`, `close-go`, `instant`, `no-close`.
  - Also: `x-header`, `x-nav` (`spot`, `active`, `fab-go`), `x-sheet`, `x-icon`, `x-buddgy`.
  - `t-en`/`t-ar` pairs for every string.
- One `.ob-spot` per screen at most, on a real next action. `.ob-spot.soft` is retired; use plain `.ob-spot`.
- Every bubble: one primary action at most, plus at most one ghost action.
- Real markup only. Copy class strings from the real components in `src/components/**`. Use tokens only, with touch targets of at least 44 px.
- Persona and figures: `docs/mockups/onboarding-v2/BUILDER_GUIDE.md`.
- Never edit `src/` of the mockup kit, other screen files, or `index.html`. The lead builds.

## Decisions from the v5 critical review (2026-12-03)
- **Two numbers, two meanings.**
  - The tour bar's `n/9` is the stop you are on (Income = 4/9).
  - Finish setup counts stops done, written "3 of 9 done".
  - On web the Bank messages stop does not exist, so it is out of 8.
- **When a stop counts as done.** Each stop stores `done | none | skipped` in the onboarding record.
  - `none` means the user said they have none (no savings, no debts, irregular income). It counts as done.
  - `skipped` means "Later" or Skip. It does not count; the row shows "Later" and resumes there.
  - Flow is done once the tour passed it.
  - Budget is done only when a plan is approved; "Later" leaves it skipped.
- **Pause returns to where you were.** "Keep going" returns to the step the user paused on, never a fixed screen. In the prototype the pause is drawn after the account is saved, so it reads 2 of 9 done.
- **v5 figures. Only what the tour enters exists.**
  - CIB Current 44,199 (no manual first expense; the voice practice saves nothing).
  - Netflix 165 a month (one subscription).
  - Emergency pocket 15,000 inside CIB, so free to spend is 29,199.
  - valU 12,000 left; Ahmed owes 2,000; Dahab 15,000 by Jul 2027.
  - No gold, no WE Internet, no Fayrouz.
- **Reminder topics match the app.**
  - Bills & subscriptions: 3 days before and on the day (7 and 1 for yearly).
  - Debt payments: the day before.
  - Goals: at 25, 50, 75 and 100%.
  - Behind plan: only when you slip.
- **Live prices** cover gold, stocks and crypto, not funds.
- **The finish lands on Flow** with the user's real data, not the explore screen.
- **The tour bar is the decision, not a variation.** The Bar off toggle stays only for comparison. Skip goes to the next stop's first screen; ✕ always opens the pause confirm.

## Contract with the budget builder (planner session, 2026-12-03)
- **No "loan" in user-facing text** in either language (Arabic: no قرض/قروض, or أقرضته; use دين/ديون, سلّفته, or name the thing).
- **"Money I lent"** is a debts-table record with direction "owed to me" (D43). A repayment is money coming back, never spending or income.
- **The budget builder's "% known"** is computed by the engine (D42). With no data the card shows "Nothing to measure yet. Start with what you earn."
- **The Get out of debt card** says "Pay off cards and debts in the smartest order." (D44)
- **Budget stop done:** the builder calls the tour store's `setTourStopStatus('budget', 'done')` on plan approval.
