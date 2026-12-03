# Onboarding — design v2 screen sequence

Owner round-2 feedback + council round 2 (`council/round2-verdict.md`). Kit and rules: `docs/mockups/onboarding-journey-v2/BUILDER_GUIDE.md` (read the **v2 additions** section). Reference screens: `screens/10-welcome.html`, `screens/20-accounts.html`. v1 stays untouched in `docs/mockups/onboarding-v2/`.

Every stop = **Go → Arrive → Do → Sheet (coach) → See**. "→ id" = `data-go`. Copy below is English; write Arabic (MSA). Persona as in the guide.

---

## `10-welcome.html` (lead wrote `a-welcome`; builder adds the rest) — group "Stage A · Make it yours"
- **a-prefs** · "Make it yours" — no nav. Top: back chevron, then a small `<x-companion>` (size 40, x 30px, y st+40, moods `talking,awake`) with a one-line caption beside it: "A few basics. You can change all of this later." Form (modern, airy, `ob-label` sections):
  - Your name: "Mohamed" (prefilled from sign-in, pencil).
  - Where you live: country row "🇪🇬 Egypt" → a-country; Main currency row "EGP · Egyptian pound" + note "From your country. Pick the currency you're paid in."
  - **Secondary currency**: chips `USD ×` (selected) and `+ Add` (label exactly "Secondary currency").
  - **Look**: two large SelectableCards side by side, Light and Dark, each with a mini phone preview (literal token values allowed in previews only). Light selected. No System option. No language row (it was chosen on Welcome).
  - Sticky footer: pill primary "Continue" → a-have.
- **a-country** · "Country picker" — copy v1 `a-country`; Saudi row → a-mismatch. Note: unsupported currencies → choose from the supported list (default USD).
- **a-mismatch** · "Currency check" — copy v1 `a-mismatch`, Buddgy as `<x-companion>` (no circle), → a-prefs.
- **a-have** · "What's part of your money?" — no nav. Title "What's part of your money?" sub "I'll only show the steps you need. Goals and Buddgy are always in." Chip grid (large, 2 columns, icon + label, multi-select, selected = teal tint + check): Salary (briefcase) ✓, Cards (credit-card) ✓, Subscriptions & bills (repeat) ✓, Loans & installments (landmark) ✓, Savings & gold (coins) ✓, plus a muted "Not sure yet" chip. Companion (size 64) above the title, moods `curious,happy`. Note line: "You can add a skipped part back anytime." Pill CTA "Build my tour" → a-to-flow.
- **a-to-flow** · "Into the app" — Flow page (as `go-accounts` without arrow/ring) with `<x-companion fx="50%" fy="30%" x="14%" b="calc(var(--sb) + 104px)" size="48" moods="happy,awake">` and a bubble: small text "4 short chapters · about 4 min", title "Welcome home, Mohamed.", text "This is Flow: every pound in and out lands here. Let's fill it with your real money." Actions: "Start" → go-accounts; ghost "Later" → return-later.

## `20-accounts.html` (lead) + `21-accounts-b.html` — group "Ch.1 Your money · Accounts & cards"
Lead wrote: go-accounts, acc-arrive, acc-do. Builder (21) adds:
- **acc-sheet** · "Add account sheet + coach" — real AddAccountSheet (copy v1 `acc-sheet`) with `<x-coach>` at the top: "Pick your bank and add <b>today's balance</b>, so your totals start right." and an `inline` coach right above the Cards section: "Pay with a card from this account? Add it here and every purchase comes out of the right balance." Helper under the balance: "Today's balance. You can change it anytime." Footer "Add account" → acc-card-in-sheet.
- **acc-provider** · "Bank picker (nested)" — copy v1; → acc-sheet.
- **acc-card-in-sheet** · "Card step inside the sheet + coach" — card step (copy v1 `acc-card`), coach: "<b>Debit</b> spends your balance. <b>Credit</b> borrows, so I'll also show what you owe in Debts." Footer "Add card" → acc-see.
- **acc-see** · "See: your account, with callouts" — populated Accounts (copy v1 `acc-saved` page, CIB with the debit card chip ••7302; hero "FREE TO SPEND 44,199" and "Accounts so far" instead of net worth), `x-saved` "CIB Current added". Callouts: 1 on the hero total "Your total, live", 2 on the CIB row "Bank + its cards", 3 on the dashed card slot "Add another card here anytime" (this explains adding a card from the main screen). Companion in dock, moods `done,happy`; bubble: "CIB is in: 44,199 EGP." text "Tap a bank to see its cards and activity. The <b>+</b> slot adds a card anytime." Actions: "Next: bank messages" → go-messages; ghost "Add another account" → acc-sheet.
- **cash-only** · "Cash only" — copy v1 `cash-only` (fixed copy), restyled with companion + bubble.

