# Validation harness

A test harness around the frozen prototype. Nothing outside `validation/` is changed. Node 24, no dependencies, no git, no npm. All commands run from `simulation/`.

## What is here

| Path | What |
|---|---|
| `people/v1..v8/say.md` | What the person says (message, mode, language, gloss). The only file an extraction tester is shown. |
| `people/v1..v8/taps.md` | The onboarding taps. |
| `people/v1..v8/truth.md` | Title, "The truth", "If asked", the counsellor's conclusion. Given only to the answering tester. |
| `people/v1..v8/base.json` | The profile after onboarding, built from `taps.md` only. `base-notes.md` lists every tap that does not fit the profile shape. |
| `snapshot.js` | `SNAPSHOT_PACKAGE` (unchanged) and `SNAPSHOT_VALIDATION` (adds AED and SAR from `market-isolated.md`, dated 2026-11-12, so exchange rates read as stale). |
| `EXTRACTOR.md`, `ANSWERER.md` | Instructions for the two kinds of tester. |
| `harness.mjs` | The command line tool. |
| `static-audit.mjs` | Source audit (time, randomness, network, environment, language-model calls). |
| `runs/<id>/<run>/` | State of one run: `state.json` (the profile), `log.json`, `candidates.json`, `answers-<n>.json`, `plan.json`. `runs/v1/selftest` is a stand-in run that proves the harness works; it is not a result. |

## One person, one run, in order

Replace `v3` and `r1` with a person and a run name.

```
node validation/harness.mjs init v3 r1
```
Copies `base.json` into `runs/v3/r1/state.json`. Refuses to overwrite a run unless `--force`.

```
# Extraction tester: given EXTRACTOR.md, the text of people/v3/say.md, today's date 2026-12-01 and the planning
# currency. Writes runs/v3/r1/candidates.json (a JSON array of candidates).
node validation/harness.mjs apply v3 r1
```
Resolves the candidates against the state with the utterance taken from the fenced message in `say.md` (never the gloss), as one message (so two cards from one sentence are compared), then decides each card like a careful user: a card with a red check (`quote_not_in_text`, `amount_not_in_quote`, `currency_mismatch`) is rejected; a "which one?" card is left open unless it has exactly one option; everything else is accepted. Candidates that are not valid shapes are dropped and logged. Every card, its checks and its decision go in `log.json`. Can be run once per run.

```
node validation/harness.mjs questions v3 r1
```
Prints the open questions (`id`, `domain`, `ask`, `why`, `critical`, `options`), the plan status and level, and a `known` list of the records on file (so an answer can name them exactly). A question set aside as unknown or declined is marked `skipped`.

```
# Answering tester: given ANSWERER.md, people/v3/truth.md, today's date and the output of `questions`.
# Writes an answers file, [{ "q": "<question id>", "facts": [...] }].
node validation/harness.mjs answer v3 r1 /path/to/answers.json
```
Applies the answers in order through the intake's boundary (`answerChecked()`: each is `applied`, `no_effect` or `rejected` with a reason, and nothing can crash), accepts `"q": "prefs"` for preferences such as trims (formats in `ANSWERER.md`), copies the file to `runs/v3/r1/answers-<n>.json`, logs each result and prints the remaining open questions. An answer is rejected, with the reason, if it is not a valid shape, names a question that is not open at that point, or if applying it makes the engine leave a record out (a bad date, a negative amount, an unknown category). `response` may be `none`, `unknown` or `declined`; the last two keep the question open and marked. `heldIn`, `accountId` and `payoutTo` may be given as the name the person sees; the harness turns it into the id. Repeat `questions` and `answer` until the open list is empty or the testers stop.

```
node validation/harness.mjs plan v3 r1 [--snapshot=package|validation] [--scenario=current|chosen|all_trims]
```
Builds the plan, writes `replans/<id>/<run>/plan.json` (never over a run's own `plan.json`) and prints a summary: status and level, income basis, totals per step, every funded line (funded and asked), shortfall and first missed payment, cash gap and date, reserve now and targets, each debt's clear date and interest, each goal's date, known costs, warnings, stale data, open questions (`*` marks critical) and the input hash. Default snapshot: `validation`. v4 (planning currency AED) needs the validation snapshot; with `--snapshot=package` every AED amount is dropped with a warning.

```
node validation/harness.mjs determinism v3 r1 [--snapshot=...]
```
Builds the plan 200 times and compares the whole plan (every field, not only the allocation) and the hash; then 50 times with every record array of the profile shuffled by a seeded generator; prints the counts. An extra line shows that shuffling the `answered` id list changes the hash (it is a list of ids, not records). Exit status is 1 if any of the 250 runs differ.

```
node validation/static-audit.mjs
```
Per file under `engine/` and `intake/`: lines of code (comments and blanks excluded), hazard counts, whether the code calls a language model; then totals.

## Notes

- Everything is dated 2026-12-01 (`asOf` of the snapshot).
- Money in the summary is in major units of the planning currency.
- Run folders named `scratch` hold throwaway plan builds from the base profiles and can be deleted.
