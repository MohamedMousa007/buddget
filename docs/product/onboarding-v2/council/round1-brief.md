# Council round 1 — brief (shared verbatim with every voice)

## Product
buddget: mobile-first personal-finance app (Egypt/MENA first; EN + AR; iOS, Android, web). Teal identity, light default. Bottom nav: Flow (home: money timeline), Accounts, centre + (add), Savings, Debts. Header: Budget button + avatar. Buddgy = AI companion with a small animated robot face (visor eyes; moods: alive/blink/talk/think/hop/nope/tilt), floats bottom-left above the nav, opens a chat sheet. Buddgy chat can already create real records (income, debts, cards, goals, savings; not bank accounts or opening balances) via proposal cards the user approves.

## What exists today
- 6-step resumable onboarding at /start (About, Goals, Accounts, Income, Automate = push + SMS, Budget handoff), Buddgy head in a frame, then the app. State = one synced record `profile.financialProfile.onboarding {v:1, step, goals, push, doneAt, skippedAt...}`. Shown only to accounts created on/after 2026-11-29 with no data; flag at 100%.
- Data-derived SetupChecklist on Flow already computes setup progress from real records.
- A Pro trial ALREADY exists: every verified account is silently granted 30 days of Pro at first launch (server-side, no card, not a store intro offer, no auto-renew; ends back to Free). Users are never told.
- Open QA problems in today's flow: goals ignored by budget, country/currency mismatch, payday validation, blank /start while syncing, SMS says Done without a stored token, double-tap through account sheet, keyboard covering CTAs, hardware back, 320px clipping, language not read from storage.
- Budget Builder (Studio) re-asks income type, pay frequency and payday even when an income source exists; creates debts/goals only if none exist; a no-income path exists and must not regress. Debt interest rate is not stored by the app today.
- A credit card added as a payment method auto-creates its debt row (so a "Debts" stop can double-count if it asks for card balances again).

## Owner's brief (summary)
Replace with "Your first Buddget journey": Stage A "Make Buddget yours" (30–60 s: name, country, primary + optional secondary currency, language, theme, key prefs), then Stage B: Buddgy guides the user through the REAL app screens (navigate, spotlight a real control, explain briefly, user completes the real add flow, guide detects completion, celebrates subtly, moves on). Suggested stops: 1 Accounts & cards, 2 Income & payday, 3 Savings & wealth, 4 Debts, 5 Goals, 6 Subscriptions & recurring, 7 Flow (home), 8 Buddgy intro + memory, 9 Insights, 10 Budget Builder handoff (build now / later). Every stop skippable, "I don't have this" is valid, resume anywhere, never blocks app use, replayable from Settings, existing users get an optional tour. OS permissions only at the moment of value. Reward: celebrate setup with a Pro-trial moment, but only if the entitlement is real. Owner said: adjust ordering per council; design it as intended rather than constrained by the current setup.

## Lead's (Architect) draft position
1. Stage A = one screen, ~40 s: language first (top), name prefilled, country → currency derived (secondary currency an optional chip), theme with live preview. Nothing else; biometrics/notifications not here.
2. Stage B starts on Flow (home, empty): "This is home. Let's fill it." Then a "money map" journey of 8 stops: Accounts & cards → Income & payday → Bills & subscriptions → Debts → Savings & wealth → Goals → back to Flow: first expense + how entries arrive (SMS automation asked here) → Meet Buddgy (ask one real question; memory/privacy explained) with Insights shown as a labelled preview → Budget handoff (summary of what's known; Build now / Start tracking).
   Core path (Accounts, Income, Flow first expense) is pitched as the main thing; the other stops are offered but each has "I don't have this" / "Later".
3. Guide pattern: non-blocking. A docked Buddgy card above the nav (face + 1–2 sentences + primary action + "Later"), a soft spotlight ring and 40% scrim with a cutout only while pointing. Tapping the real control dismisses the overlay; the real sheet opens unobstructed; Buddgy collapses to a progress pill ("3 of 8 · Bills") and comes back when the record is saved. No focus trap; the user can wander, the pill offers "Resume".
4. Trial: the 30 days already run from first launch, so never say "earned". Reveal it honestly once, at the end of Stage A as a welcome gift ("Pro is on for 30 days, on us. No card. On Jan 1 you go back to Free automatically."), and again as a quiet "your Pro month" line in the finale.
5. Permissions: push asked right after the first income is saved (payday reminder is the value); SMS asked at the Flow stop (Android permission / iOS Shortcut guide), token verified before showing success; biometrics offered after the first account with a balance is saved.
6. Existing users: never auto-shown; Settings → "Take the tour" and a one-time dismissible card.
Main risk in this path: 8 stops is long; drop-off between stops 3–6.

## Questions for the council (answer each)
Q1. Journey length and order: is 8–9 stops right? Which order? Which stops should be core vs optional, merged, or moved out of first run entirely (e.g. Insights, Goals, Savings)?
Q2. Guide interaction pattern: docked companion + soft spotlight vs classic coach-marks vs a checklist hub the user drives. What makes it feel premium, not a tooltip tour, and never hijacks navigation?
Q3. Trial reward: when and how to reveal an already-running 30-day no-card trial honestly and positively (end of Stage A, after first win, finale)? Wording rules?
Q4. Permission timing for push, SMS, biometrics.
Q5. Where does Stage A end and Stage B start, and how does the user perceive one continuous journey rather than a wizard plus a tour?