## `22-messages.html` — group "Ch.1 Your money · Bank messages"
Owner wanted this "first on Flow"; council moved it right after the first account (value first; Android's permission is near one-shot). Branded like the first-time setup in Settings (audit F §3).
- **go-messages** · "Go: why bank messages" — Accounts page with CIB (as acc-see without callouts), companion in dock (moods `curious,talking`), bubble: step 2/4, title "Let CIB update itself." text "Turn on bank messages and I'll add each purchase and income from your bank's SMS. No typing." Actions: "Set it up" → msg-android-intro; ghost "Not now" → go-income. Notes: iOS variant → msg-ios-intro.
- **msg-android-intro** · "Android: branded setup" — the real branded SMS intro/setup from Settings (audit F §3: hero, copy, steps), with `<x-coach>`: "I only use messages that look like a bank or wallet transaction. Codes and other texts stay on your phone." Primary "Turn on" → msg-android-perm.
- **msg-android-perm** · "Android permission" — `x-android-perm` over it; allow → msg-on; deny-go → msg-later.
- **msg-on** · "Bank messages on" — Accounts/Flow with a calm status card "Bank messages are on · Waiting for your first one"; bubble (done): "You're connected." text "Your next bank message will show up here by itself." → go-income. Notes: success only after the ingest token is saved; the first real message is the confirmation.
- **msg-ios-intro** · "iPhone: branded lock-screen intro" — the real iOS intro (audit F §3), coach: "On iPhone this works through a Shortcut. It takes about a minute." Primary "Show me how" → msg-ios-guide.
- **msg-ios-guide** · "iPhone: Shortcut guide" — the real SmsSetupGuide for iOS 27+ (shared shortcut) with its steps; footer "Done" → go-income; link "I'll do it later".
- **msg-later** · "Skipped: still reachable" — Accounts page; bubble (happy): "No problem. Turn bank messages on anytime in Settings › Bank messages." → go-income.

## `30-income.html` — group "Ch.1 Your money · Income"
Income lives in the avatar menu on mobile.
- **go-income** · "Go: open the menu" — Accounts page; companion in the zone under the header (moods `talking`, lx 1 ly -1); `<x-header spot="avatar">`; arrow tip at the avatar (x calc(100% - 46px), y calc(var(--st) + 50px), rotated so it points up-right). Bubble (side bottom, under the header): step 3/4, "Your income lives in this menu." text "Tap your picture. Goals, Income, Subscriptions and Insights are all in here." Actions: "Open it" → go-income-menu; ghost "Skip".
- **go-income-menu** · "Go: the Income tile" — the real avatar menu open (ProfileDropdown: member head with tier + streak ring, Pro row, tiles) with the **Income** tile ringed and a short arrow; bubble: "Tap Income." → inc-arrive.
- **inc-arrive** · "Arrive: Paydays" — full Paydays empty page (copy v1 inc-spot page, no ring); bubble: "This is Income." text "I expect each payday, flag a late salary and match your bank message to it." Actions: "Add my salary" → inc-do; ghost "No regular income" → inc-none.
- **inc-do** · "Do: ring on Salary" — ring on the Salary starter card; short bubble "Tap Salary." → inc-sheet.
- **inc-sheet** · "Income sheet + coach" — copy v1 `inc-sheet`; coach above "How often": "Pick how often it comes. If payday falls on a weekend, I'll expect it the working day before." inline coach at "Received in": "The account it lands in, so its balance stays right." → inc-see.
- **inc-see** · "See: payday with callouts" — copy v1 `inc-saved` page; callouts: 1 hero "What's expected this month", 2 the Salary row "Next: Thu 24 Dec". Bubble (done,happy): "Payday is Thursday 24 December." text "The 25th is a Friday, so I'll expect it the day before." Action: "Next: your first expense" → go-expense.
- **inc-none** / **inc-none-done** — copy v1 (fixed copy), restyled with companion + bubble.

## `40-expense.html` — group "Ch.1 Your money · First expense"
- **go-expense** · "Go: the + button" — Flow page; companion above the + (x 50%), arrow to the FAB, `x-nav spot="fab"`. Bubble: step 4/4 "Last in this chapter: log something you spent today." text "The <b>+</b> is always here. Coffee, a taxi, groceries: five seconds." Actions: "Add an expense" → flow-quickadd; ghost "Nothing today" → flow-see.
- **flow-quickadd** · "Quick add + coach" — copy v1; coach: "<b>Expense</b> for money out. Money in, receipts, debt payments and savings are here too." → flow-expense.
- **flow-expense** · "Expense sheet + coach" — copy v1; inline coach under Category: "Categories help me spot where your money goes." → flow-see.
- **flow-see** · "See: your first entry" — copy v1 `flow-first` page (spent 65); callouts: 1 band "Spent this month", 2 the row "Tap to edit or recategorise", 3 the In/Out tabs "Filter money in and out". Bubble (happy): "Chapter 1 done." text "Your money is in. Next: what's committed every month." Actions: "Continue" → go-subs; ghost "Pause here" → leave-confirm.

## `50-committed.html` — group "Ch.2 What's committed"
- **go-subs** · "Go: menu → Subscriptions" — avatar menu open with the Subscriptions tile ringed; bubble: chapter "What's committed" 1/2, "Subscriptions & bills live here." → subs-arrive.
- **subs-arrive** · "Arrive: Subscriptions" — real empty page (copy v1 map-subs page, no ring); bubble: "Netflix, gym, internet, school fees: what leaves every month." Actions: "Add one" → subs-sheet; ghost "I don't have any" → go-debts.
- **subs-sheet** · "Subscription sheet + coach" — real AddSubscriptionSheet configure step for Netflix (165, monthly, first charge 9 Dec, paid with CIB ••7302, reminder on); coach: "Pick the card it's charged to; I'll match the charge when it comes." → subs-see.
- **subs-see** · "See: subscriptions" — copy v1 map-subs-done list (Netflix + WE Internet, 615/month); callouts: 1 total "Committed every month", 2 "Tomorrow" chip "Due soon". Bubble (done): "Two bills, 615 EGP a month." Action: "Next: debts" → go-debts.
- **go-debts** · "Go: Debts tab" — subscriptions page, companion above the Debts tab (x 90%), arrow, `x-nav spot="debts"`. Bubble 2/2: "Anything you owe, or lent?" → debts-arrive.
- **debts-arrive** · "Arrive: Debts" — real empty Debts; bubble: "Loans, installment plans like valU, money from family, or money you lent. No interest rate needed." Actions: "Add a debt" → debts-type; ghost "No debts" → none-debts.
- **debts-type** · "Debt type sheet + coach" — copy v1 `map-debts-type` (with proposed "Someone owes me"); coach: "Credit cards you added are already counted here." → debts-sheet.
- **debts-sheet** · "Installment sheet + coach" — real AddDebtSheet for an installment plan: valU, phone, 12,000 left, 1,000/month, due on the 5th; coach above the "Did the money come into one of your accounts?" question: "For a loan from before today, pick <b>No</b> so your balance isn't changed." → debts-see.
- **debts-see** · "See: debts" — Debts page with valU and Ahmed (owes you 2,000); callouts on "You owe" and "Owed to you". Bubble: "Chapter 2 done." → go-savings.
- **none-debts** · copy v1 (restyled).

## `60-future.html` — group "Ch.3 Your future"
- **go-savings** · "Go: Savings tab" — Debts page; companion above Savings (x 70%), arrow, `x-nav spot="wealth"`; bubble 1/2 "Money you've set aside." → savings-arrive.
- **savings-arrive** · "Arrive: Savings" — real Wealth empty (copy v1 map-savings page); bubble: "A pocket keeps money inside your bank but out of free to spend. Gold and investments sit outside." legend chips. Actions: "Add a pocket" → savings-sheet; ghost "No savings yet" → none-savings.
- **savings-sheet** · "Pocket sheet + coach" — real PocketFormSheet: Emergency, inside CIB, 15,000; coach: "It stays inside CIB's balance and is held back from free to spend. Counted once." → savings-see.
- **savings-see** · "See: set aside" — copy v1 map-savings-done page (29,134 / 44,134); callouts: 1 "Held back", 2 "Free to spend now 29,134". Bubble (done) → go-goals.
- **go-goals** · "Go: menu → Goals" — avatar menu with the Goals tile ringed; bubble 2/2: "Now the fun part: what you're saving for." → goals-arrive.
- **goals-arrive** · "Arrive: Goals" — real GoalsEmpty (copy v1 map-goals page without the ring); bubble: "Tell me in your own words. I'll work out a target and a monthly amount." Actions: "Plan a goal" → goals-chat; ghost "Later".
- **goals-chat** · "Goal with Buddgy" — the real goal chat (GoalChat): user "A week in Dahab next July"; Buddgy proposal card "Dahab trip · 15,000 EGP by Jul 2027 · 2,143 a month" with "Create goal" / "Adjust". → goals-see.
- **goals-see** · "See: your goal" — Goals page with the Dahab card (0%, 2,143 a month, by Jul 2027); callouts: 1 "Your progress", 2 "Monthly to stay on track". Bubble (happy): "Chapter 3 done." → go-menu.
- **none-savings** · copy v1 (restyled).

## `70-app.html` — group "Ch.4 Your app"
- **go-menu** · "Menu & rewards" — avatar menu open, callouts: 1 member head "Your level and weekly streak", 2 Pro row "Your plan", 3 the tiles "Goals, Income, Subscriptions, Insights", 4 Settings tile "Currency, look, security, notifications". Bubble 1/4: "Everything else lives in this menu." Actions: "What are levels?" → rewards; ghost "Next".
- **rewards** · "Rewards explained" — the real Rewards page (audit F §2: tiers, points, streak) with callouts on tier, points, streak, invites; bubble with the exact numbers from audit F (friend gets 37 days of Pro; you get a week or 500 Sparks). → buddgy-meet.
- **buddgy-meet** · "Meet Buddgy" — copy v1 `buddgy-intro` chat panel (memory card), 2/4. → buddgy-answer.
- **buddgy-answer** · copy v1 (fixed figures). → budget-offer.
- **budget-offer** · "Budget plan: now or later" — copy v1 `budget-handoff` (fixed), 3/4; "Build my plan" → budget-studio; "Later" → notify-why.
- **budget-studio** · copy v1.
- **notify-why** · "Notifications: why" — the real PushPrePromptSheet (audit F §4) with the companion above it (moods `curious`); text lists only real topics (bills 3 days before and on the day, and the others in audit F). Primary "Allow reminders" → notify-os; "Not now" → tour-done. 4/4.
- **notify-os** · iOS alert; allow → tour-done; deny-go → tour-done.
- **tour-done** · "You're set up" — Flow with data; companion (size 96) moods `happy,wink,done`; title "You're set up, Mohamed."; four chapter rows with checks (skipped ones "Skipped · add anytime"). Primary "Start using buddget" → pro-reveal.

## `80-exit.html` — group "Exit: Pro & resume"
- **pro-reveal** · "Pro card (finish)" — full-screen sheet with the real ProMemberCard trial variant (audit F §1: pearl light / obsidian dark, b monogram, wordmark, gold PRO mark, "PRO TRIAL", "30-day trial · No card on file", "Trial ends 1 Jan 2027") with the flip rig look and floor shadow. Below: "You have Pro until 1 Jan 2027." · "No card. Nothing charges. Then you're back on Free and your data stays." Primary "Start using buddget"; link "See plans". Hint "Tap the card to see what's included".
- **pro-reveal-back** · "Pro card flipped" — the card back with the benefits from the real back face.
- **pro-reveal-pause** · "Pro card (pause variant)" — smaller card, title "Your setup is saved."; primary "Resume later"; link "What's Pro?". Notes: shown once ever, on whichever comes first.
- **leave-confirm**, **return-later**, **resume**, **skip-explore**, **existing-user** — copy v1 (fixed), restyled to companion + bubble / pill. return-later shows chapter progress in the pill.
- **chapter-skipped** · "A chapter skipped from the chips" — chapter strip with "What's committed · skipped" and "Add it back".

## `90-desktop.html` — group "Desktop"
- **desk-prefs**, **desk-accounts** — copy v1 desktop screens restyled to v2 (bubble + companion beside the main column, no dim).
