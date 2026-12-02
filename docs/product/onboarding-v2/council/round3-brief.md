# Council round 3 — brief (owner feedback on design v2)

## Context
buddget: mobile personal-finance app (Egypt first, EN/AR, light/dark). Bottom nav: Flow (home), Accounts, centre +, Savings, Debts. Avatar (profile) menu holds Goals, Income, Subscriptions, Insights, Settings, plus loyalty level/streak and the Pro row. Buddgy = the AI companion (robot face, many moods). The tour runs on the real screens. A 30-day no-card Pro trial exists; the Pro card is shown when the user leaves the tour.

## Owner's new direction (requirements)
1. Remove numbered markers and their legend. Remove arrows. Instead: show the full page first, then highlight the target with a light dim around it (staged / animated).
2. Replace the "what's part of your money" chip screen. New start, right after Welcome + Make it yours: "Before we start, a few questions": explain buddget's vision (help you reach your goals, be financially stable and growing); ask "Any big goal you're dreaming of? a trip, a car, a house, marriage" → the user adds the goal right there (talk to Buddgy or add manually, the same as the real add-goal flow); then "Any debts? installments, credit cards, borrowed money" with our aim to help them become debt-free → add debts right there. Explain why planning matters in both. Users with none tap "I don't have any" and go straight to the guide.
3. Guide: Flow (home) first, and on Flow explain the ways to log expenses (the + button and its options) instead of forcing a first expense. Then Accounts (add account + card), then bank messages (SMS) permission. Do not show an "SMS on" status card on Accounts (that lives in Settings). Then Savings. Then Debts: just show the Debts page (their debts from the start are already there). Then Goals: show it lives in the profile menu (their goal is there). Income stays a step (main part; skippable from its own step). No settings tour.
4. The bridge from setup to the budget builder must be smooth, explained and branded: why planning and a budget matter, "like sticking to a diet"; build now or later.
5. After adding the first account + card, give a free space to add as many accounts/cards as they have, then return to the guide (or add one now and the rest after — council decides).
6. Subscriptions must fit somewhere in the sequence (council decides).
7. Buddgy's icon position/size and the text bubble placement must be studied per screen using best practice.
Also already in place: loyalty/rewards explanation in the profile menu step, notifications ask near the end with a why-screen, Pro card at exit.

## Lead (Architect) draft
- Sequence: Welcome → Make it yours → Before we start (vision) → Your goal (add/skip) → Your debts (add/skip) → Flow (home + ways to log: + and its options) → Accounts (+ card) → add-more moment → Bank messages → Income → Subscriptions & bills → Savings → Debts (see) → Profile menu: goals (see), rewards → Budget bridge (why, diet analogy) → build now / later → Notifications → done → Pro card.
- Add-more: after the first account is saved, an "Add everything now?" screen: a compact list of what's added + "Add another account" / "Add another card" / "That's all for now" (no forced completeness); the guide resumes after "That's all".
- Placement system: the bubble always sits in the larger free half away from the target (target low → bubble under the header; target high → bubble above the nav); Buddgy is perched on the bubble's top-start corner (size 44, never over the target), looking toward the target; Welcome/big moments use a large Buddgy (112–128) centred; sheets never carry the bubble (coach lines inside instead); keyboard open → bubble collapses to a pill; one bubble at a time.
- Staged highlight: full page 0.9–1.2 s → dim (25–35%) fades in with a rounded cutout and soft ring around the target → bubble appears.

## Questions (answer each)
Q1. Where should Subscriptions & bills sit in the sequence, and why?
Q2. Add all accounts/cards right after the first one, or one now and the rest after the guide? What's the best pattern?
Q3. Buddgy + bubble placement rules: are the lead's rules right? Improve them (sizes, safe areas, nav/header, RTL, small screens, sheets).
Q4. The budget bridge: what makes it smooth and branded without feeling like a sales pitch or a lecture?
