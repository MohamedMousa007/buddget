# Council: product calls the owner delegated (2026-11-30)

Owner decided directly: **ENG-21** no-income users must be able to build and activate a budget; **IOS-01/02/05** disable the custom NumberPad behind a flag and use the phone keyboard on iOS and Android. The rest went to the council (Architect = lead, Skeptic, Pragmatist, Critic; outside voices saw only the question).

| Item | Architect | Skeptic | Pragmatist | Critic | **Verdict** |
|---|---|---|---|---|---|
| ENG-01 AI moves fixed obligations | lock | lock, enforced in code | lock (allowlist) | lock, no band, enforced in repair/validation | **Lock every user-stated fixed obligation** (rent, mortgage, bills, school, childcare, insurance, tax reserve, debt minimums, arrears). AI may adjust only flexible lines. Enforce in `applyRefinement`/repair, not the prompt. Invariant test: every stated amount comes out exactly as typed through engine, AI and repair. Check repair still balances when nothing flexible is left. |
| ENG-09 / ENG-11 double counts | ENG-03 pattern | ENG-03 pattern (health: replace only the matching part) | ENG-03 pattern, not max() | ENG-03 pattern; label "your stated amount" | **Stated amount replaces the benchmark** (as ENG-03). Utilities: one source (tracked bill wins over typed). Health: the stated line replaces the everyday Health benchmark, and its rationale says it is the user's stated amount so they can add to it. |
| STU-10 retirement never asked | ask | leave out, later nudge (freelancers matter most) | salaried-only late slot, or leave out | salaried-only, or say it is not included | **Split, no code change to the question order now.** Minimum agreed by all: the plan must not silently omit it. Deferred to the owner: ask (and for whom) vs. a later nudge. |
| ENG-23 food lines vanish in deficit | floor | floor (reuse benchmark minimums) | keep for launch; floor later if cheap | floor; must not be masked by AI/repair | **Add an essentials floor** (2 of 3 + lead) from the existing benchmark minimums, so the plan shows the true deficit; AI and repair must not trim below it. |
| Benchmarks per country | medium/high only | medium/high only; define each category's scope first | medium/high only + two-level housing warning; separate PR | medium/high only, versioned; web vs old native will differ | **Apply only medium/high-confidence changes, in a separate PR**: Egypt utilities ≈700/1,000/1,900; Saudi per-dependant ≈700. UAE utilities and health are **deferred** until each category's scope is defined. Two-level housing warning (soft ≈30-35 %, hard ≈40-50 %). |
| STU-13 "paid off" for leased/financed car | hide | hide | hide | hide, keep "separate payment" | **Hide "paid off" when the car is leased or financed**; keep the "separate payment" option. |

**Strongest dissent:** the Pragmatist would leave ENG-23 for after launch. Overruled: the users who hit it are the ones in the worst trouble, and an understated deficit is a wrong number on screen.

**Premise check (Skeptic):** ENG-01, ENG-09/11, ENG-23 and STU-13 share one root cause: there is no single "user-stated, immutable" marker every engine stage respects. Prefer one shared rule over one-off fixes where it stays small.

**For the owner (Critic):** old native builds embed the old engine, so web and old apps will produce different plans for the same answers until the apps update; plans saved before the fix may already hold AI-cut rent. Consider a one-time review flag on existing plans whose fixed line differs from the stated input.
