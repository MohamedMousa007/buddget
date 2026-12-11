# QA device 12-09 P3 UI: council verdicts (owner rule 2026-12-09)

Council 1 voices: UX, finance, i18n, scope. Council 2 tried to reject each verdict.

## #7 Next Salary Dec 24 vs Due Dec 25
- Finding: not an intended-rule gap. Hero next date used the weekend rule (Fri+Sat weekend, Dec 25 is a Friday, paid Thu Dec 24); the source row built its occurrences without it (`PaydaysPage` home memo called `buildOccurrences` with no `weekendFirst`), so it showed the raw day. Two code paths.
- Council 1: share one source (`monthPaydays`), both show Dec 24. Finance: expected-this-month counts also follow the shifted dates now. Scope: no new explanation line, because the figures now agree and the Add income preview already lists the shifted dates.
- Council 2 (reject): "users still do not know why 24 not 25." Overruled: the app's date is the real expected date; an explainer would be new UI for a state that no longer shows two figures. Revisit only if testers ask.
- Verdict: fix by sharing one source; failing Vitest first (`paydayHomeOpen.test.ts`).

## #9 Arabic not mirrored
- Finding: deliberate owner decision (commit af1f2dee, 2026-03-30): html stays `dir=ltr`, Arabic is language plus aligned labels, no layout mirror. Flipping it touches every screen and every physical-position assumption (hero bands, FAB, nav, sheets, native safe-area code).
- Council 1: do not mirror. i18n: the "4 من 5" defect is a real bidi bug independent of mirroring; fix by isolating the count (`<bdi>`). Scope: mirroring is a separate owner project.
- Council 2 (reject): "half-mirrored looks broken." Verdict held: the mixed state is the documented rule; escalate as an owner question, not a P3 fix.
- Verdict: fix only the number bidi on Settings Finish setup and the setup sheet count; skip mirroring, flagged for the owner.

## #10 Add card, preview takes half the screen with keyboard up
- Council 1: fold the pinned preview away while a text field has focus (grid-rows 1fr to 0fr, 200ms), back on blur. UX: live feedback is lost while typing, but the form is the task. Additive, default unchanged.
- Council 2: "hide only when keyboard is up." Overruled: focus on a text field is the reliable signal across web and native; focus without keyboard (hardware) gains room too.
- Verdict: collapse on text-field focus.

## #11 Back closes with typed data
- Council 1: reuse `useDiscardPrompt` (same pattern as Add to goal, move money). Add account and Add card get it. New goal already has it (`NewGoalFlow`), so nothing to change there.
- Council 2: "prompt on a prefilled, untouched form is annoying." Verdict: dirty means typed fields only (balance, last 4, name, credit fields), prefill excluded; edits of an existing card do not prompt.
- Verdict: as above.

## #13 Setup sheet
- Title repeated: the sheet header and the card both showed it. Card title hidden inside the sheet (`hideTitle`, additive).
- Step badge "2 for step 5": not a bug. The badge numbers the row (SMS is step 2, the only open one). Skipped.
- "Bi-wee...": the four frequency segments overflowed; the control's existing `density="compact"` is used.
- "Credit" twice: `nameWithKind` appends the kind only when the name does not already contain it (card row, card sheet title, default name).

## #6 Snoozed pill over the header
- Fixed region sits over the page header by design for prompts; the confirmation hint, shown with no prompt left, now drops below the header (mobile) so it never covers the page title. Prompt banners covering the header stay as designed.
