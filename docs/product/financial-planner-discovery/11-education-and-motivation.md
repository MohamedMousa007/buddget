# 11. Education and motivation

Status: proposal for owner approval, reconciled on 2026-12-01 with `DECISIONS.md` S1 to S9 and D1 to D35, K1 to K8 (documents 19, 20 and 21). Nothing here changes `src/`, a migration or the live onboarding (settled S5). It follows `DECISIONS.md`, `08-planning-engine.md`, `research/02-behaviour-education.md` (called R2 below) and `research/01-financial-planning.md` (R1). Source ids (S06, S24 and so on) are the ids in those files. Where R2 says `search-confirmed` or `recalled`, the figure must be checked at its source before anyone quotes it outside the team. Anything the research did not verify is said to be unverified here.

The aim: Buddgy teaches while it builds the plan, the way a counsellor would. A person with no financial background should understand why each question is asked and what each number means, without a lesson, a quiz or a badge.

## 1. Principles

Ten principles. Strength is as R2 or R1 reports it. "Practice only" means no experiment sits behind it.

| # | Principle | Rests on | Strength, honestly stated |
|---|---|---|---|
| 1 | Teach at the decision, in one rule, using the user's own numbers. No lesson library. | S24: Fernandes et al. (168 papers) find education explains about 0.1% of behaviour and fades; Kaiser et al. (76 RCTs) report effects more than five times larger. S15: rule-of-thumb training beat standard training for small-business owners in the Dominican Republic. | Disputed on size, agreed on direction. S24 is search-confirmed, S15 search-confirmed and not about households. The "at the moment of need" form is the proposal of the authors who found weak effects, so it is a reasoned choice, not a proven one. |
| 2 | Every number comes from the engine and carries its source, date and "estimate" label. The model never writes a figure. | Owner decisions S2, S3, S8 and D3. Google PAIR (S30, fetched) names finances as high-stakes and says to explain data sources. | Owner decision plus professional guidance. No experiment. |
| 3 | Ask for the user's own figure first. A range from people in similar conditions is shown only to catch a figure that looks wrong, only when verified, always dated and sourced, and never as a plan amount (D22). | S09: anchoring replicated in Many Labs and was larger than the original. | Strong for the effect itself (search-confirmed). Applied to money screens, it is our inference. |
| 4 | Expect small effects. Every nudge or explanation has a holdout and is kept only if it moves a measured result. | S06 (fetched): published trials averaged about 8.7 points, two nudge units about 1.4. S04 and S05: after bias correction some authors find no evidence for nudging; others say effects are heterogeneous and defaults are the likely exception. | Disputed and unresolved. The size is small whichever side is right. Defaults are the only family with relatively better support, and only when they are the user's own data. |
| 5 | No shame, no guilt, no loss framing, no dark patterns. | S37 (six studies, N = 9,110): shame leads to withdrawal. S38: people who expected stigma hid debt. S39: shame was the commonest barrier to asking for help (coerced-debt sample). S23 (CMA) names confirmshaming. S22 (FTC, headline only fetched). S10: loss aversion is real, which is why using it on anxious people is a risk. | Moderate for shame (all search-confirmed, authors not captured for S37). The wording rule is also practice only. No trial of loss-framed nudges in a money app was found. |
| 6 | Keep load low: one decision per screen, skippable, plain words, a real picture or number instead of an abstraction. | S01 to S03: scarcity reducing attention is contested; the audit found mixed results and one replication found nothing overall. S43 (fetched, Pakistan, qualitative): literal photographs worked, icons and abstract directions failed. | Weak and disputed as science. Cheap and harmless if the effect is smaller than claimed, so it is kept as a design hypothesis. Never write copy that says poor people think worse. |
| 7 | Show uncertainty as a range or label in plain words. | S28: five experiments (5,780 people) found trust fell only slightly when uncertainty was shown. | Moderate. Public-affairs numbers, not personal finance. Search-confirmed. |
| 8 | Show back what was understood, as cards the user can edit, reject or mark "not sure". | S29 (HAX) and S30 (PAIR), both fetched. S41: voice entry was faster but left slightly more errors. | Professional guidance, not experiments. Practice only for the card format. |
| 9 | Progress means parts of the picture closed, not questions answered. Credit only real data the user already gave. | S34: a meta-analysis of 32 experiments found progress indicators did not significantly reduce drop-off (surveys, not onboarding). S18 and S19: endowed progress and goal gradient, in loyalty-card settings, no independent replication found. | Negative evidence for bars, weak and unreplicated evidence for credit. Credit for real data is the safe reading; nothing is invented. |
| 10 | Commitments belong to the user: an if-then plan they write, reminders that name their own goal, optional locks. | S16: if-then plans d = 0.65 over 94 tests, mostly health and study goals. S14: specific reminders in Peru raised saving by 16%, generic did not, gain and loss framing did not differ. S13: a commitment account was taken up by 28.4% of those offered. | Moderate, search-confirmed, not from Egypt, mostly not from money tasks. Expect minority take-up. |

