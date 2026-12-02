# Onboarding — design v3 screen sequence

Owner round-3 feedback + council round 3 (`council/round3-verdict.md`). Kit rules: `docs/mockups/onboarding-journey-v3/BUILDER_GUIDE.md` → read the **v3 additions** (they override v1/v2). Copy markup from v2 (`docs/mockups/onboarding-journey-v2/screens/`) where it says "from v2". "→ id" = `data-go`. EN copy given; write MSA Arabic.

Order: **Welcome → Make it yours → Before we start (vision) → Your goal → Your debts → Guide: Flow (home + ways to log) → Accounts & card → Bank messages → Add the rest → Income → Subscriptions & bills → Savings → Debts (see) → Profile menu: Goals & rewards → Meet Buddgy → Budget bridge → Notifications → Done → Pro card.**

## `10-start.html` — group "Start"
- **a-welcome** — from v2 (unchanged).
- **a-prefs** — from v2 (Continue → a-vision).
- **a-vision** · "Before we start" — hero template, no nav. Buddgy 112 (moods `talking,happy`). Eyebrow "Before we start". Title "I've got a few questions for you." Body: "buddget is here to help you reach your goals, stay financially steady, and keep growing. A couple of answers now and I'll plan around your life, not a template." Three quiet value lines (icon + text): `target` "Reach what you're dreaming of", `shield-check` "Stay steady, month after month", `trending-up` "Grow what you have". Pill "Let's go" → q-goal; ghost "Skip to the app" → flow-intro.
- **guide-start** · "Now, a quick look around" — Flow page (from v2 a-to-flow page) with `<x-say pos="low" instant moods="happy,talking">`: title "Now let me show you around." text "I'll point at the parts that matter. Skip anything, anytime." Actions "Show me" → flow-intro; ghost "Later" → return-later.

## `11-questions.html` — group "Start · Your goal & debts"
- **q-goal** · "Your goal" — hero template, no nav, Buddgy 96 (moods `curious,happy`). Title "Any big goal you're dreaming of?" Sub "A trip, a car, a home, a wedding. Planning is how dreams turn into dates; I'll help you get there." Large chips (2 columns, icon + label): Trip (plane), Car (car), Home (house), Wedding (heart-pulse or heart), Education (graduation-cap), Something else (sparkles). Two ways: pill "Tell Buddgy" → q-goal-chat; outline pill "Add it myself" → q-goal-manual. Ghost "Not right now" → q-debt.
- **q-goal-chat** · "Goal with Buddgy" — from v2 `goals-chat` (proposal card Dahab 15,000 by Jul 2027, 2,143/month), "Create goal" → q-goal-done.
- **q-goal-manual** · "Goal, the manual way" — the real NewGoalFlow form (read `src/components/features/goals/new/*`): name "Dahab trip", target 15,000 EGP, by Jul 2027, monthly suggestion 2,143. → q-goal-done.
- **q-goal-done** · "Goal saved" — hero: the goal card (from v2 `goals-see` card), Buddgy `done,happy`, title "Dahab, July 2027. Noted." text "About 2,143 EGP a month gets you there. Your budget will make room for it." Actions "Next" → q-debt; ghost "Add another goal".
- **q-debt** · "Your debts" — hero, Buddgy 96 (moods `talking`). Title "Do you have any debts?" Sub "Installments, credit cards, money you borrowed, or money you lent. My aim is to help you get debt-free, and planning is the fastest way there." Small examples row (chips, not selectable): "Installments (valU, Contact…)", "Credit cards", "Borrowed money", "Money I lent". Primary "Yes, add them" → q-debt-type; ghost "No debts" → q-debt-none.
- **q-debt-type** — from v2 `debts-type` sheet (over the hero), → q-debt-sheet.
- **q-debt-sheet** — from v2 `debts-sheet` (valU installment, coach "A plan from before today doesn't move your balance."), → q-debt-done.
- **q-debt-done** · "Debts added" — hero with a compact list: valU · phone · 12,000 left · 1,000/month; Ahmed owes you 2,000. Buddgy `done`. Title "Got it. We'll plan your way out." text "Debts get paid first in your plan, so they shrink every month." Actions "Continue" → guide-start; ghost "Add another debt".
- **q-debt-none** · "No debts" — hero, Buddgy `happy`, "Debt-free. That's a great place to start." → guide-start.

