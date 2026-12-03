# Council round 1 — verdict (2026-12-02)

Voices: Architect (lead, Opus 5.5), Skeptic (Opus), Pragmatist (Sonnet), Critic (Sonnet). Brief: `round1-brief.md`.

## Raw positions (short)

| Q | Architect (draft) | Skeptic | Pragmatist | Critic |
|---|---|---|---|---|
| Q1 length | 8 sequential stops | 3 core + data-driven next-step queue; cut Insights, Goals, Savings from first run | 3 core + "Keep going" list; Insights out | 3 core + hub the user drives; Insights out (misinformation on 2 days of data) |
| Q2 guide | Docked card + soft spotlight with cutout | No spotlight; deep-link into the real sheet; premium = Buddgy noticing what you saved | Docked card + ring only, no cutout dim | Checklist hub + docked card skin; completion from saved records only |
| Q3 trial | End of Stage A | Disclosure, not reward; at first Pro moment; date from entitlement; owner may move the grant | After first real win; repeat in finale | After first saved record; real remaining days, server date |
| Q4 permissions | Push after income; SMS at Flow; biometrics after first balance | Push after income; SMS is core value in Egypt (own stop, verified); biometrics never in onboarding | Push after income; SMS out of first run; biometrics 2nd session | Push after income; SMS at Flow on Android only, verified token; biometrics out |
| Q5 seam | One screen, Buddgy continues on Flow | One confirm screen of smart defaults; continuity from voice + persisted progress | Buddgy visible in Stage A; one pill across both | Same face, card shell and pill; currency is hard to reverse, confirm mismatches |

## Verdict

- **Consensus (changed the lead's plan):** all three outside voices rejected 8 sequential stops. Two aligned against the lead on the trial timing. Both treated as real signals.
- **Strongest dissent:** the Skeptic's "drop the spotlight entirely; let Buddgy chat be Stage B". Partly accepted (decisions 2 and 3); rejected in full because the owner explicitly asked for a spotlight that teaches the real control, and a conversation alone does not teach where things live.
- **Premise check (Skeptic):** users want to see their money, not learn the app; disclosure is not a reward; v1 in-flight users need migrating. All three accepted.

## Decisions

1. **Shape: 3 guided core stops, then a money map the user drives.**
   - Stage A: Welcome → "Make it yours" (one screen of smart defaults).
   - Core, guided in order (pill "1 of 3"): **Where your money lives** (account, then its card) → **How money comes in** (income + payday, or "No regular income") → **How money moves** (Flow: first expense; Android also offers SMS auto-tracking).
   - **Money map** (Flow card + full-screen map, any order, recommended order shown): Bills & subscriptions → Debts → Savings & wealth → Goals → Meet Buddgy → Your budget plan. Each stop runs the same guide pattern on its real screen when the user opens it.
   - **Insights is not in first run.** It arrives as a Buddgy moment after about 7 days with at least 10 entries, never on empty data.
   - Every destination the owner listed is still designed; only the forcing order changed.
2. **Guide pattern: docked Buddgy card + one-moment focus ring.** The card (face, one or two sentences, primary action, "Later") is the guide. On arrival at a stop the real control gets a focus ring with a light dim (one measured rect, box-shadow technique, recomputed on scroll/resize; skipped when the target is missing, the keyboard is open or reduced motion is on). The primary action on the card also opens the real sheet directly, so the ring teaches location but is never required. Any tap clears it. No focus trap, no navigation hijack; a progress pill offers Resume.
3. **Buddgy can take the answer by conversation (Skeptic's surprise, accepted as an option).** On Income, Debts, Goals and Savings the card offers "Tell Buddgy instead": the chat opens with the question, and the existing proposal card creates the real record after approval. Bank accounts and opening balances stay on the form (chat cannot create them today).
4. **Completion comes only from saved records** (data-derived, like `SetupChecklist`), never from sheet-close events. The onboarding record stores position, explicit "none" answers and "later", not "stop done". "I don't have this" counts as complete and is passed downstream as `none`, never `unknown` (Budget Builder's no-income path receives it).
5. **Trial: an honest disclosure after the first win.** Shown once, as a quiet sheet right after the first saved record: "Pro is on, on us. No card. It ends on {server end date}, then you're back on Free automatically." Real remaining days from the entitlement, never a hardcoded 30. Never "earned", "unlocked", "reward", "free trial". Nothing starts store billing from this moment. Repeated as one line in the finale and in Settings → Plan.
   - **Owner decision raised:** the 30 days run from first launch today, so a user who drifts burns the trial before seeing value. Option: start the grant at the first saved record (fallback after 24 h). Server change; not assumed.
6. **Permissions, each only on a user tap after a one-line reason:**
   - Push: right after an income with a payday is saved ("Want a nudge on payday?"). Skipped when there is no payday.
   - SMS: Android only, inside core stop 3, success shown only once the ingest token is verified, then "Waiting for your first bank message". iOS: the Shortcut is an out-of-app task, offered as its own money-map item ("Auto-add from bank messages"), never mid-core. Web: not offered.
   - Biometrics: not in the journey. Offered on the second app open.
   - A decline is a clean no: no re-prompt in flow; Settings shows the way back.
7. **Stage A is one confirm screen with Buddgy present.** Language read from stored setting, then device; name from auth; country from locale sets currency (editable, with a mismatch confirm and a note that currency is hard to change later); theme System/Light/Dark with live preview; "+ Add another currency" as an optional chip. Ends by morphing the Buddgy face into the docked card on Flow. One progress pill across both stages; no "Stage A complete" screen.
8. **v1 migration:** a v1 record mid-journey maps to v2 (`step` → nearest v2 position; done stays done).
9. **QA prerequisites become phase-0 work**, not separate polish: blank `/start`, language read, country/currency, payday validation, double-tap, keyboard over CTAs, hardware back, 320 px, SMS token. The guide sits on exactly these surfaces.
10. **Budget handoff is offered to everyone**, including no-income users (spend-basis path); it shows what is known with its source and asks only what is missing.
