# 25. The builder flow, redesigned

Status: 2026-12-03, owner's feedback on the builder question screen (screenshot of "Do you owe money to anyone"): "3 CTAs in the same page? not to mention the none, not sure, later which I do not like at all. The builder should feel: modern; smooth and easy to understand; minimalistic and not crowded; deterministic; extremely personalized and accurate; educational. I do not like these many CTAs and the pills for answering everything and the not sure none and later." Method: the design-critique framework and the UI/UX guidance (one primary action per screen, progressive disclosure, no overwhelm up front; the database had no closer match, so these are its built-in defaults). Supersedes the builder question screen in document 22 section 3 and in `simulation/UI_NOTES.md`. The engine, its questions and its rules do not change; only how a question is shown and answered.

## Critique of the current screen

| Finding | Severity | Why it fails |
|---|---|---|
| Six actions compete: Open the Debt sheet, None, Not sure, Later, Tell Buddgy instead, Build my plan now, Change my last answer, plus Dismiss on a toast and the Test menu | Critical | Nothing reads as the next step; a beginner cannot tell which tap answers the question |
| None / Not sure / Later as pills under every question | Critical | They are meta-actions about the form, not answers; they look like answers and double the choices |
| "This belongs to a record in your app (Debt), so it is answered in that record's own sheet" | Critical | Explains the system's plumbing instead of asking; an extra tap before any answer |
| "Build my plan now" and "Change my last answer" on every question | High | Exit and undo dressed as primary actions; Back already undoes |
| A large "left after what you must pay" card above the question | High | Pushes the question below the fold; the number does not change on this screen |
| "18 more questions after this" | Medium | Reads as a burden, not progress |
| A toast "Home: all there" over the actions | Medium | Covers the controls; celebration at the wrong moment |
| "Why I ask" as a paragraph under the title | Low | Always present, adds weight; useful only to some |

What works and stays: one question at a time; the person's own numbers drive what is asked; Buddgy's voice; tokens and real components.

## The new pattern: one question, one answer

Every builder screen is one question with one way to answer it.

1. **The question is the screen.** A large, personal question in Buddgy's voice using what is known: "Mohamed, where do you live?", "What do you pay in rent each month?", "Do you owe money to anyone?". One short line under it only when it helps.
2. **Answers are the controls.** For a choice: large tiles (SelectableCard), one tap answers and moves on with a short slide. No Save button. For an amount: one large amount entry (AmountHero) with the currency, and a single primary "Continue" pinned at the bottom. For a date or a day: the app's picker opens inline.
3. **"None" becomes a real answer where it is one.** "Do you owe money to anyone?" shows tiles: Credit card, Instalment, Money from someone, Someone owes me, and "No debts". "Do you have savings?" ends with "No savings". No generic None pill anywhere.
4. **"Not sure" lives where it makes sense.** Only under an amount: a quiet link "I'm not sure, estimate it for me". The estimate is shown and labelled as Buddgy's estimate, and "% known" says so. No Not sure on choices: a choice has an answer.
5. **"Later" is Skip, in the top bar.** The top bar holds Back (undo the last answer), a segmented progress bar by topic (Home, Everyday, Debts and cards, Goals and savings, Your plan), and a quiet "Skip". Skip keeps the question open; the plan says what it is missing.
6. **A record is answered by opening its sheet directly.** Tapping "Instalment" opens the app's debt sheet preset to that kind; on save the flow continues. No explanation card about records.
7. **"Tell Buddgy instead"** becomes a small keyboard-and-mic icon in the top bar of the question card; it opens the free-text box. Not a full-width button.
8. **No exit on every screen.** "Build my plan now" appears once, when every needed question is answered: a short topic-end screen says "That's enough for a solid plan. Build it now or sharpen it" with one primary (Build my plan) and one quiet text link (Keep going).
9. **The live number is small and moves.** "Left after what you must pay" is a slim figure in the top bar under the progress, and it animates when an answer changes it ("was 31,000, now 23,500"), so each answer visibly matters. No big card.
10. **Teach in one line, after the answer.** After a meaningful answer, a one-line insight slides in under the next question, from the person's own numbers only: "Rent is 23% of your salary", "That is EGP 1,267 a day after bills". "Why I ask" moves behind a small "Why?" link.
11. **Topic starts and ends.** Each topic opens with Buddgy and one line ("Three quick ones about your home") and closes with a check animation on its progress segment, not a toast.
12. **Counts.** One primary action at most per screen; no more than one quiet text action; tiles and the amount field are the answers. 44 px targets; tokens only; real phone size; both languages.

## Per question type

| Type | Controls | Moves on |
|---|---|---|
| Single choice | Tiles, with icons for things | On tap |
| Multi choice | Tiles with ticks, then "Continue" | On Continue |
| Amount | AmountHero, currency, "I'm not sure, estimate it for me" | On Continue |
| Amount + day | AmountHero, then the day picker on the same screen | On Continue |
| Record | Tiles that open the real sheet preset | When the sheet saves |
| List (bills) | Suggested rows as tiles that become amount rows, "Add another" | On Continue |
| Yes / no | Two tiles | On tap |

## What the person sees from start to plan

Budget page intent card, then topic Home (Buddgy line, 2 or 3 questions), Everyday, Debts and cards, Goals and savings, each ending with its progress check, then the "enough for a solid plan" screen, then the plan reveal: the headline, the money bar, the next three moves, and the folded details.
