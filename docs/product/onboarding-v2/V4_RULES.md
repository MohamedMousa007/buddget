# Design v4 — the owner's pattern, as rules (owner round 4, 2026-12-02)

Read with `SCREENS_SPEC_V4.md`. These rules apply to **every** step of the guide, not only the screens the owner named. v1–v3 stay as history. Prototype: `docs/mockups/onboarding-journey-v4/` (copied from v3).

## What the owner is asking for, underneath the individual notes
1. **The real app, exactly.** Real screens, real sheet flows in their real order (subscriptions open the service catalog first; goals use the real add-goal sheet), real copy (nothing the app doesn't say, e.g. no "Your timeline"). No invented sheets.
2. **Show the future, then the start.** Each page is first shown **filled with clearly marked example data** (how it looks when it's working), then the real empty state where the user adds their first item. Income too.
3. **One highlight standard** (the v3 Accounts → "Bank account" step): the whole screen dims **uniformly** (status bar, header, page, nav, sheets; no seam line under the header), the target stays clear with a crisp ring, **no glow or pulsing halo**. Highlight only a real next action, never an option inside a picker (no highlight in the debt-type sheet).
4. **Highlight the right thing.** "This is Flow" points at the Flow tab in the nav, not the hero.
5. **Buddgy speaks like a person, not a tooltip.** Buddgy is a small avatar beside a message bubble (the bubble comes from Buddgy), sized in proportion to the text and aligned with it; the same size and position rules everywhere. The bubble never covers the content being explained.
6. **Never inside real sheets.** No coach boxes inside sheets; the sheet looks exactly like the app. Buddgy speaks from outside the sheet (a short bubble above it).
7. **Few, predictable actions.** Every bubble has the same action layout and size: one primary, at most one secondary ("Later" / "I don't have one"). Skipping a step or leaving the tour lives in one slim **tour bar** at the top (variation to test), not in every bubble.
8. **Branded moments for the big setups.** Bank messages and the budget open as a centred branded pop-up (animated hero inside, Buddgy on top with the "why", two actions, no ✕). Remove filler steps ("You're connected", currency check, meet Buddgy, the "Add the rest" screen).
9. **Let them try, safely.** Voice: a practice run with the mic permission; what they say is shown as a practice result and never saved.
10. **Free practice with a way back.** After the first account: "Add more" lets them add accounts/cards freely inside Accounts only (other tabs locked) with "Back to the guide".
11. **Device-aware.** Show the iPhone or Android setup automatically; no "On iPhone?" links.
12. **Motion with respect.** Keep the arrival animations and the "data appears" pop after a save (standard on every See step); with reduced motion on, **no animation at all**.
13. **Teach where things live before asking.** Budget: point at the Budget button first, then the branded budget moment.
14. **Start questions feel like a conversation.** No early "skip to the app". Goal: type chips plus a "tell Buddgy" text box under them (one way to type, no extra buttons); a chip opens the real add-goal sheet with that type; "Add another" is a follow-up screen, not a repeat. Debts: visual cards for each type (card, installment, borrowed, lent); tapping one opens its real sheet.
