# 05. Onboarding and the Budget Builder: who does what

Status: proposal for owner approval. Screens are shown working in the simulation (document 16); the journey is drawn in document 12.

## 1. The division in one sentence

**Onboarding establishes who the user is financially and where their money moves. The Budget Builder completes the picture and turns it into a plan.** They are two moments in one journey over one profile, not two questionnaires. Because both read the same facts, the builder cannot ask for anything onboarding collected.

## 2. Purpose, entry and exit

| | Onboarding | Budget Builder |
|---|---|---|
| Purpose | A foundation good enough for a first honest picture | A plan the user can use, with its gaps named |
| Time | About three minutes; every screen can be skipped | As long as the user wants; can stop after any answer |
| Starts when | A new account's first server sync has finished and the account holds nothing (the existing eligibility rule, unchanged) | The user taps "Build my plan", from onboarding, from the plan page, or from Buddgy |
| Collects | Identity and planning currency; how the user wants to tell us; every income and its schedule; accounts and cards; the big fixed things (home, people who depend on them, whether they owe anyone) | Whatever is still open, by value of information: bills, food, transport, each debt's details, subscriptions, savings, yearly costs, lifestyle, goals, preferences |
| May also collect | Everything, if the user chooses to talk or type: a description given in onboarding fills the builder's work in advance | Nothing onboarding already has |
| Ends when | Income is known (a plan can be sketched) or the user leaves | The user accepts a plan, or leaves with their answers saved |
| Leaves behind | Records and facts, readiness "a first sketch" or better | An accepted plan with its snapshot, and the open questions it still carries |
| If skipped entirely | The app works; the checklist shows what is missing; the next open question is offered from the plan page | Same |

Readiness at exit is a level, not a gate (document 08, section 8). A user may accept a first-sketch plan; it is labelled as one.

## 3. What each screen owns

