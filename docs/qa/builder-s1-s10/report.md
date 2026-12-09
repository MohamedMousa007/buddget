# QA report: Budget Builder S1-S10 on dev 3e23cf3e

Date: 2026-12-09. Target: https://dev.buddget.app.

**Build check:**
- `origin/dev` HEAD is `3e23cf3e`.
- `/api/health` reported commit `3e23cf3`.
- The GitHub deployment for that SHA reported `success`.

**Run setup:**
- Playwright `mobile` project, `Africa/Cairo`, 1 worker, no retries, trace off. The specs ran at 390x844 and the hand walk at 393x852.
- Sign-in through the auth API (fixtures); no password was typed.

**Users:**
- Synthetic `qa-e2e-*` users only, one per test, each deleted by the fixture in its teardown.
- There were never more than 2 alive at once: at most one spec run and one probe run at a time.
- Totals: 51 users in the main ledger for this job and 19 in the probe ledger. `cleanup.ts --check-mine` on both ledgers gives **still on the server 0**.

**Change from the brief: no `admin_staff` rows were added.**
- This session's standing rules allow no DB writes beyond the synthetic users, and granting staff on the live database needs the owner's own OK.
- The `planner: true` fixture forces `planner_v3` on in the browser, and the builder is gated only on the client. So every spec reached the builder without staff.
- Nothing in this report is blocked by that.

## Verdict

As written, **4 of 19 specs pass**.
- 14 of the 15 failures are **test bugs**: locators, a seeding method and a settings control that do not match the app.
- 1 is a **real app bug**: `data-planner-flow` is dropped (F1).

With the locator fixes applied in probe copies (`probes/probe-*.diff.txt`), **10 of 19 pass**. The other 9 fail on the seed method (4), two remaining locator bugs (2), two sign-in waits that timed out (2), and one stuck page (F2).

The hand walk found:
- 3 real app bugs: the skeleton that does not resolve (F2), English text in an Arabic error (F3), and the theme reverting (F4).
- A set of P2 and P3 UX issues.

## Specs (as written)

| Spec / test | Result | Real or test bug | Cause |
|---|---|---|---|
| `approve` A1 first plan, Undo | FAIL (timeout) | **Test** | `buildPlan` looks for `{ name: 'Skip', exact: true }`. The button's accessible name is "Skip this question: the plan will say what it would change" (`q.skip_label`), so nothing is skipped and "Build my plan" never shows |
| `approve` A2 replace plan via ActivateSheet | FAIL | **Test** | Same `buildPlan` Skip locator |
| `approve` A3 money short, rank first | FAIL | **Test** | Same |
| `approve` A4 step sheet, why | FAIL | **Test** | Same |
| `blank` B1 Blank opens the lines page | **PASS** | | |
| `blank` B2 add from library, reload | FAIL | **Test** | `seedIncome` writes `buddget-storage` in localStorage and reloads. The server pull replaces it ("Comes in EGP 0"), so `[data-left]` (shown only when income > 0) never renders |
| `blank` B3 change amount, 0 refused, remove | FAIL | **Test** | `getByRole('button', { name: /^Food/ })` matches 2 buttons: the "Food 4 kinds" group card and an option chip |
| `blank` B4 line of your own keeps its group | FAIL | **Test** | Same ambiguity with `/^Transport/` |
| `blank` B5 Use this plan to review | FAIL | **Test** | Same ambiguity with `/^Housing/` |
| `chat-handoff` H1 card offers only the builder | **PASS** | | |
| `chat-handoff` H2 lands on the new builder | FAIL | **Real (F1)** | The builder is on screen (shot 1), but `[data-planner-flow]` is not in the DOM |
| `q-flow` Q1 "Save more" opener | FAIL | **Test** | The mic button is named "Record a voice message"; the spec looks for `/^(Use the mic\|Dictate\|Start recording)/` |
| `q-flow` Q1 "Plan a big goal" | FAIL | **Test** | Same |
| `q-flow` Q1 "Get out of debt" | FAIL | **Test** | Same |
| `q-flow` Q2 draft resumes | **PASS** | | |
| `q-flow` Q3 answer, Back, Skip, undo | FAIL | **Test** | Same exact-`Skip` locator as `buildPlan` |
| `q-flow` Q4 check my answers, % known | **PASS** | | |
| `q-flow` Q5 leave asks first | FAIL | **Test** | Same Skip locator. In the probe, the next step `bar.getByRole('button', /^(Back\|Close)/).first()` picks "Back" (which undoes the skip), not "Close", so no leave confirm can show |
| `q-flow` Q6 Arabic | FAIL | **Test** | Settings has no `radio` named عربي/Arabic. Language is a toggle button, "Language: English", in Preferences > Quick actions |