## `20-flow.html` — group "Guide · Flow (home)"
- **flow-intro** · "Flow: your home" — Flow page (empty band 0, timeline placeholders, from v2). `ob-spot` on the band. `<x-say pos="low" chapter-en="Your money" step="1" total="4">`: "This is Flow, your home." text "Every pound in and out lands here, newest first. The band shows what you've spent this month." → flow-log.
- **flow-log** · "Ways to log" — same page, `x-nav spot="fab"`, `<x-say pos="high" ly="1">`: "Log anything with +." text "Tap it for an expense, money in, a receipt scan, a debt payment or savings. Hold it to say it out loud." Actions "Show me" → flow-quickadd; ghost "Got it" → go-accounts.
- **flow-quickadd** · "The + menu" — from v2 `flow-quickadd` with two coach lines: "<b>Expense</b> for money out; <b>Money in</b> for anything you receive." / "<b>Receipt</b> reads a photo for you. Bank messages add things by themselves (next)." Close → go-accounts.

## `21-accounts.html` — group "Guide · Accounts & cards"
- **go-accounts** — Flow page; `x-nav spot="accounts"`; `<x-say pos="high" ly="1">` "Next: where your money lives." "Tap <b>Accounts</b>." Actions "Take me there" → acc-arrive; ghost "Skip".
- **acc-arrive** — from v2 (whole page, no ring), `<x-say pos="low" instant>`, → acc-do.
- **acc-do** — from v2 with `ob-spot` on Bank account and `<x-say pos="low">`, → acc-sheet.
- **acc-sheet**, **acc-provider**, **acc-card-in-sheet** — from v2. Notes on acc-card-in-sheet: Credit shows owed/limit/due day; if a card debt was listed at the start, "Is this the card you listed?" links them.
- **acc-see** — from v2 populated Accounts (no callouts), `<x-say pos="low" moods="done,happy">` "CIB is in: 44,199 EGP." text "Tap a bank to see its cards. The <b>+</b> slot adds a card anytime." → go-messages.

## `22-messages.html` — group "Guide · Bank messages & the rest"
- **go-messages**, **msg-android-intro**, **msg-android-perm**, **msg-ios-intro**, **msg-ios-guide**, **msg-later** — from v2, converted to `x-say`. No "bank messages are on" status card on Accounts anywhere.
- **msg-on** · "Connected" — Accounts page (as acc-see) with `x-saved` "Bank messages are on"; `<x-say pos="low" instant moods="done">` "You're connected." text "New bank messages will add themselves. You'll find this in Settings anytime." → acc-more.
- **acc-more** · "Add the rest?" — Accounts page with a calm full-width panel above the nav (use `<x-say pos="low" instant>` as the panel) titled "Add the rest?" Running list: "CIB Current · debit ••7302 ✓". Suggestions (chips): "Found in your messages: NBE ••4410", "Vodafone Cash", "InstaPay", "A credit card". Two outline pills "Add another account" / "Add another card"; primary pill "That's all for now" → go-income. Notes: offered once; a "Finish your accounts" card on Flow catches the rest.

## `30-income-bills.html` — group "Guide · Income & bills"
- **go-income** — Accounts page; `x-header spot="avatar"`; `<x-say pos="low" lx="1" ly="-1" perch-end>` "Income lives in your menu." "Tap your picture." → income-menu.
- **income-menu** — the real profile menu open (from v2 `go-income-menu`, no arrow) with `ob-spot` on the Income tile; `<x-say pos="low" perch-end instant>` "Tap Income." → inc-arrive.
- **inc-arrive**, **inc-do**, **inc-sheet**, **inc-see**, **inc-none**, **inc-none-done** — from v2 (no callouts), converted to `x-say`. inc-see → go-subs.
- **go-subs** — profile menu with `ob-spot` on Subscriptions; `<x-say pos="low" perch-end>` "Bills and subscriptions live here too." → subs-arrive.
- **subs-arrive** — from v2, `x-say` instant: "What leaves every month? Recurring bills and subscriptions, not installments." Actions "Add one" → subs-sheet; ghost "None" → go-savings.
- **subs-sheet**, **subs-see** — from v2 (no callouts). subs-see → go-savings.