| Fact | First asked in | Stored as | Builder behaviour |
|---|---|---|---|
| Name, country, language | Onboarding 1 | Profile | Never asked |
| Planning currency | Onboarding 1, shown as an editable choice with the country's currency preselected | Setting; system Cash follows it through the existing switch logic | Never asked |
| Each income: amount, currency, how often, when (a day, or a window of days), into which account, take-home or not, steady, varying or seasonal (an amount by month) | Onboarding 3, on the one income sheet | `income_sources` | Read. A missing detail (a slow month for varying income) is the only thing it may ask. A seasonal income is planned on the year's average month and the review names the low months (K8) |
| Accounts and cards (a card's balance and limit may be entered with it) | Onboarding 4 | `payment_methods` | Read. Savings elsewhere (certificates, with their maturity date; cash at home; gold) asked once if nothing is recorded |
| Home: rented, owned, with family, provided by work | Onboarding 5 | Fact | Asks cost and due day if missing; "paid or still paying" if owned |
| People who depend on the user; a partner | Onboarding 5 | Facts | Asks the follow-ups those unlock |
| Whether money is owed to anyone | Onboarding 5 (yes, no, later) | Fact, or a first debt record | Each debt's payment, rate, schedule, standing; "anyone else?" |
| Reasons for coming | Onboarding 2 (optional) | Preference | Used to order questions and word the review; never a substitute for goal records |
| Bills, food, transport, subscriptions, yearly costs, lifestyle | Builder | Records | |
| Goals | Builder, or any time in conversation | `goals` | |
| Paces and scenario | Review | Preferences on the plan | |
| SMS tracking, reminders | After the first plan | Device and settings | |

## 4. The onboarding screens

1. **You.** Name, country, language, planning currency (editable chip, not a caption).
2. **How would you like to tell me?** Talk, type, or just ask me. With the consent line for sending words to the AI service. Choosing "just ask me" needs no consent.
3. **Money in.** One sheet per income; frequency chips; the picker that fits the frequency; currency; receiving account; "add another income" with a count.
4. **Where it lives.** Accounts and cards on one screen; a card sits under its account or stands alone; "add another" always visible; a count in the heading.
5. **The big fixed things.** Three short questions: home, who depends on you, do you owe anyone.
6. **(If they talked or typed) Here is what I understood.** Cards, grouped; accept, edit, remove; nothing saved before this.
7. **Your first picture.** What comes in, what is already committed, what is left, on pay dates; the checklist with its level; "Build my plan" or "Later".
8. **Two things that keep the plan true.** Message tracking and reminders, each explained, each with its own decision (section 6).

A user who talks for a minute on screen 2 may find screens 3 to 5 already filled; those then show what was understood for confirmation rather than asking.

## 5. The builder screens

1. **What Buddgy knows.** The checklist by part of life, the money-by-evidence bar, the level, "what you told me".
2. **Questions.** Open ones only, a few at a time, most important first, each with why. "None", "not sure", "later" on every one. Before a new record is written, anything held that could be the same thing shows a "same as this one?" card (D23). A figure far below the verified range for a household like theirs raises "this looks low for a household like yours; is that right?" (D22); the user's figure is never changed by it. The table of ranges starts empty, so this card does not appear until a range is verified (K7). A cost with no schedule in the user's words appears as "each month" for the user to correct; the schedule is asked first only for a commonly yearly or termly category or a large amount (K5). After a description, ordinary costs nobody mentioned (transport, personal spending, small bills) are still asked.
3. **Your plan.** The review (document 12, screen 8). Nothing the user spends is trimmed by the plan; where a step still needs money the review offers named **suggested trims** the user accepts one at a time (D24). The review shows **three versions of the month** (K1): as you live now (no trims), with the trims you chose, and if you accepted every suggested trim; each trim says what it buys and by when. In shortfall the review shows needs and essential known costs paid first and **one ranking of everything else that is owed** (D26, K3), with legal-risk items flagged and suggested first (a dated payment with legal risk is funded before lifestyle, K6); until the user ranks, the money left is shown as not yet shared out and the status stays "shortfall" (K2).
4. **Pay dates.** The same plan on real dates.

When a plan is opened after prices changed materially (one of the user's own figures moves by at least 1% of the income the plan is built on, or the status changes; D35), a notice at the top reads "Prices updated on [date]" with the effect on the user's own numbers and a one-tap new version (D31). The plan is never recalculated silently.

Manual building is the same four screens with the question step replaced by the category library (document 12): the user picks lines and types amounts, and the same engine tells them what the month can bear, with the same warnings. There is no separate manual engine.

## 6. Permissions, in context

Research 04 sets the rules; the design follows them.

| Permission | When | Screen content | Decline |
|---|---|---|---|
| Send words to the AI service | Before the first description is read | What is sent (the description, currency, country), what it is used for, that it can be withdrawn. An explicit agree | Guided questions, fully functional |
| Android SMS | After the first plan, on a screen of its own | What is read (incoming bank and wallet messages only), what leaves the phone, where it goes, how long it is kept, that it can be turned off. One primary action; "Not now" is a real choice. Nothing preselected. Then the system dialog | The app continues with manual, voice and receipt entry; offered again only from Settings |
| iPhone message forwarding (Shortcuts) | After the first plan | The same disclosure; a "Continue" button into the two-minute guide | Skipped; the app works without it |
| Notifications | After the first plan, or when the user taps a reminder control | Separate switches: pay-day set-aside, bill due, line running over. Defaults on for the first two. A "Continue" button, then the system prompt on Android; provisional delivery on iPhone | In-app reminders only; no repeat prompt |
| Memory across conversations | With the first confirmed description | What is kept, where to see and delete it | Facts are still stored as the profile; conversational notes are not |
| Product learning | Settings, off by default | What it means | Nothing changes for the user |

Today the SMS card's "Not now" and the footer "Continue" do the same thing and both skip the reminders card; an Android denial shows nothing (audit 01, 3.5).

## 7. What changes for existing users

They never see onboarding. The plan page shows the checklist; facts carried from the old profile appear as "said once" with one confirmation card; the next open question is offered there. Their existing plan stays active until they accept a new one.

## 8. Acceptance

1. A salary entered in onboarding is never asked for in the builder, in any form.
2. A weekly earner picks a pay date, not days of the month.
3. A user can add three accounts and two cards on one screen without leaving it, and the heading shows the count.
4. A user who taps "just ask me" completes onboarding without typing a description and without the AI consent.
5. Everything said in a description appears on a card or is listed as not understood; nothing is silently dropped.
6. Leaving at any screen and returning on another device opens on the checklist with every answer intact.
7. The SMS screen has one primary action and one real "Not now"; neither is preselected; declining shows no system dialog.
8. Pay-day and bill reminders are separate switches.
9. A wage entered in onboarding and mentioned again in a description is one income, after a "same as this one?" card (D23).
10. "Recommended" changes none of the user's spending; every trim is named and accepted by the user (D24).
11. In shortfall, the engine chooses no order within what is owed after needs and essential known costs; the user's ranking decides, and items with cheques or a trust receipt are flagged and suggested first (D26, K3).
12. A plan keeps its snapshot; an update shows "Prices updated on [date]" and waits for the user (D31).
13. A cost with no schedule in the user's words is shown as "each month" and can be corrected in one tap; a school fee or a very large cost asks first (K5).
14. A dated payment with legal risk that the month cannot fund makes the plan a shortfall; lifestyle is not funded ahead of it (K6).

## 9. The journey as now built

The prototype presents onboarding and the builder as four chapters (About you, Your money, A few questions, Your plan) with Buddgy, three reveals, a pinned capsule, a money bar and "your next three moves", credit cards as a way to pay (D40), and an Arabic draft with the consent, disclosure, disclaimer and legal-risk texts held. The division of work in this document does not change. The screens are in `12-journey-and-mockups.md` section 6, `22-design-review.md` and `simulation/UI_NOTES.md`; the pages are linked from `16-simulation.md`. Added acceptance, from the engine rounds:

15. A cost paid by credit card is spending in its category for the month but is not cash on its own day; the card's payment leaves on its due day, once (D40).
16. A person with a slow month is never told "covered" alone when needs would go unpaid in it (D39).
17. Edited words in the description are re-read without a model; nothing saved changes without a tap (D36).