Not used as a principle because the support is too thin: age-progressed face renderings (S21, lab and hypothetical), streaks (no controlled money-app trial; the reports are second-hand, S40), and fresh-start effects as more than a low-cost prompt (S17, correlational, no replication found).

## 2. The educational content framework

### 2.1 Three depths

| Depth | Name | Length | Where it lives | Purpose |
|---|---|---|---|---|
| 1 | Reason | One line | Under a question, from the question's own "why we ask" | Say why this is being asked and that it can be skipped |
| 2 | Explanation | Two sentences | Beside a number, at the moment the number first appears | Say what the number is and what moves it |
| 3 | Tell me more | At most 120 words | Behind a "Tell me more" link the user taps | Give the reasoning, the convention behind it, and what the user can change |

Depth 1 already exists as the `why` field on each rule in `simulation/engine/questions.js`. Those lines are reused as written, then reviewed for tone (section 4). Depth 2 and 3 are new copy.

### 2.2 Who writes what

| Part | Written by | Rule |
|---|---|---|
| Wording of every depth | People: a product writer, then an Arabic reviewer | Stored as a copy table keyed by moment id and language. The engine's output is already codes and parameters (08, section 12), so this is a copy table, not engine work |
| Numbers, dates and names inside the copy | Code, from the plan, filling placeholders such as `{amount}`, `{date}`, `{months}` | Placeholders are formatted by one function per type (money, date, share) in the user's language and digit style |
| Which moment shows | The engine event table in section 3 | Rule-based. The model does not decide |
| Free model text | Allowed only for the chat answer to a question the user types, and only when quoting the plan's own trace. It must not introduce any figure that is not in the plan | If the model needs a number, the number is read from the plan and inserted by code |

This follows S2 and D3: the model explains, the engine calculates. A depth 2 line with no filled placeholder is a bug and is not shown.

### 2.3 The trigger rule

An explanation appears only when its trigger fires, and at most once per person per concept unless the person asks again.

1. No explanation is shown in advance, on a menu, or as a library page. "Tell me more" is reachable only from a number or a question that fired it.
2. A moment is suppressed if the plan or the user's answers show they already hold the concept (for example, a user who has entered an interest rate on their card does not get the interest line).
3. At most one depth 2 explanation per screen. If two fire, the one tied to the larger amount in the plan shows first and the other is queued for the next screen where its number appears.
4. Every explanation can be dismissed with "I know this", which suppresses that moment in future.
5. A moment never delays or blocks the plan. If the user skips, the plan continues with the labelled default (S8).

## 3. Library of educational moments

