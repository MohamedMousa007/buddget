# Onboarding — design v4 screen sequence

Rules: `V4_RULES.md` (apply to every step). Council: `council/round4-verdict.md`. Kit: `docs/mockups/onboarding-journey-v4/BUILDER_GUIDE.md` (read "v4 additions"). Start from the v3 screens in the same folder (`docs/mockups/onboarding-journey-v4/screens/`, copied from v3) and change them; real app sources under `src/` for anything new.

Step pattern for every page: **Go** (ring on the real entry point, bubble says "Tap X") → **Arrive** (the page filled with example data + an "Example" badge; bubble: what the page is for; no ring) → **Do** (the real empty state; ring on the add control) → **Sheet** (real sheet, untouched; one-line `x-say pos="sheet"` above it) → **See** (their real data appears with the `ob-new` pop; bubble reacts; primary "Next").
Bubble actions: one primary + at most one secondary ("Later" / "I don't have one"). No "Skip" buttons in bubbles (the tour bar has Skip/Exit). Highlight only real next actions, never options inside a picker.

## 10-start.html — Start
- a-welcome (keep; fix Buddgy/text alignment: Buddgy centred over the title, consistent size 112), a-prefs (Buddgy inline 32 aligned with the caption's first line), a-country (keep), **remove a-mismatch**, a-vision (remove "Skip to the app"; alignment as welcome).
## 11-questions.html — Start · Your goal & debts
- q-goal: title + sub; goal-type chips (2 columns); directly under them a real text box "Or tell Buddgy in your own words…" with mic and send icons; one quiet "Not right now". No other buttons. Chip → q-goal-sheet. Text box send → q-goal-chat.
- q-goal-sheet: the real add-goal sheet (`src/components/features/goals/new/*`) opened with the chip's type (Trip → name "Trip", fields: name, target, date, monthly), over the hero; bubble `pos="sheet"` one line.
- q-goal-chat (keep, for typed input), q-goal-done (keep; "Add another goal" → q-goal-more).
- q-goal-more: follow-up: the saved goal card small at top, title "Anything else you're saving for?", smaller chips, primary "That's all for now" → q-debt.
- q-debt: title "Do you have any debts?" + sub; 2×2 visual cards with mini illustrations built from tokens: Credit card (card face), Installments (phone + segmented progress "4 of 12"), Borrowed money (person + arrow in), Money I lent (person + arrow out); tapping a card → its real sheet (installment → q-debt-sheet); primary none; quiet "No debts" → q-debt-none.
- q-debt-sheet (real sheet, no coach inside, bubble above), q-debt-done ("Add another" → q-debt-more: follow-up like q-goal-more), q-debt-none, guide-start.
## 20-flow.html — Flow & logging
- flow-intro: Flow page **with example data** (real Flow markup: band with spent amount, In/Out tabs, day groups "Today"/"Yesterday" with real TransactionRows; no "Your timeline"); "Example" badge; ring on the **Flow tab** in the nav; bubble low: "This is Flow, your home." text about every pound in and out.
- flow-log: ring on +; bubble high: "Log anything with +." (+ menu options; hold to speak). Actions "Show me" / "Later".
- flow-quickadd: the real + sheet untouched; bubble `pos="sheet"` one line "Expense, money in, a receipt, a debt payment or savings."
- flow-voice-why (new): bubble mid over Flow: "Try saying one. I'll ask for your mic; nothing is saved." Actions "Try it" / "Later".
- flow-voice-perm: iOS mic alert ("“buddget” Would Like to Access the Microphone").
- flow-voice-try: the real voice recording overlay (read `src/components/**/Voice*`): listening state, waveform, 5-second timer, live text "Coffee 45 pounds".
- flow-voice-result: result card "Practice · not saved": Coffee · 45 EGP · Food; actions "Try again" / "Done" → go-accounts.
## 21-accounts.html — Accounts & cards
- go-accounts (ring on Accounts tab), acc-arrive (**example data**: two banks + wallet, cards; badge), acc-do (empty state, ring on Bank account — the standard), acc-sheet/acc-provider/acc-card-in-sheet (real sheets untouched, one-line bubble above), acc-see (their CIB + card pop in; actions "Next" / "Add more").
- acc-free (new): Accounts page in practice mode: other nav tabs faded (locked), floating pill "Back to the guide" above the nav; no bubble.
## 22-messages.html — Bank messages (device-aware)
- msg-pop-android: centred **branded pop-up** (`ob-brand-pop`): the real branded SMS hero animation inside (lock-screen notification card), Buddgy on top with the why ("Let's set up bank messages, so every purchase logs itself."), two actions "Turn on" / "Later", no ✕, no teal coach box.
- msg-android-perm (OS dialog over the pop-up).
- msg-pop-ios: same pop-up with the iPhone Shortcut intro; "Set it up" → msg-ios-guide (real guide), "Later".
- Remove go-messages, msg-on, msg-later, acc-more, the "On iPhone?" link. After either path → go-income.
## 30-income-bills.html — Income & bills
- go-income (ring on avatar), income-menu (ring on Income tile), inc-arrive (example Paydays: salary + freelance), inc-do (empty, ring on Salary), inc-sheet (untouched + bubble above), inc-see (pop), inc-none, inc-none-done.
- go-subs (menu, ring on Subscriptions), subs-arrive (example list), subs-do (empty, ring on "Add one myself"), **subs-catalog** (the real catalog sheet: search, brand tiles), subs-sheet (configure Netflix), subs-see (pop).
## 40-savings-debts.html — Savings & debts
- go-savings, savings-arrive (example: pockets + gold), savings-do (empty, ring on Pocket), savings-sheet, savings-see (pop), none-savings; go-debts, debts-see (their valU + Ahmed), debts-none-beat.
## 50-menu.html — Menu
- go-menu (ring on avatar), menu-goals (ring on Goals tile) → goals-see (their goal), menu-rewards (ring on member head) → rewards. **Remove buddgy-meet / buddgy-answer.**
## 60-budget.html — Your budget
- go-budget (new): ring on the header **Budget** button; bubble: "Your budget lives here." → budget-arrive.
- budget-arrive: the real Budget page empty state (CreateChooser), no ring; then the branded pop-up:
- budget-pop: centred branded pop-up (same template as bank messages): animated hero (income flowing into buckets: bills, debts, Dahab goal, everyday), Buddgy on top, title "Your Dahab trip needs about 2,143 EGP a month.", the diet line, summary rows; actions "Build my plan now" / "Later". Replaces bridge-why, bridge-choice and the teal banner.
- budget-studio (keep), bridge-later (keep).
## 70-finish.html — Finish & Pro
- notify-why (branded pop-up style), notify-os, tour-done, pro-reveal(s) (keep), leave-confirm (now opened from the tour bar ✕), return-later, resume, existing-user. Remove skip-explore paths from vision.
## 90-desktop.html — keep, update to the new bubble.
