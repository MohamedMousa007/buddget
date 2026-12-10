# Council P-17: plan cards show build income, not current income

Date: 2026-12-10. Double council (4 voices, then 3 attackers). No code changed.

## Facts checked on origin/dev
- `src/lib/planner/toBudgetPlan.ts:167` saves `incomeOverride = plan.alloc.income / unit` for planner plans.
- `src/lib/budget/blocks.ts:95` `planIncome()` prefers `incomeOverride`, except spend-basis plans, which already switch to projected income once it exists.
- `src/lib/planner/reopen.ts` re-runs the plan from the live profile (`readPlanner` reads income sources) and returns a diff with `income: {before, after}`; it never applies, and returns `not_derivable` when the plan was hand-edited.
- The Budget page's comparison figure exists already: `src/hooks/usePlanView.ts:99` passes `projectedIncomeForMonth(s.incomeSources, base, rates, month, startDay)` (declared sources, base currency, 0 when income is blocked).
- `freeToAssign = income - lines`, so showing a different income without re-planning breaks the sum.

## First council
| Voice | Position | Key point |
|---|---|---|
| Architect | (a) | Build income is the plan's truth; reopen/diff already exists and is the only correct "update" path. |
| Skeptic | (a)+ | Note alone is weak; the card label itself must say the number is the plan's. Route Update to reopen, no new recompute path. |
| Pragmatist | (a), smallest form | No money logic touched; reuse an inline-note primitive; never auto-apply. |
| Critic | (a) | (b) turns a raise into fake "unassigned" money and a drop into negative free-to-assign; suppress when current income is 0/missing. |

First verdict: (a), with "Plan income" label, a 2% trigger, Update -> reopen, not dismissible.

## Second council (attack)
- Trust: "Your income is now" asserts a forecast as fact; "Update" undersells a full re-run. Wanted dismiss-per-value and a 500 EGP floor.
- Correctness: irregular / freelance income would trip a % trigger monthly; hand-edited plans would carry a permanent note that only leads to a destructive rebuild; compare in plan currency.
- Simplicity: over-built for pre-launch; the label alone fixes most of it; drop the magic threshold and "once per plan" state; let the planner handle not-derivable.
All three: AMEND, keep (a). None supported (b) or (c).

## Final verdict: (a), trimmed
1. Card income label: "Plan income" / "دخل الخطة" (was bare "Income").
2. One neutral (info, not warning) line under it, only when ALL hold:
   - plan has `planner` meta and is not spend-basis;
   - the comparison figure is the declared income-sources projection already passed to `planIncome()` (not transaction-derived actuals), in the plan's currency, > 0;
   - it differs from `incomeOverride` after rounding to whole currency units.
   Caveat for the build: weekly or biweekly sources give 4 vs 5 paydays a month, so the per-month projection can move without the user editing anything. Compare against the monthly-normalised figure the planner itself uses, not the month's payday count; if that is not available, fall back to a 5% floor for non-monthly sources.
   No percentage threshold: declared sources only move when the user edits them, so drift noise is not expected. Add a floor only if testers report noise.
3. Text: EN "Built on 20,000 · Current income 24,000 · Review plan"; AR "مبنية على ٢٠٬٠٠٠ · الدخل الحالي ٢٤٬٠٠٠ · راجع الخطة" (numerals per app locale setting). Same wording for drops.
4. "Review plan" opens the existing planner reopen/diff; nothing auto-applies. If the plan is hand-edited (`not_derivable`), the action reads "Rebuild plan" / "أعد بناء الخطة" and the planner warns that hand edits will be replaced.
5. Not dismissible in v1; it clears itself once the plan is re-run or saved with the new income. Revisit (dismiss per income value) only if testers call it nagging.
6. Blocks, totals and free-to-assign keep using build income. No data or schema change.
7. UI-only: EN + AR (RTL number order) mockup of the card with and without the note, owner approval before build. No new automated test.

## Strongest dissent
Correctness attacker: irregular earners will see the note constantly and edited plans get a permanent nag that only leads to a rebuild; wanted a 5% persisted threshold plus dismissal. Answered by keying on declared income sources (stable) and labelling the edited-plan action "Rebuild plan"; dismissal deferred, not rejected.
