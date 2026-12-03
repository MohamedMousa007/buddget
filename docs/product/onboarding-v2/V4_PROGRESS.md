# v4 progress (lead's resume note)

Done: v4 folder copied from v3 (`docs/mockups/onboarding-journey-v4/`), rules in `V4_RULES.md` (owner round-4 feedback distilled).

Next, in order:
1. Council round 4 (`council/round4-*`): tour bar yes/no + design (owner: build it as a variation to test); Buddgy outside sheets (bubble above the sheet top, tour sheets shorter); voice practice step placement. Skeptic Opus, Pragmatist + Critic Sonnet, brief only.
2. Kit v4 (lead, in `docs/mockups/onboarding-journey-v4/src/`):
   - Spotlight = one JS-measured overlay `.ob-hole` over the whole device (z above header/nav/sheets/status bar, below bubble): rect of the `.ob-spot` target, crisp 2px teal ring + 3px gap, 30%/52% dim, no halo/glow; staged fade-in after ~1 s. Remove the box-shadow/::after dim and the header/nav ::after dims (fixes the seam line).
   - `x-say` = Buddgy avatar (40) beside a message bubble (tail toward Buddgy), positions low/high/sheet (one-line bubble above a sheet)/mid; unified action row: primary pill + optional ghost, same size.
   - Tour bar variation: slim bar under the status bar (chapter, step x/y, progress, "Skip step", "Exit"), toggled by a viewer control (Bar on/off); when on, bubbles hide their ✕.
   - Reduced motion: `animation: none !important; transition: none !important` for everything in the phone.
   - `ob-example` badge for example data; `ob-new` pop standard on See screens; free-nav pill "Back to the guide" + locked nav style.
   - Branded centred pop-up template (`.ob-brand-pop`): Buddgy on top, animated hero slot, title/why, two actions, no ✕.
3. `SCREENS_SPEC_V4.md` applying V4_RULES to every step (sequence as v3 minus: a-mismatch, go-messages, msg-on, msg-later, acc-more, buddgy-meet/answer; plus: voice practice (why, mic permission, listening, practice result), acc-free (add more inside Accounts), subs-catalog, goal-sheet + goal-more follow-up, debt visual cards, go-budget (Budget button) + branded budget pop-up; Arrive = example data, Do = real empty state).
4. 8 Sonnet builders (one file each), then QA screenshots (light/dark, AR, 320), fix, commit, push, publish v4 artifact, README log, memory.

## Status
- ALL DONE: v4 built (86 screens), QA spot-checked, committed, published as "Buddget First Journey v4".