![spec failures](shots/1-spec-failures.png)

### Probe re-run with the locator fixes (`probes/probe-*.diff.txt`): 10 pass, 9 fail

**Now passing:**
- B3: amount saved once, 0 refused, line removed.
- H2: lands on the builder, saves no plan and no answer.
- Q1 for all three starts.
- Q3: Back reopens in change mode; Skip moves on; Back undoes the skip.
- Plus the 4 that passed as written: B1, H1, Q2, Q4.

**Still failing:**
- **A2, A3, B2, B5: the income seed is lost** (same cause as B2 above). The review shows "No income is known yet" or "Where your EGP 0 goes" (shot 1, last panel). These need income added through the UI (Paydays > Add income) or a server-side seed. Nothing here points to the plan logic.
- **B4:** a second, direct `/^Transport/` locator in the test body that the probe did not patch.
- **Q5:** the Back-vs-Close pick described in the table.
- **A1 and Q6:** the fixture's sign-in check timed out after 60s, while a second run was using dev at the same time. Infra, not the builder.
- **A4:** the `/budget-setup` skeleton never resolved: see F2.

The builder flows these 9 cover were **not verified**: approval, ActivateSheet, rank and the leave confirm. They need the seed and locator fixes, then a re-run.

## Real app bugs

### F1 (P3, breaks automation): `data-planner-flow` never reaches the DOM
- **Where:** `PlannerPage.tsx:317/334/341` passes `data-planner-flow` to `PageBody`. `PageBody` (`src/components/layout/PageContainer.tsx:45`) takes only `narrow`, `className` and `children`, so the attribute is dropped.
- **Impact:** users see nothing wrong. Every spec that waits on `[data-planner-flow…]` fails, including the `buildPlan` review check in A1-A4. Other markers render: `data-review`, `data-approve`, `data-opener`, `data-q`, `data-q-bar`, `data-blank-builder`.
- **Fix direction:** add a wrapper element in `PlannerPage`, or an additive pass-through of `data-*` props in `PageBody` (a shared component, with the default unchanged).

### F2 (P2): the `/budget-setup` skeleton sometimes never resolves on a new account
- **Seen:** on 3 page loads it stayed on the 4-row skeleton for 15 s or more:
  - walk en-light "goal";
  - walk ar-dark "blank";
  - probe A4.
- **Also slow:** on several other loads the skeleton was still up at about 1 s, then resolved (shot 5, first panel). The chat hand-off also lands on the skeleton, with its toast (shot 2).
- **Cause:** `src/app/(app)/budget-setup/page.tsx` renders `BudgetPlanPage ready={hasPlans || (loaded && synced)}`, where `synced = serverSyncedFor === user.id`. If the first settings pull of a new account is slow or never sets `serverSyncedFor`, the chooser never shows. There is no timeout, retry or fallback.
- **Fix direction:** time out the wait, or fall back to the chooser after a few seconds.

![skeleton](shots/2-budget-skeleton.png)

### F3 (P2): English field name in an Arabic validation error
- **Seen:** in Arabic, on the housing cost question, Continue without a day shows `املأ "Day it is due"`. The field's own label is Arabic (يوم الاستحقاق). Seen in AR light and AR dark.
- **Likely cause:** the "fill in" message takes the field name from an English-only source.

