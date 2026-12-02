# Council round 2 — verdict (owner feedback on design v1)

Voices: Architect (lead, Opus 5.5), Skeptic (Opus), Pragmatist (Sonnet), Critic (Sonnet). Brief: `round2-brief.md`.

## Raw positions (short)

| Q | Architect | Skeptic | Pragmatist | Critic |
|---|---|---|---|---|
| Q1 welcome | Wordmark top-start, free Buddgy, cycling moods, eyes follow | Same placement; react to events, no timer loop | Same; one idle loop capped ~6 s | Same; slow idle loop, eyes on touch only, safe-area for the logo |
| Q2 order | Bank messages first, then 11 stops | "What do you have?" chips build the journey; SMS right after the first account; merge Rewards into one avatar-menu stop | SMS first on Android only, iOS later; 4 chapters; merge Buddgy + Rewards | SMS after first account and expense (one-shot permission); 4 chapters; merge to 8 stops |
| Q3 motion | Travel to targets with a hop arc | Fixed anchor zones + short arrow | Dock-and-hop only for far targets | Docked + short hop; text in a fixed live region |
| Q4 beats | Go / See / Do | Go → Do → See (empty pages teach nothing) | Collapse; 1–2 callouts; no dim | Go only on first visit; one callout |
| Q5 Pro | Exit reveal | Once ever; gift reveal, benefits on the back | One moment; auto-flip once; soft pause variant | One moment; never "start trial"; readable without flipping |

## Verdict
- **Consensus:** wordmark small top-start, language top-end; Buddgy without circle; no dim anywhere; Buddgy hops between a few fixed zones (no free roaming); 4 chapters; one Pro moment at exit.
- **Strongest dissent:** owner's own suggestion "bank messages first on the Flow page". Two voices against: SMS on Android is close to a one-shot permission and iOS has nothing to detect. Resolved as "the step right after the first account", where the value is concrete ("now CIB updates itself"). The owner can move it to first with one change.
- **Premise check (Skeptic):** teaching (where things are) and setup (entering data) are different goals; measure them separately.

## Decisions
1. **Welcome:** buddget wordmark small at top-start (safe-area aware), language switch top-end. Buddgy large, free-floating, soft ground shadow, no circle. Alive by reacting, not looping: arrives with a happy hop, blinks, eyes follow the finger, tilts curious when the language is switched, hops happy on "Let's go". One gentle arrival sequence (happy → wink → awake), then still.
2. **Make it yours:** no language row (it is on Welcome); Look = Light / Dark only; "Secondary currency" label.
3. **"What's part of your money?"** (new, one screen of chips): Salary, Cards, Subscriptions & bills, Loans & installments, Savings & gold. Unselected chapters are skipped by default and can be added back from the progress strip. Goals is always included (it shows value), as is Buddgy.
4. **Journey in 4 chapters** (each step skippable, "I don't have this" = done):
   - **Your money:** Accounts & cards → Bank messages (Android: branded setup + permission; iOS: Shortcut guide) → Income → First expense.
   - **What's committed:** Subscriptions & bills → Debts.
   - **Your future:** Savings → Goals.
   - **Your app:** the avatar menu (loyalty tier and streak, rewards and invites, and where Goals / Income / Subscriptions / Insights live) → Meet Buddgy (one real question, memory) → Budget plan (build now or later) → Notifications (why first; OS prompt only on "Turn on").
5. **Each stop = Go → Arrive → Do → See:** *Go* points at the real entry (nav tab, avatar, + button) with Buddgy hopping beside it and a drawn arrow; *Arrive* shows the whole page undimmed with one line from Buddgy; *Do* puts a soft ring (no dim) on the add control; *See* (after saving) adds 1–2 callouts on the user's real data. Inside sheets, coach lines only on fields that confuse people (balance, cards section, card type, payday, secondary currency, debt "came from an account?").
6. **Buddgy motion:** fixed zones (bottom-start dock, near the header/avatar, near the + / nav, top of a sheet). Hops between zones with a short arc (transform only, ~450 ms), squash on landing; the last stretch is the arrow. Reduced motion: crossfade. Speech text also lives in a fixed live region for screen readers.
7. **Pro moment:** once, at exit (pause or finish, whichever first). The existing Pro card, auto-flips once to show benefits on the back (tap to flip; benefits also readable without flipping). Below: "You have Pro until 1 Jan 2027", "No card. Nothing charges. Then you're back on Free and your data stays.", primary "Start using buddget" (pause variant: "Resume later"), link "See plans".
8. **Notifications** last in the journey with its own why-screen.
9. Audit: no Pro badges or locks on tour screens (the user has Pro during the tour).
