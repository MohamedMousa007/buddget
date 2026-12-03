# 24. The budget builder on top of the new onboarding

Status: 2026-12-03, owner's instruction: "review that new onboarding design carefully and see everything that changed, and adapt the new budget builder to that onboarding design (it will usually continue from what the onboarding already completed ... but it should also be ready to start from scratch if for some reason user has no data. Also, remove the onboarding part completely from the current approach as we changed it entirely."

This document supersedes every part of this package that designed an onboarding (documents 04, 05, 07 and 12 where they describe onboarding screens, and stage C's "new onboarding" in document 15). The engine, the plan, the questions, the review and the validation work stay. Historical records (00, 17 to 19, the validation runs) are not edited.

Source read: branch `claude/buddget-onboarding-redesign-99c340` at `82d7bd31` (draft PR #137), files `docs/product/onboarding-v2/V4_RULES.md`, `V5_RULES.md`, `BUILD_PLAN_V5.md`, `SCREENS_SPEC_V4.md`, and the v5 prototype screens `10-start`, `11-questions`, `30-income-bills`, `40-savings-debts`, `60-budget`, `70-finish`. The branch changes nothing under `src/` or `supabase/`. Read on `main`: `OnboardingRecord` and `FinancialProfile` in `src/lib/store/types.ts`, `CreateChooser.tsx`, `StudioPage.tsx`, `flowReadiness` in `src/lib/budget/flow/flow.ts`.

## 1. What changed

| Before (this package) | Now (onboarding v5) |
|---|---|
| The planner owned onboarding: You, How to tell me, Money in, Where it lives, The big things, Your words, What I understood, Keeping it true | A guided tour over the real app owns all of that: start questions, then 9 stops (Flow, Accounts, Bank messages, Income, Subscriptions, Savings, Debts, Goals, Budget), each on the real page with the real sheets |
| The planner kept its own profile store (`profile_facts`, stage C) | The tour writes the app's own records: accounts and cards, income sources, subscriptions, debts, goals, pockets and holdings, and the profile's country and currencies |
| Bank messages and reminders asked after the first plan | Bank messages are a tour stop; reminders are the tour's finish pop-up |
| The planner's journey started on its own first screen | The builder starts from the Budget page's empty state (`CreateChooser`): three intent cards (Save more, Plan a big goal, Get out of debt) and "build it yourself" (Blank, Template, Copy a plan) |
| Description in your own words as the main way in | Only the goal question has a "tell Buddgy in your own words" box; the tour has no general description step |

What the builder therefore is: everything after the person taps an intent card or "build it yourself". It reads what exists, asks only what is missing, builds the plan with engine v3, shows the review, and ends when the person approves a plan. Approval marks the tour's Budget stop as done.

## 2. The contract (what the builder receives)

| Fact | Where the tour leaves it | How the builder treats it |
|---|---|---|
| Country, main currency (the one paid in), secondary currency | Profile | Country picks the country pack (D38); main currency is the plan currency |
| Goals: type, name, target, date, monthly | Goal records (real add-goal flow) | Engine goals; never re-asked. A missing price or date is asked only if empty |
| Debts: credit card, installment, borrowed | Debt records and card records (real sheets) | Engine debts and cards (D40). Rate, standing, pays-in-full and due day are asked only if the record lacks them |
| Money lent | A lent record (or a mapped personal debt kind; the tour still has to decide, BUILD_PLAN 3.3) | Engine "owed to you" |
| Accounts and balances; cards under accounts | Account and payment-method records | Engine accounts; free to spend = balance minus pockets |
| Bank messages on or off | SMS state | Not a planner input; it changes only whether "observed" evidence will exist later |
| Income source with payday (weekend snap) | Income source record | Engine income; the snapped next payday is used as given |
| Irregular income ("What's your income like?", optional monthly average) | Tour status `income: none` and the record field `incomeVaries` set by the new `IncomeVariesSheet` (onboarding PR #144); no income source | NOT a closed topic: opens the usual-month and slow-month questions (D39) |
| Subscriptions | Subscription records | Engine spending lines with their schedule |
| Savings: pockets inside accounts, holdings (gold, stocks, crypto at live prices, property, certificates) | Pocket and holding records | Reserve and savings; a holding's value comes from the app's price table with its date; a certificate is locked until it matures (B8) |
| Tour progress | `financialProfile.onboarding.tour = { stop, paused, status: Record<stop, done \| none \| skipped> }` (to be added by onboarding phase 1) | See the rules in section 3 |
| Builder answers that have no record (housing, household, everyday costs, yearly costs, family support, events, preferences) | `financialProfile.budgetProfile` (already exists on `main`: "Stable answers from the budget builder ... reused on the next build and by Buddgy") | One home for every planner answer without a record; no new table for stage B |

## 3. "Already known": rules and the four starts

Rules, in order:
1. A record beats a status. If a goal record exists, goals are known, whatever the Goals stop says.
2. `none` closes a topic only when no record exists, and only for topics where none means none: debts, savings, subscriptions, goals.
3. Income `none` means irregular income, not no income: it opens the varying-income questions.
4. `skipped` or a missing status means unknown: ask, in the planner's normal order of value (document 07, section 4).
5. Nothing the tour wrote is re-asked or overwritten. A gap in a record (a debt with no rate) is asked as that record's field, through the same record.
6. One write path per record: where the app has a sheet for a record (income, account, card, debt, goal, subscription, savings), the builder opens that sheet to add or correct it, instead of a planner form. Planner fields exist only for facts with no record.

The four starts the builder must handle (each becomes a prototype starting state and a test):

| Start | What exists | What the builder asks first |
|---|---|---|
| A. Full tour (persona Mohamed) | Every stop done or none | Only the gaps: housing, household, everyday costs, yearly costs, card or debt fields missing |
| B. Mixed | Some stops `none`, some `skipped` | Skipped topics in order of value; nothing for `none` topics without records |
| C. No tour ("I'll explore on my own") | Profile only, maybe nothing else | Everything, from scratch, in the planner's order (income first) |
| D. Older user | Records, no tour status | Records count as known; topics with no record are asked |

Acceptance check against the onboarding mockup (persona Mohamed): free to spend 29,199 (CIB 44,199 minus the 15,000 Emergency pocket), the Dahab goal at about 2,143 a month (15,000 by July 2027), next payday Thursday 24 December. If the engine disagrees, that is a conflict to report to the onboarding session, not something to tune.

## 4. Removed from this package

- Prototype screens 1 to 8 and 15 (You, How to tell me, Money in, Where it lives, The big things, Your words, What I understood, Keeping it true), the "first picture" reveal before the builder, and the onboarding parts of the design review (chapters "About you" and "Your money", the per-day reveal after income).
- Document sections that design onboarding screens; stage C's "new onboarding"; the planner's own SMS and reminders step.
- Kept: the engine's questions for every domain (they are the from-scratch path and fill gaps), the review, pay dates, prices updated, build it yourself, Ask Buddgy, the Arabic draft and held texts, countries and currencies, credit cards.

## 5. Conflicts and questions for the onboarding session

1. **"78% known".** Today's Studio computes it as the share of question weight answered (`flowReadiness`). The owner's brief forbids a made-up accuracy score. Proposal: keep the words "% known" but compute it from engine v3 as the share of the month's money (income and outgo) whose amount comes from the person (a record, confirmed or stated) rather than estimated or missing. The persona's figure then comes from the engine, not a constant; the mockup's 78 is a placeholder until computed.
2. **"Pay off cards and loans in the smartest order"** (the Get out of debt card). When money is short the person ranks what they owe (D26, K3); the engine suggests an order only when there is money to spare, and shows both orders with their costs. Proposed copy: "Pay off cards and loans, with a clear order and a date."
3. **What an intent card changes.** The engine's fixed order stays: needs, essential dated costs, what is owed, the starter safety net. The intent decides only how money left after that is shared: Save more puts the fuller safety net and a saving rate first; Plan a big goal puts the chosen goal first; Get out of debt puts extra debt payments first. A deterministic rule, recorded in the plan.
4. **The builder's first card.** The v5 mockup shows today's Studio card asking about housing. The builder keeps that card's look (stage bar, Buddgy mark, question, why-line, controls) and uses the tour's shared pieces (`TourBubble`, `BuddgyIcon` moods, `V3SheetHeader`, `SelectableCard`, `Progress`, `TransactionRow`); no second Buddgy speaker or highlight.
5. **Data the tour does not collect** that the builder will ask: housing, household and dependants, everyday costs (food, transport, utilities), yearly and dated costs (school fees, licence, insurance), family support and what it covers, upcoming events, savings circles, a card's pays-in-full and due day if the card sheet lacks them, debt rate and standing, the slow month for varying income. None needs the tour to change.
6. **"Lent" money** needs a record kind (BUILD_PLAN 3.3); the builder reads whichever the tour picks.
7. **Budget stop done**: the builder writes `tour.status.budget = 'done'` when a plan is approved, through the tour store. Built in onboarding phase 1 (PR #141, behind `onboarding_v2`): call `setTourStopStatus('budget', 'done')` from `src/lib/onboarding/tour.ts` on approval; it does nothing for a user with no tour. Finish setup counts Budget as done with that status or a live plan (`hasLiveBudget`, `src/hooks/useSetupProgress.ts`).
8. **Dependencies**: the card model (PR #130, unmerged) is what the builder reads for cards; v5 itself awaits the owner's approval.

## 6. Owner decisions

1. Describe-in-your-own-words: it was in the brief, and v5 has no general home for it. Options: (a) a "Tell Buddgy instead" box on the builder's question card, read deterministically (D36), filling only gaps; (b) drop it from v1. Recommendation: (a), matching the tour's goal box.
2. The "% known" definition above.
3. The intent rule above.
4. Template and Copy a plan: existing app features; the builder keeps them as they are (out of scope for engine v3 unless the owner wants them rebuilt on it).

## 7. Plan

| Step | Owner | What | Done when |
|---|---|---|---|
| 1 | Planner session | Freeze the contract: this document, plus fixtures of the four starts as app-shaped records | The onboarding session agrees to section 5, or answers it |
| 2 | Planner session | Prototype: remove onboarding screens; entry is the Budget empty state; an adapter turns app-shaped records into engine input; the four starts; the builder uses the onboarding kit's look | The persona's three acceptance figures match; the four starts pass in the suite |
| 3 | Onboarding session | Phase 1 tour core (store, record field) and phases 2 to 6 | Its own plan |
| 4 | Planner session | Production stage A then B (document 15): engine v3 in `src/lib/planner` behind a flag, the adapter over real records, the builder screens, `budgetProfile` writes | The harness passes on real tester records (read-only run first) |
| 5 | Both | Join at onboarding phase 6: the intent cards open the builder; approval marks Budget done | One end-to-end journey on dev.buddget.app |