### F4 (P2, intermittent 1 of 10 dark walks): dark theme reverted to light
- **Seen:** in the ar-dark "debt" walk, dark was selected in Settings and `<html>` had the `dark` class, but `/budget-setup` rendered light (shot 3, second panel).
- **Likely cause:** a server settings pull landed after the local change and overwrote it. Same family as F2 and the lost income seed. Not proven.

## Hand walk: 393x852, EN/AR x light/dark, all 5 starts

**Coverage:** the Save more, Plan a big goal and Get out of debt intents, Blank, and the Buddgy chat hand-off (with `/api/buddgy/turn` stubbed as in `chat-handoff.spec.ts`, so no model call). That is 20 walks: 19 completed, and one (ar-dark blank) hit F2.

**What held:**
- No horizontal overflow on any frame.
- No English UI text found by the probe on Arabic builder screens, apart from F3.
- Figures and currency keep their direction in Arabic (`5,000 EGP`).
- The Arabic layout stays LTR by design (`src/lib/i18n/index.tsx`).

| # | Pri | Issue | Where | Shot |
|---|---|---|---|---|
| U1 | P2 | With no income on file, the first question "What money comes in, and how often?" offers only "Other money in": no Salary row, and no way to say "nothing". A new user's main case has no direct path | q `income.any-record`, all starts | 4 |
| U2 | P2 | The floating Buddgy orb overlaps the left end of the primary "Continue" on the opener, and covers the "4 kinds" subtitle of Food in Blank | opener, Blank; EN and AR, light and dark | 3 |
| U3 | P2 | The F2 skeleton, seen as UX: after "Open Budget Builder" from the chat, the page can sit on the skeleton with a success toast ("Opened the budget setup") over the logo | chat hand-off | 2 |
| U4 | P3 | "Nothing to measure yet. Start with what you earn." repeats under every question (home, bills, car) after income was skipped. It reads like an instruction for a question that is no longer on screen | every question after income | 4 |
| U5 | P3 | Opener copy says "Tell me about your month" twice: the heading, then the start of the placeholder ("Tell me about your month: rent, bills…"), right under "Before I ask, tell me what you already know." | opener EN; the same in AR | 5 |
| U6 | P3 | "8 quick ones about what you spend day to day" announces 8 questions in a row. "Quick" undersells it, and the count can put people off | Everyday topic | 4 |
| U7 | P3 | The chat card's helper line "The chat closes and opens this. Asked once per chat for each place." is hard to parse | Buddgy budget card | 4 |
| U8 | P3 | The header's Budget and Profile buttons measure 36x36, under the 44px touch-target rule (app-wide header, not new in the builder). The Flow In/Out/All chips are 99x36 | header, Flow | n/a |
| U9 | P3 | "Continue" on the housing cost question is enabled before a due day is picked, then shows an error. Disabling it, or marking the day as required up front, would avoid the dead tap | housing cost | 3 |

![p2](shots/3-ux-p2.png)
![flow](shots/4-ux-flow.png)
![starts](shots/5-starts.png)

## Labels

- **Automated verification:**
  - As written: B1, H1, Q2, Q4 passed.
  - With the locator fixes (probe copies): B3, H2, Q1 (x3) and Q3 also passed.
- **Manual verification required:** the visual and UX list U1-U9, and F3 (copy).
- **Not verified (spec fixes needed first):** approval and Undo (A1), ActivateSheet (A2), rank (A3), step and line sheets (A4), the library line with reload (B2), a line of your own (B4), Blank to review to custom plan (B5), the leave confirm (Q5), the Arabic flow spec (Q6; the Arabic flow itself was walked by hand).
- **Blocked:** none. The staff rows were not needed.

## Files

- `probes/walk.spec.ts.txt`: the hand-walk script (screenshots plus measurements; it ran as `specs/planner/zz-walk.spec.ts`, not committed as a spec).
- `probes/probe-*.diff.txt`: the locator fixes used for the probe re-run.
- `shots/`: composites of the frames cited above. The ~100 single walk frames were not committed (6 MB).
