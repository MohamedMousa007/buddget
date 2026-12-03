# 05. Onboarding and the Budget Builder: who does what

Status: rewritten 2026-12-03 under D41. The planner no longer designs onboarding. Onboarding is the app's separate guided tour, designed on the onboarding branch (`docs/product/onboarding-v2/BUILD_PLAN_V5.md`, draft PR #137). How the builder starts from it, what it reads and the four starts it must handle are in `24-builder-on-new-onboarding.md`, which governs. The earlier text of this document (the eight planner onboarding screens, the permissions table and the onboarding acceptance items 1 to 9) is removed; history is in git.

## 1. The division in one sentence

**The tour records who the user is financially and where their money moves, in the app's own records. The Budget Builder starts from the Budget page's empty state, reads those records, asks only what is missing and turns it into a plan.** It must also work from scratch when the person has no data (document 24, section 3).

## 2. What the builder owns

| Fact | Where it lives | Builder behaviour |
|---|---|---|
| Anything the tour records (profile, accounts and cards, income source and payday, subscriptions, debts, lent money, goals, savings) | The app's records | Read, never re-asked; a gap in a record is asked as that record's field through the app's own sheet (document 24, section 3, rules 1 to 6) |
| Housing, household, everyday costs, yearly costs, family support, events, preferences, a card's pays-in-full and due day, a debt's rate and standing, the slow month | `financialProfile.budgetProfile` (D41) | Asked by the questions in document 07, by value of information |
| Plan, paces, trims, ranking of debts | The accepted plan with its snapshot | Written when the person accepts a plan |
| Reminders and message tracking | The tour (a stop and its finish pop-up) | Not a planner step |

## 3. Questions (the gap and from-scratch path)

Open ones only, a few at a time, most important first, each with why. "None", "not sure", "later" on every one. Before a new record is written, anything held that could be the same thing shows a "same as this one?" card (D23). A figure far below the verified range raises "this looks low for a household like yours" (D22); the table of ranges starts empty, so this card does not appear until a range is verified (K7). A cost with no schedule in the user's words appears as "each month" for the person to correct; the schedule is asked first only for a commonly yearly or termly category or a large amount (K5).

## 4. The plan review and pay dates

The review shows nothing trimmed by itself; where a step still needs money it offers named suggested trims the person accepts one at a time (D24). It shows three versions of the month (K1): as you live now, with the trims you chose, and if you accepted every suggested trim. In shortfall it shows needs and essential known costs paid first and one ranking of everything else that is owed (D26, K3), with legal-risk items flagged and suggested first (K6); until the person ranks, the money left is shown as not yet shared out and the status stays "shortfall" (K2). Pay dates show the same plan on real dates.

When a plan is opened after prices changed materially (D35), a notice reads "Prices updated on [date]" with the effect on the person's own numbers and a one-tap new version (D31). The plan is never recalculated silently.

## 5. Accepting a plan

A plan can be accepted at any readiness level and in shortfall, labelled as what it is (D13). Approval writes the tour's Budget stop as done through the tour store (document 24, section 5, item 7).

## 6. Manual mode

Manual building is the same screens with the question step replaced by the category library (document 12): the person picks lines and types amounts, and the same engine gives the same headline, warnings and pay-date check. There is no separate manual engine (D14).

## 7. What changes for existing users

Records without tour status count as known; topics with no record are asked (start D in document 24). The existing plan stays active until the person accepts a new one.

## 8. Acceptance (builder only)

1. Nothing the tour recorded is asked again, in any form (document 24, section 3).
2. "Recommended" changes none of the user's spending; every trim is named and accepted by the user (D24).
3. In shortfall, the engine chooses no order within what is owed after needs and essential known costs; the user's ranking decides, and items with cheques or a trust receipt are flagged and suggested first (D26, K3).
4. A plan keeps its snapshot; an update shows "Prices updated on [date]" and waits for the user (D31).
5. A cost with no schedule in the user's words is shown as "each month" and can be corrected in one tap; a school fee or a very large cost asks first (K5).
6. A dated payment with legal risk that the month cannot fund makes the plan a shortfall; lifestyle is not funded ahead of it (K6).
7. A cost paid by credit card is spending in its category for the month but is not cash on its own day; the card's payment leaves on its due day, once (D40).
8. A person with a slow month is never told "covered" alone when needs would go unpaid in it (D39).
9. Edited words in a description are re-read without a model; nothing saved changes without a tap (D36).

Acceptance items 1 to 9 of the earlier version that concerned onboarding screens (a salary entered in onboarding, weekly pay-date picker, accounts and cards on one screen, "just ask me", description cards, resume across devices, the SMS screen, reminder switches, a wage said twice) are superseded by D41; the tour's own acceptance is in its branch.