## `40-savings-debts.html` — group "Guide · Savings & debts"
- **go-savings** — Subscriptions page; `x-nav spot="wealth"`; `<x-say pos="high">` "Money you set aside." "Tap <b>Savings</b>." → savings-arrive.
- **savings-arrive**, **savings-sheet**, **savings-see**, **none-savings** — from v2 converted (no callouts). savings-see → go-debts.
- **go-debts** — Savings page; `x-nav spot="debts"`; `<x-say pos="high">` "Your debts are already here." "Tap <b>Debts</b>." → debts-see.
- **debts-see** — the real Debts page populated with valU (12,000 left, 1,000/month, due on the 5th) and "Ahmed owes you 2,000" (from v2 `debts-see` page, no callouts). `<x-say pos="low" instant moods="happy">` "Everything you owe, and what you're owed." text "Pay something and it shrinks here. Bank messages can match payments for you." → go-menu.
- **debts-none-beat** — Debts tab ringed, empty positive state; `<x-say pos="high">` "Nothing here, nice. If you ever borrow or pay in installments, it lives here." → go-menu.

## `50-menu.html` — group "Guide · Your menu, goals & Buddgy"
- **go-menu** — Debts page; `x-header spot="avatar"`; `<x-say pos="low" perch-end>` "Goals and rewards live in your menu." → menu-goals.
- **menu-goals** — menu open, `ob-spot` on the Goals tile; `<x-say pos="low" perch-end instant>` "Your Dahab goal lives here." → goals-see.
- **goals-see** — Goals page with the Dahab card (from v2 `goals-see`, no callouts); `<x-say pos="low" instant>` "Track it here; I'll tell you if you drift." → menu-rewards.
- **menu-rewards** — menu open, `ob-spot` on the member head (level + streak); `<x-say pos="low" perch-end instant>` "Use buddget, level up." text "Log 3 days a week to keep a streak and earn points. Invite a friend: they get 37 days of Pro, you get a week." Actions "See rewards" → rewards; ghost "Next" → buddgy-meet.
- **rewards** — from v2 (no callouts), `x-say` instant. → buddgy-meet.
- **buddgy-meet**, **buddgy-answer** — from v2 (chat panel). buddgy-answer → bridge-why.

## `60-budget.html` — group "Your plan"
- **bridge-why** · "Why a plan" — hero, branded, no nav. A soft teal band shape at top with the wordmark small; Buddgy 96 (moods `talking,happy`). Eyebrow "Your plan". Title "Your Dahab trip needs about 2,143 EGP a month." Body "A budget is how you get there: it gives every pound a job, so goals and debts move forward on their own." One quiet line: "Like a good diet, it works when it fits your life." A small summary of what's known (3 rows with icons): Income 32,000 on the 24th · Bills 615 a month · valU 1,000 a month. Primary pill "Continue" → bridge-choice. Notes: neutral variants (no goal → debts line; neither → "A plan keeps every month calm.").
- **bridge-choice** · "Build now or later" — hero, Buddgy 72. Title "Shall we build your plan?" text "About 2 minutes. I already know most of it, so I'll only ask what's missing." Two equal-weight pills stacked: "Build my plan now" (primary) → budget-studio; "Later" (outline, same size) → bridge-later.
- **budget-studio** — from v2. → notify-why.
- **bridge-later** — Flow page with a calm card under the band: "Your plan is waiting · Build it in 2 min"; `<x-say pos="low" instant moods="awake">` "No rush. It's right here when you're ready." → notify-why.

## `70-finish.html` — group "Finish & Pro"
- **notify-why**, **notify-os**, **tour-done** — from v2 (converted). tour-done → pro-reveal.
- **pro-reveal**, **pro-reveal-back**, **pro-reveal-pause** — from v2 (unchanged look).
- **leave-confirm**, **return-later**, **resume**, **skip-explore**, **existing-user** — from v2, converted to `x-say` (no x-bubble/x-companion except hero).

## `90-desktop.html` — group "Desktop" — from v2, converted to `x-say` (use `style="left:auto;right:32px;width:360px"` on x-say).