Twenty-five moments (E01 to E19, and E20 to E25 added by the owner's adopted decisions). Triggers name real engine output (`08-planning-engine.md`, `simulation/engine/questions.js`) or a named screen. The one-line version is depth 1; the two-sentence version is depth 2. Placeholders in braces are filled by code. The copy is draft and untested.

| Id | Concept | Trigger | One line | Two sentences | Arabic note |
|---|---|---|---|---|---|
| E01 | Why income comes first | Next question is `income.any` (no income source yet) | Every other number in the plan is sized against it. | The plan starts from the money you can count on each month, because everything else is sized against it. A rough amount is fine now and you can correct it later. | Use plain "money that comes in". Avoid a technical word for income. |
| E02 | Take-home versus gross | Question `income.net:{id}` is open (net not stated) | A plan built on pay before deductions overspends by the deductions. | Enter what reaches you after tax and insurance, because that is the money you can spend. If your payslip shows a bigger number, that is the amount before deductions. | Terms for gross and net vary by workplace; test wording with real payslips. The engine asks for take-home pay today (08, section 12). |
| E03 | Why recurring bills matter | First plan view where ladder step 1 or 2 holds a fixed bill with a due day (rent, instalment, `due:{id}`) | Bills with a due date are paid before anything else. | Your {label} of {amount} is due on the {day} each month, so the plan sets it aside before other spending. Bills that repeat are planned first because they are not optional and not flexible. | "Instalment" (qist) is clear in everyday Arabic; confirm with reviewers that it covers both bank and shop instalments. |
| E04 | Reviewing subscriptions | Question `subs.any` open, or the plan shows subscription lines totalling more than 0 | Small monthly charges add up and are easy to forget. | You listed {count} subscriptions that come to {amount} a month, or {yearly} a year. Looking at them together shows which you still use; keeping all of them is a fine answer. | Keep brand names as users write them. "Subscription" may need a short gloss. |
| E05 | Starter reserve before extra debt | Scenario is recommended or ambitious, starter gap above 0, and a costly debt exists (ladder: starter, then costly debt) | A small cushion first keeps one bad week from becoming new debt. | Before paying extra on {debt}, the plan builds a starter reserve of {amount}, about {weeks} weeks of essentials. Without a cushion, an unexpected bill often goes back on a card or a loan. | "Reserve" or "money kept aside" in everyday words. "Emergency fund" is an imported idea; candidate phrasings need a native financial writer (R2 section H, item 1, found no sourced Arabic term). |
| E06 | Why "3 to 6 months" is a convention | Review shows the full reserve target (full reserve step) | The target comes from your own situation, not from a fixed rule. | Many guides say to keep three to six months of costs aside, but no research we found shows where that rule began. Your target of {months} months is built from your own reasons: {reasons}, and you can set your own figure. | Avoid claiming a source for the rule. Months of costs is a clear unit in Arabic. |
| E07 | Costly debt versus saving | A debt's effective yearly rate is above the comparison rate (D27): the rate the user says their own savings earn; else a verified liquid rate; else the term rate | A debt that costs more than saving earns is worth paying down first. | {debt} costs about {rate} a year. You told us your savings earn about {own_rate}; paying it down saves more than the same money earns. (If the user gave no rate: "A savings certificate pays about {term_rate} in the snapshot dated {date}; that is a three-year rate, so it is only a guide.") For a flat-rate loan: "The lender quotes {flat} flat, which works out to about {effective} a year on what you still owe." | "Interest" has two Arabic words, and some users object to interest on religious grounds (R1 finding 24). Treat the wording as sensitive; see open points. |
| E08 | Highest rate first or smallest balance first | User opens the order choice, or the debt outlook shows both orders side by side | Both orders work; one costs {amount} more. | Paying the highest rate first costs {interest_a} in interest and clears everything by {date_a}. Paying the smallest balance first costs {interest_b} and clears the first debt by {date_b}; some people find that easier to keep up. | Show the money difference in both languages, never a verdict. Research is contested (R1 section F, item 1). |
| E09 | Debts to family and friends | Question `debt.expectation:{id}` open, or a debt with standing relational | Money owed to people close to you is planned around what was agreed. | Your debt to {creditor} has no interest, so the plan follows what you agreed with them, not a bank's rules. When you tell us when they expect it back, we plan {amount} a month toward it. | Keep the tone free of judgement. Use the creditor's relationship word the user gave. |
| E10 | Debts owed in gold and price risk | A debt stored in grams and purity (mg and purity in the profile) | You owe grams, so the amount in pounds moves with the gold price. | You owe {grams} g of gold at {purity}. Today that is about {amount}, an estimate from the price on {date}; if gold rises 10%, it becomes about {amount_up}. | "Karat" and purity wording needs local checking. Keep grams visible beside the pound value (S7). |
| E11 | Yearly bills and the catch-up pace | A known cost due in fewer than 12 months with the set-aside behind the needed pace (known-costs step, first-year catch-up pace) | A bill that comes once a year is easier as a monthly set-aside. | Your {bill} of {amount} is due on {date}. To have it ready, the plan sets aside {catchup} a month for {months} months, then {steady} a month afterwards. | No stable everyday Arabic term for "sinking fund". Describe the action in words: money put aside each month for a yearly bill. |
| E12 | Pay timing and holding cash for a bill | The dated ledger shows `required[i]` above this pay's spendable cash, or income is weekly and rent falls after a later pay date | A month can balance and still run short before the next pay. | Your next pay on {pay_date} will not cover everything due before {later_date}, when {bill} of {amount} falls due. So {hold} of this pay is held back for that bill and not moved to savings. | "Held back" must read as protection, not penalty. |
| E13 | Variable income and planning on a slow month | Question `income.low:{id}` open, or the plan shows a basis below the typical month | The plan is built on a month you can count on. | Your {source} varies, so the plan uses {basis} a month, your lowest month in your own transactions (or the slow month you gave us), instead of the average of {typical}. Anything above {basis} is treated as extra and you decide where it goes. If we had neither, the plan says: "We used 80% of a typical month as a guess. Tell us a slow month and this becomes your own figure", and the plan stays "needs information" until then (D25). | Avoid "unstable". Say "changes from month to month". For income with a known season (K8) the plan uses the year's average month and the review names the low months: "Your {source} is lower in {months}; the plan shows the dates when cash runs short." |
| E14 | Why no savings percentage is asked | First time the three versions are shown (as you live now, recommended, ambitious) | You choose the pace; we show how the dates move. | Instead of picking a share of income to save, you pick a pace, and the plan shows when each goal and the reserve are reached at that pace. We never cut your spending for you: where a cut would help, we name it and you decide. | Keep short. The reasoning for dropping ratios is in settled decision S4. |
| E15 | Goals with a date, and what "late" means | A goal outlook is on time or late | A date turns a wish into a monthly amount. | For {goal} to be ready by {date} you need {pace} a month, and the plan funds {funded}. At this pace it is reached on {projected_date}, which is {late_months} months after your date. | "Late" is a plain fact about a date, not a failure. Use a neutral Arabic word for "after the date you chose". |
| E16 | What an estimate is, and how to replace it | Question `estimate.confirm:{id}` open, or any line whose provenance status is estimate | A typical figure stands in until you give your own. | We used {amount} for {label}, an estimate from {source} on {date}. Enter what you actually pay and your number replaces ours; yours always wins. | "Estimate" should have one fixed Arabic term across the app. |
| E17 | When money does not cover everything | Plan mode is shortfall | Your required payments are more than your income this month. | Your required payments are {gap} more than your income this month. What you need to live on is paid first, in full. After that, which debt to pay first is your decision, not ours: see "Which would you pay first?". Until you choose, the plan shows {undistributed} as not yet shared out. | Test with several Arabic reviewers; avoid words that sound like blame. See section 4 for the full wording. |
| E18 | The savings circle (gam'eya) | Question `gameya.any` or `gameya.payout:{id}` open, or a gam'eya in the profile | The contribution is a commitment and the payout is money already on its way. | Your {amount} each month to {label} is a fixed commitment, and in {payout_month} you receive {payout}. We count that payout toward {goal_or_cost}, once. | Keep the word gam'eya as people say it. Add a short gloss only for readers who do not know it. |
| E19 | When investing makes sense (principles only) | The plan reports whether the planners' conditions are met (starter reserve held, no costly debt) at the long-term step, or the user asks about investing | Investing comes after the cushion and the costly debts. | Planners usually look for a starter reserve and no costly debt before investing, and you have {met_conditions}. This is general information and not advice about any product or amount. | Add the not-advice line in both languages and keep it visible. No product names, ever (R1 finding 17). |
| E20 | Suggested trims, and why nothing is cut for you | A step is not fully funded or is reached late, and the plan offers a named trim (08, section 5.1) | Nothing in your spending is changed unless you say so. | The starter reserve needs {gap} more a month. If you trim {line} by {amount}, it is reached in {month}. Your {line} stays at {current} unless you accept this; you can decline, and the plan will not offer it again. | Neutral wording: "trim", not "cut back" or "waste". Never say a line is too high; say what the step needs |
| E21 | Ranking your own debts | Plan is in shortfall with two or more things owed (debts, circle contributions, support, zakat) and the user has not ranked them (08, section 5.2) | When money is short, what comes first is your call. | What you need to live on, and the costs that must be ready on a date, are paid first. After that there is {amount} for everything you owe, in one list, and we do not choose the order. Tell us which you would pay first. {debt} is marked and shown first as a suggestion only, because cheques or a trust receipt are involved: that can carry legal risk, and it is worth speaking to the lender early. Nothing changes until you choose. | Test with several Arabic reviewers and the local debt reviewer (DECISIONS O7) before it ships; avoid words that sound like blame or like a threat. Not legal advice. Do not ship before review |
| E22 | "This looks low for a household like yours" | A figure the user gave is below a verified shared range for their city group and household size (09, section 10) | Is that figure right? | You said {amount} a month for {line}. Households like yours (a {size}-person household in {city_group}) usually spend between {low} and {high}, from {source}, {date}. Your figure stays as you gave it; we only ask in case a digit is missing or it is a different period. | Say "usually", never "should". Never show a range with no verified source; never show it as a target. The table of ranges starts empty (K7), so this card does not appear until a range is verified |
| E23 | Prices updated | The user opens a plan whose snapshot is older and a value the plan used changed materially (09, section 4.3; D31) | Prices changed since you made this plan. | Prices updated on {date}. {rate_or_range} moved from {old} to {new}, which changes {line_or_goal} by {amount}. Your own figures did not change. You can keep this version or make a new one with one tap. | Neutral; never alarming. No change is made without the tap. "Materially" means more than 2% on any monthly figure, or a change of status or of the order debts clear (D35) |
| E24 | Inflation as a range | A goal projection uses the inflation range (D28), or actual inflation leaves the range | We do not know the exact rate of prices; here is a range. | At low, base and high inflation, {goal} costs about {low}, {base} or {high} by {date}. If prices rise faster than the top of the range, we will ask you to make a new plan. | Never one precise figure. "Prices rise" is clear in everyday Arabic |
| E25 | "Same as this one?" | A new fact could be the same thing as one already held (D23) | We already have something like this. | You mentioned {label} for {amount}. We already hold {existing_label} for {existing_amount}. Is it the same thing? If it is, we will not count it twice. | Short. Never imply the user made a mistake |

### Notes on this library

- Moved to the tour (D41, 2026-12-03): the onboarding education moments. E01 and E02 fire at the income question, which the tour now owns; in the builder they apply only on the from-scratch path (no income recorded). The line "No story inside onboarding" in the tone rules now binds the tour's own copy, which is outside this package.

- E05 can show in every version, since lifestyle is funded in full in all of them (D24); where a trim would speed the starter reserve, E20 explains it.
- E20, E21, E22, E23, E24 and E25 are added by the owner's adopted decisions. E21 and E22 are held for review as stated in their Arabic notes.
- E07 for a user who has told Buddgy they object to interest cannot be written until the engine supports that preference. R1 finding 24 proposes it; 08 does not contain it. See open points.
- E14 and E06 are tied to screens (the scenario chooser, the review), not to a single engine event.
- The other triggers read fields or questions the engine or `questions.js` already produce.

## 4. Tone rules

Plain English, short sentences, active voice. Arabic is written natively (section 9), not translated from these lines.

| Rule | Do | Do not |
|---|---|---|
| No shame | "Your {label} costs {amount} a month." | "You are spending too much on {label}." |
| No guilt | "This month cost {amount} more than usual." | "You overspent again." |
| No fear | "If income falls 10%, {step} would lose funding first." | "You could lose everything if your income drops." |
| No "you should have" | "A starter reserve gives you room for surprises." | "You should have saved before taking this loan." |
| No exclamation marks | "You have paid off {debt}." | "You have paid off {debt}!" |
| No promise of outcome | "At this pace, {goal} is reached on {date}, if the numbers stay as they are." | "You will be debt free in {months} months." |
| Neutral household language | "your household", "the people who earn here", "your partner or the person you share costs with" | "your husband", "the man of the house", "your wife's salary" |
| No assumption of who earns | "Does anyone else in the household earn?" | "How much does your husband earn?" |
| No jargon without a gloss | "Interest is the extra you pay for borrowing." | "Your APR exceeds the risk-free rate." |
| No comparison with others | "Here is your own picture." | "Most people your age save more." |
| Say what is known and what is not | "This is an estimate from {source} on {date}." | "Your bills are about {amount}." (with no label) |

### Saying a hard thing

Pattern: the fact, the amount, what can still be done, then what happens next. No blame, no alarm colour on the sentence, no speculation about cause.

> Your required payments are {gap} more than your income this month. Here is what can be paid, and what to do about the rest.

Below that, in order: what the plan pays in full (rent, food, the household's needs), the money left for debts, shown as not yet shared out until the user ranks their own debts (the engine chooses no order among everything owed after needs and essential known costs, D26 and K3), with debts backed by signed cheques or a trust receipt flagged as carrying legal risk; the first payment that cannot be met in full and the date once the user has ranked; the levers the engine can compute (more income, a trim the user accepts, a talk with the creditor, a longer schedule); and one next step. If the user's own words show distress, offer a pause and a way to reach a human counsellor; this needs a separate decision on whether such a route exists.

Other hard moments, same pattern:

| Moment | Wording |
|---|---|
| A goal is late | "At this pace {goal} is reached on {projected_date}, {late_months} months after {date}. To meet {date}, it would need {needed} a month." |
| A debt never clears | "The payment of {payment} does not cover the interest of {interest} each month, so the balance does not fall. A payment above {interest} would start to reduce it." |
| Yearly bill cannot be ready | "{bill} is due on {date} and {amount} is still missing. Starting {catchup} a month cannot cover it, so options are a later payment or a lower amount." |
| Price data is old | "The gold price used here is from {date}, {days} days ago, because a newer one did not pass our checks. Values may differ today." |
| Prices changed since the plan was made | See E23: "Prices updated on {date}", with the effect on the user's own numbers and a one-tap new version |

## 5. Motivation mechanisms

Each mechanism names the plan event it hangs on. None is proven in a budgeting app in Egypt. Evidence strengths follow R2 section D.

### 5.1 Use

| Mechanism | Plan event it hangs on | Why, and evidence |
|---|---|---|
| User-controlled challenges (the user picks a small action and a length, for example "review subscriptions this week") | A moment that fired (E04, E11, E16); the user accepts | The user owns the target, so there is nothing to fail at. No direct trial found; practice only. |
| Small milestones tied to real plan events | Starter reserve reached; a debt cleared; first month on plan; a goal funded in full; an estimate replaced by a confirmed figure | Credit for real progress, using endowed-progress and goal-gradient logic (S18, S19: loyalty-card settings, unreplicated). Never invented. |
| Goal-named reminders | A pay date, or a due date of a known cost, with the user's own goal and amount named | Specific reminders beat generic ones in Peru; gain and loss framing did not differ (S14, search-confirmed). Frequency capped, quiet hours, easy to turn off. |
| If-then plans the user writes | Goal created, or a pay date set | "When I get paid, I move {amount} to {goal}." Implementation intentions d = 0.65 (S16), not money-specific. Editable, scheduled, not a pledge. |
| Monthly review ritual | The first pay date of the month, or the user's chosen day | A short private check: what changed, what the plan now shows, one question left. Fits fresh-start logic (S17, correlational, no replication found), so it is a low-cost prompt, not a promise. No engine event exists for it today; it is a calendar trigger. |
| Named buckets | A goal, a known cost, a gam'eya payout | Mental accounting describes how people already think about money (S08). Practice only as a design choice. |

### 5.2 Use with care

| Mechanism | Guard |
|---|---|
| Locked savings until a date | Opt-in only, a clear way to unlock, no fee from Buddgy. Take-up is a minority (S13: 28.4%). |
| "Raise my saving when income rises" rule | Opt-in, the user sets the step. The causal evidence is rated low (S07). Never cite 13.6%. |
| Goal progress bar | Based on the real balance only; no multipliers, no points. |
| Fresh-start prompt at a month, Ramadan or school start | Neutral wording, never refers to earlier months as failure (S17 is correlational). |
| Showing a range from people in similar conditions | After the user's own figure, only to catch one that looks wrong, only when verified, as a dated and sourced range, never as a target or a plan amount (S09, D22). |
| Social proof or stories | Only under the rules in section 7. |
| A completion message when the plan is accepted | One plain sentence naming what the plan now does; no animation that looks like a reward for spending. |

### 5.3 Do not use

| Mechanism | Reason |
|---|---|
| Streaks that punish a miss | Loss-framed; reports that broken streaks raise quitting are second-hand (S40); shame leads to withdrawal (S37). Missed a month: "pick up here". |
| Loss-framed nudges ("you will lose...") | Loss aversion is real (S10), which is the risk on an anxious audience. Framing gave no benefit in S14. |
| Shame comparisons with other users | Shame drives hiding and withdrawal (S37 to S39). Comparison also anchors (S09). |
| Fake scarcity or urgency | Named dark patterns (S22 headline, S23). Covers countdowns, "only today" and "few spots left". |
| A single score or grade | Conflicts with S3 and D8; false precision. |
| Confetti or celebration for spending | Rewards the wrong behaviour and shows a transaction as an achievement. |
| Confirmshaming ("No, I do not want to save") | Named in S23. |
| Face-ageing avatars | Lab and hypothetical only (S21). |

## 6. Progress and the profile checklist

Progress is shown as information about the plan, not as a bar to fill. R2 finding 23 and S34 found progress bars did not reduce drop-off in surveys; evidence in onboarding is absent. Our own holdout decides (section 8).

### 6.1 "What Buddgy knows"

One page, titled in plain words, opened from the plan. One row per part of the picture that applies to this person, as the engine's readiness checklist already lists them (income, home, household, food, bills, transport, children, debts, subscriptions, savings, yearly costs, lifestyle, goals). Each row shows a status word, the amount it rests on, and one action. No percentage, no total, no colour ladder.

| Engine status | Words shown to the user | What it means | Action |
|---|---|---|---|
| confirmed | "You told us" | The part is closed by figures the user gave or accepted. It means "you said so", not "true"; approximate or carried-over figures are shown as "stated" in the money-by-evidence list below, and only transactions make a figure "observed" | Edit |
| estimated | "Our estimate" | A figure from a calculator or table, with source and date; the user has not given theirs | "Give your own number" |
| a question left | "One question left" | The part is partly known and one open question could change it | Answer or "not sure" |
| needed | "We still need this" | Required for a usable plan and not yet known | Answer, or add later |
| nothing here | "Nothing here" | The user said it does not apply (an explicit "none") | Change |

### 6.2 What progress reflects

1. A row closes when the picture for that part is closed (a record, an estimate the user has accepted, or an explicit "none"), not when a question is answered. Answering "not sure" does not close a row.
2. The page also shows money by evidence: how much of planned spending is observed, confirmed, stated or estimated (D17), as amounts, not a percentage score (08, section 8). Observed (matched to real transactions) stays empty until history exists and is labelled as such. The top readiness level needs observed data.
3. Market data shows its date (exchange rates, gold price, cost tables).
4. The readiness level (needs clarification, indicative, usable, detailed) is shown as a word with the reason it is at that level and what would move it. It is never a number.
5. The tone is "here is what we know and what would help", never "you are x% done".

## 7. Case studies and social proof

### 7.1 What the research verified

Six stories were read at their URLs in R2 section F. All are YNAB marketing content. They are self-reported and vendor-published, were not audited, and are not Egyptian: they are US or Canadian stories in US dollars. Other story URLs found in search returned 404 and are excluded.

| # | Who | What they did | Outcome claimed | URL | Caveat |
|---|---|---|---|---|---|
| 1 | Taylor, music teacher (no surname) | Budgeted necessities first, planned irregular expenses, took no new debt through two job losses in one year | Paid off about $9,000 debt; says second unemployment was less stressful | https://www.ynab.com/blog/debt-free-during-unemployment (byline Ben Barlowe, 9 Dec 2025) | Single survey response; an insurance payout and a larger tax refund also helped; promotes YNAB's debt-reset offer |
| 2 | Krys | Used YNAB for a year | Started with nearly $20K debt; saved over $18,000 cash and paid off over half the debt in a year | https://www.ynab.com/blog/9-inspiring-financial-stories | Final payoff only projected as of that post; self-reported |
| 3 | Liz and Jeff | Paid down debt over five years while keeping some family spending | Over $180K paid off in five years | same URL | Goal was debt-free at 40, reached at 42; family helped with childcare; self-reported |
| 4 | Susan | Budgeted for retirement after a layoff | Retired early at 63, says she manages without stress | same URL | Took part-time work three days a week to cover a shortfall |
| 5 | Dawn | Began budgeting after a divorce; paid monthly | Ended the first year with money left over, last credit card paid, car maintenance paid in cash | same URL | Ran out of money in month one before the method clicked; roughly one year; self-reported |
| 6 | Angela | Family of six with irregular income used YNAB after other systems | Says they own two homes and three vehicles, near-perfect credit, bills funded months ahead | same URL | Husband's income varies; tried other systems first; self-reported; large claims |

R2 notes that stories 1, 5 and 6 are closest to an irregular-income user or a failed first month, and that the stories are best used as a pattern library for the team and not shown to users.

### 7.2 Position (lead's default)

1. No third-party story is shown in the product at launch. That includes these six.
2. Buddgy plans to collect consented Egyptian stories later, from real users, with written permission.
3. A testimonial, statistic or quote is never invented, composited, paraphrased into a quote, or attributed to a person who did not say it. Persona examples used in design or tests are marked as synthetic and never shown as users.
4. The stories are used internally only: to see which situations (job loss, divorce, irregular income, a bad first month) the plan must handle well.

### 7.3 Rules for when real stories exist

1. Written, revocable consent for the exact text, the name form (first name only if that is what was agreed), the photo, and the placement.
2. Show who (as agreed), the date, the starting point and the time it took, and say "reported by the person". Never show only the largest result.
3. Next to any individual story, state the typical result or say it is not known. Assume typical effects are far smaller than showcased ones (S06).
4. No story inside onboarding or in a shortfall plan, where it could imply the user is behind.
5. Egyptian stories only, in the user's language, in Egyptian pounds and units the user knows.
6. No payment, discount or reward for a story that depends on the story's content.
7. Remove on request without delay; a removed story leaves no trace in later screens or exports.
8. A story is never used as evidence that the product works. Evidence for that comes from section 8.

## 8. Measurement

### 8.1 What counts as success

| Measure | How it is collected | What it tells us |
|---|---|---|
| Comprehension checks | One optional tap after a moment fires ("Does this make sense?"), with a free "not sure". Never a quiz, never required, never shown twice for the same moment | Whether the wording lands. This is a signal about copy, not about the person |
| Plan completion | Share of people who reach an accepted plan (the accepted snapshot, D2) | Whether the journey works |
| Month-two return | Share who open the plan or confirm a pay date in the second month | Whether the plan is useful after the first day |
| Share of estimates replaced | Estimates replaced by the user's own figure divided by estimates shown | Whether the labelled-estimate and "give your own number" prompts work |
| Corrections made | Edits and rejects on understood-cards; changes after a depth 2 explanation | Whether people trust and engage with the plan, and how well extraction works |
| Skips and "I know this" | Counts per moment | Moments that are unwanted, mistimed or already known |

### 8.2 Rules

1. Every nudge, reminder, milestone and explanation has a holdout group that does not see it, and is kept only if a measured result moves (S06; S04 and S05 dispute average effects).
2. Measurement uses the "product learning" consent (D10). With no consent, the product learns nothing about the person, and the moment still works.
3. Measures are read per moment and per language, so a hard Arabic term shows up.
4. Comprehension checks are rate-capped (at most one per session) so they cannot become an exam.
5. Sample sizes and run lengths are set before the run. This file does not state targets, because no baseline exists.

### 8.3 What must never be optimised

- Time in app. A shorter journey to a correct plan is better.
- Notification taps or opens. A reminder is good if it helps the user do what they said they would, not if it brings them back.
- Number of explanations read, or "Tell me more" opens.
- Streak length, daily opens or any measure of how often the user returns outside their own pay and bill dates.
- Any figure derived from the person's distress, for example reaching shortfall mode more often.

## 9. Accessibility and language

### 9.1 Reading level and words

- Short sentences. One idea each. Words an adult uses at home.
- No acronym or financial term without a gloss at first use (APR, gross, instalment).
- A depth 2 line is two sentences, a depth 3 line at most 120 words, and both can be read aloud without a table.
- Use real examples (a real payslip, a real bill) over icons (S43: abstract icons failed in a field test; Pakistan, qualitative).
- Test with people who have little financial background before launch. No reading-level standard for Arabic was sourced (R2 section H, item 1).

### 9.2 Arabic is a first-class language

- Copy is written in Arabic by a native financial writer, with the English version written from the same brief, not translated from one another.
- Egyptian Arabic voice input and Modern Standard Arabic text can differ. The tone guide must say which register the app uses for each surface, and the choice is the lead's.
- Terms with no stable everyday wording (emergency fund, sinking fund, interest, instalment, savings circle) have a reviewed glossary entry before any moment that uses them ships. R2 found no sourced Arabic financial terminology; every Arabic note in section 3 is a flag, not an answer.
- One fixed term per concept across the whole app, including the engine's reason lines and the assistant's chat.
- Zakat and interest are religiously sensitive: neutral wording, and Buddgy states what it calculates, never what is owed religiously.

### 9.3 Right-to-left and numerals

- Layouts mirror. Amounts, currency units and gram-purity strings keep a stable internal order so they are not scrambled in mixed Arabic and Latin text; this must be tested (R2, inclusion notes).
- Western and Eastern Arabic numerals both appear in Egypt (S44, search-confirmed); the user can choose, and the same choice applies everywhere including inside depth 2 and 3 copy.
- Numerals are never flipped; progress or count order may be mirrored, the digits themselves are not.
- Dates follow the user's calendar choice, and "the {day} of the month" is spelled out to avoid misreading a numeral order.

### 9.4 Gendered grammar in Arabic

Arabic marks the gender of "you" in verbs and adjectives. Buddgy does not know who is reading and must not assume (R2: Proton guidance, search-confirmed; no authoritative UI standard found).

- Write neutral rephrasings: nouns instead of verbs ("the amount received" for "what you receive"), the passive voice, and imperatives addressed to "you" only where the grammar requires it.
- Ask for gender or household role only if a feature needs it, and never to assign tone.
- Native reviewers check every household, partner and parent string.
- Buddgy's own character voice uses one gender-neutral form of address, chosen once and kept.
- The English copy uses "your household" and "the person you share costs with", not "husband" or "wife", so the Arabic stays neutral by design.

### 9.5 Screen readers and interaction

- One decision per screen, one heading, one primary action. A "Tell me more" is a button with a label that names what it explains, not "more".
- Every number is read with its unit and period, for example "{amount} Egyptian pounds a month". Currency and gram strings need a spoken form, tested in Arabic and English.
- Status words in section 6 are text, not colour alone. A status never depends on a colour or an icon only.
- No auto-advancing text. Explanations are not timed and not in toasts. Dismissing one never loses the user's place.
- Touch targets at least 44 by 44 px (project rule); safe-area insets respected.
- No evidence on screen-reader and cognitive-load behaviour in finance flows was sourced (R2 section H, item 6); use WCAG 2.2 AA as engineering practice and test with real users.

## 10. Open points, and how each was ruled

Rulings are in `18-review-and-rulings.md`, part 3, and `DECISIONS.md` D12 to D33.

| # | Point | Status |
|---|---|---|
| 1 | Arabic terminology has no sourced reference | Ruled: a native financial writer is a prerequisite; E05, E07, E10, E11, E18, E20 and E21 do not ship before then. Still a person to name (DECISIONS O8) |
| 2 | A "no interest" preference | Ruled: added to the engine specification (`08-planning-engine.md`, section 5): it removes rate-based comparisons and orders debts by the user's own ranking. E07 is not shown to a user who has set it |
| 3 | Behavioural sources recalled or search-confirmed | Ruled: checked at source before any external use; none is shown to users |
| 4 | The monthly review ritual has no engine event | Ruled: a calendar event tied to the start of the plan's cycle |
| 5 | "First month on plan" depends on a stored accepted plan | Ruled: the accepted plan is stored (D2), so it can be built |
| 6 | The shortfall wording assumes a route to a human counsellor | Ruled: none is promised. The wording lists options and says to speak to the lender. Whether to name an Egyptian debt-advice body is for the local reviewer (DECISIONS O7). E17 and E21 are rewritten for D26: no engine-chosen order |
| 7 | No third-party story at launch | Accepted; early trust comes from the product's transparency |
| 8 | Comprehension checks | Ruled: not at launch; understanding is judged by behaviour |
| 9 | "Tell me more" is limited to 120 words | Open: if a moment (E06, E08, E21) does not fit honestly, the line is cut, not the caveat |
