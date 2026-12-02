# Council round 2 — brief (owner feedback on design v1)

## Context
buddget: mobile personal-finance app (Egypt first; EN/AR; light/dark only, no "system" theme). Bottom nav: Flow (home), Accounts, centre +, Savings, Debts. Header: wordmark, section title, Budget button, avatar. The avatar opens a menu: member head (loyalty tier + weekly streak ring), Pro row, then tiles Goals / Income (Paydays) / Subscriptions / Insights / Settings. Buddgy = the AI companion: a robot face icon with 16 moods (awake/blink, talking, wink, happy hop, done check, curious tilt, thinking dots, listening, worried, alert, sleepy), eyes that glance toward taps and scroll, an orb that floats bottom-left, speech tip bubble. Existing: a premium Pro card that flips (front: card, back: benefits); a branded first-time SMS setup (Android permission; iOS Shortcut guide by iOS version); a loyalty/rewards + invites program; a 30-day no-card Pro trial already granted at first launch.

Design v1 (what the owner reviewed): Welcome → Make it yours (name, country/currency, language, theme) → 3 guided core steps (accounts, income, first expense) via a docked Buddgy card + a focus ring with dim on the real control → a "money map" sheet for the rest → Pro disclosure right after the first account.

## Owner feedback (verbatim intent)
1. Make it yours: language was already on the welcome screen, don't ask twice; theme is light/dark only; "Also use" → call it "Secondary currency".
2. Welcome only shows Buddgy: add the buddget logo (top right or wherever is best, use council), don't crowd it; remove the background circle behind Buddgy; make Buddgy feel alive (use its emotions, dynamic).
3. The journey lacks navigation: it shows Flow, Accounts, Income… but never shows the user where/how to open those pages; no arrows.
4. The first look at each page is a dimmed, highlighted part, so the user never sees the whole page.
5. Buddgy doesn't feel alive (moods, following taps); remove the ring around its face. Ideally Buddgy moves around the screen, bouncing/moving smoothly to the parts it explains, or at least reacts.
6. Adding a card (inside the add-account sheet, and from the Accounts screen) is never explained.
7. When sheets open there is no guidance on what to fill and why.
8. Dislikes the money map: subscriptions, goals, debts, savings add value and should be steps in the journey (skippable when the user has none); goals especially show value.
9. Pro must not appear after accounts; show it when the user exits the tour (pause or finish), using the premium flipping Pro card (benefits on the back) with Pro details below it.
10. SMS permission is hidden: make it a step, maybe first on the Flow page, explain its importance for automation, branded like the first-time setup in Settings; the iPhone guide shows on iOS.
11. At the end, ask to enable notifications (reminders etc.).
12. Loyalty/rewards is not explained.
13. Make it more modern, top-notch, minimalistic.

## Lead (Architect) draft
- Welcome: buddget wordmark small, top-start (balances the language switch top-end); Buddgy large, free-floating (no circle), a soft ground shadow, cycling moods (wink → curious → happy) and eyes following the finger; one CTA.
- Every stop has the same 3 beats: **Go** (Buddgy hops to the real entry point — a nav tab, the avatar menu tile, the + button — with a small curved arrow; the user taps it), **See** (the full page, no dim; Buddgy names 1–3 parts with small labelled callouts), **Do** (focus ring on the add control; inside the sheet a compact Buddgy coach line per key field). Buddgy travels with a short hop arc (transform only, ~600 ms), lands next to what it talks about; speech bubble attached to Buddgy, minimal glass style.
- Order (chapters, each step skippable with "I don't have this"): 1 Bank messages (on Flow, branded setup, Android permission / iOS Shortcut guide) → 2 Accounts & cards (bank messages may pre-detect accounts) → 3 Income → 4 First expense → 5 Subscriptions & bills → 6 Debts → 7 Savings → 8 Goals → 9 Meet Buddgy (+ memory) → 10 Rewards & loyalty → 11 Budget plan (build now or later) → 12 Notifications → exit → Pro card reveal (flip) with trial details.
- Risk: 12 steps is long; mitigated by chapters, skip, and pause/resume.

## Questions (answer each)
Q1. Welcome: where does the logo go, and how is Buddgy made "alive" without clutter?
Q2. Step order and grouping for the full journey above. Is bank messages first right (permission before value)? Where do Rewards and Budget sit? Any step to merge?
Q3. Buddgy motion: travelling between targets vs staying docked and reacting. What is premium but robust (low-end Android, RTL text, reduced motion)?
Q4. The Go / See / Do beats per stop: right? How to keep 12 stops from feeling long?
Q5. Pro card reveal at exit (pause or finish): one moment or two? What exactly shows below the card?
