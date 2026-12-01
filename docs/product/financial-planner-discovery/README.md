# Financial planner discovery

Research and design package for rebuilding onboarding and the Budget Builder as a financial-planning system. Owner brief: 2026-12-01. **This phase changes nothing under `src/` and applies no migration** (`DECISIONS.md`, S5). Implementation starts only after the owner approves the direction.

Branch `claude/buddget-financial-planning-arch-d0a0d2`.

## Start here

1. `DECISIONS.md`: what the owner settled (S1-S9), what the lead proposes (D1-D15), what is open for the owner.
2. The simulation: https://claude.ai/artifact/C1E9VqeyDCZQXm84Dz5Qqv (private until shared), and `16-simulation.md` for what to try.
3. `17-adversarial-review-engine.md` and `18-review-and-rulings.md`: what the independent reviews found and what was done about it.

## The package

| # | Document | Brief deliverable |
|---|---|---|
| 01 | `01-vision-and-principles.md` | 1 Product vision and principles |
| 02 | `02-research-dossier.md` + `research/01` to `04` | 2 Research dossier and evidence registers |
| 03 | `03-planning-methodology.md` | 3 Financial-planning methodology |
| 04 | `04-intake-checklist.md` | 4 Financial intake checklist |
| 05 | `05-onboarding-vs-builder.md` | 5 Onboarding versus Budget Builder |
| 06 | `06-data-and-memory-architecture.md` | 6 Data and memory architecture |
| 07 | `07-questionnaire-spec.md` | 7 Dynamic questionnaire |
| 08 | `08-planning-engine.md` | 8 Deterministic planning engine |
| 09 | `09-currency-and-market-data.md` | 9 Currency and market data |
| 10 | `10-ai-architecture.md` | 10 Buddgy AI architecture |
| 11 | `11-education-and-motivation.md` | 11 Educational and motivational strategy |
| 12 | `12-journey-and-mockups.md` + the simulation page | 12 UX journey and mockups |
| 13 | `13-technical-blueprint.md` | 13 Technical implementation blueprint |
| 14 | `14-traceability-matrix.md` | 14 Finding-to-solution traceability |
| 15 | `15-roadmap.md` | 15 Implementation roadmap |
| 16 | `16-simulation.md` + `simulation/` | 16 Proof of concept and simulation |
| 17 | `17-adversarial-review-engine.md` | Independent challenge of the engine |
| 18 | `18-review-and-rulings.md` | Council verdict, what changed after review, the lead's rulings on every open point |
| | `audit/00` to `02` | Findings from the brief; code audits of onboarding and of the builder, engine and AI |

## Who did what

| Work | Model | Output |
|---|---|---|
| Lead: strategy, architecture, engine prototype, simulation, synthesis documents 01, 03, 05-08, 10, 12, 13, 15, 16, 18 | Fable 5 | |
| Code audits, read only | Sonnet | `audit/01`, `audit/02` |
| Research: planning method; behaviour and education; Egypt market; law and platform policy | Sonnet | `research/01` to `04` |
| Drafts to the lead's decisions: 04, 09, 11, 14 | Sonnet, reviewed by the lead | |
| Independent engine review | Opus | `17` |
| Council (Skeptic and Critic on Opus, Pragmatist on Sonnet, Architect is the lead) | Council skill | `18` |
| Citation spot-check | web fetch | `02`, section 2 |

## Checks

```bash
node docs/product/financial-planner-discovery/simulation/check.mjs -v
```

```bash
node docs/product/financial-planner-discovery/simulation/smoke.mjs
```

## Limits the reader should know

- The owner's own testing report and screenshots were not supplied. Findings are taken from the brief's wording and from the 2026-12-01 QA campaign; no screenshot is described anywhere.
- The code audits are from reading source. Nothing was run against the app.
- About half of the Egyptian price topics could be verified from pages opened on the day; the rest are marked unverified and carry no number. Legal research is partial and is not legal advice.
- The simulation's people are invented. The model's reading of their descriptions is a recorded output; everything after it is computed live.
