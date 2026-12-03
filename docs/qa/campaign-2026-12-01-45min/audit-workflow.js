export const meta = {
  name: 'qa-code-audit',
  description: 'Read-only code audit lanes; a second model tries to refute every P0-P2 finding',
  phases: [
    { title: 'Audit', detail: 'one finder per lane reads the code and reports defects' },
    { title: 'Verify', detail: 'an independent verifier tries to refute each finding', model: 'opus' },
  ],
}

const lanes = args.lanes
const group = args.group

const RULES = `You are auditing buddget, a personal-finance app (Next.js App Router, React, a local store synced to Supabase, Capacitor native shells). The repo root is the current directory, at the commit deployed to staging.

HARD RULES
- Read-only. Use only Read, Grep and Glob (and git log or git blame through Bash if you must). Never run npm, npx, node, tsc, vitest, playwright, next, curl, or any database or MCP tool. Never edit or create a file. The laptop is short on memory and many agents are working in parallel.
- Report only defects that a real user (or an attacker) can hit in the code as it is now. Each one needs the file and line, a concrete failure scenario (the inputs or state, then the wrong result), and a short quote of the code as evidence.
- Do not report style, refactors, missing tests, performance guesses or anything speculative. "No defects found in X" is a valid result: say what you covered.
- First skim docs/qa/campaign-2026-11-30-onboarding-budget/REPORT.md (yesterday's campaign: 88 findings, 19 fixed and merged). Do not re-report an open known finding. DO report a fix from that campaign that is wrong, incomplete or broke something else, and set regression_of to its id. Those fixes were made overnight and are a likely place for fresh bugs.
- Tests under src/**/*.test.ts(x) show intended behaviour: use them to tell a bug from a design decision.

SEVERITY
P0: blocks onboarding or the budget builder for a class of users, loses or corrupts user data, or lets one user read or change another user's data.
P1: wrong money numbers, onboarded data that does not land on a page or on the server, a broken step for a realistic persona, a security weakness with a real exploit path.
P2: degraded experience or a wrong result in an edge case.
P3: polish.

Return at most 10 findings, most severe first. One traced, real defect is worth more than ten guesses.`

const FINDINGS = {
  type: 'object',
  properties: {
    covered: { type: 'string', description: 'What you read and checked, in 3-6 lines, including areas you found clean' },
    not_covered: { type: 'string', description: 'What in the lane scope you did not get to' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          severity: { type: 'string', enum: ['P0', 'P1', 'P2', 'P3'] },
          file: { type: 'string' },
          line: { type: 'integer' },
          summary: { type: 'string' },
          failure_scenario: { type: 'string' },
          evidence: { type: 'string' },
          user_impact: { type: 'string' },
          suggested_fix: { type: 'string' },
          regression_of: { type: 'string' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['title', 'severity', 'file', 'line', 'summary', 'failure_scenario', 'evidence', 'confidence'],
      },
    },
  },
  required: ['covered', 'findings'],
}

const VERDICT = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['CONFIRMED', 'PLAUSIBLE', 'REFUTED'] },
    severity: { type: 'string', enum: ['P0', 'P1', 'P2', 'P3'] },
    reasoning: { type: 'string' },
    corrected_summary: { type: 'string' },
    failing_test: { type: 'string', description: 'For CONFIRMED: the smallest test that would fail today (file to put it in and the assertion)' },
    needs: { type: 'string', enum: ['none', 'browser', 'device', 'database'], description: 'What is still needed to prove it beyond reading code' },
  },
  required: ['verdict', 'severity', 'reasoning'],
}

const finderPrompt = lane => `${RULES}

YOUR LANE: ${lane.title}

SCOPE (start here, then follow the code where it leads):
${lane.scope}

QUESTIONS TO ANSWER:
${lane.focus}`

const verifyPrompt = (f, lane) => `You are an independent verifier on a QA audit of buddget (a Next.js and Supabase personal-finance app; the repo root is the current directory). Another auditor reported the defect below. Your job is to try to REFUTE it by reading the code yourself.

HARD RULES: read-only. Use only Read, Grep and Glob. Never run npm, npx, node, tsc, tests, builds, curl or any database or MCP tool. Never edit a file.

REPORTED DEFECT (lane: ${lane.title})
Title: ${f.title}
Severity claimed: ${f.severity}
Location: ${f.file}:${f.line}
Summary: ${f.summary}
Failure scenario: ${f.failure_scenario}
Evidence quoted: ${f.evidence}
${f.regression_of ? 'Claimed regression of: ' + f.regression_of : ''}

HOW TO CHECK
1. Open the location and confirm the quoted code exists as described.
2. Trace the real path end to end: who calls this, with what values, which guards run before and after (validation, feature flags, RLS, server checks, UI that prevents the input), and whether the state in the scenario is reachable by a real user.
3. Look for a test that pins this behaviour as intended, or a comment or doc that records it as a decision.
4. Decide:
   - CONFIRMED: you traced the scenario end to end and the wrong result follows.
   - PLAUSIBLE: likely real, but one link needs a browser, a device or the database to prove. Say which link.
   - REFUTED: the code does not behave as claimed, the state is unreachable, or it is intended. Say why in one or two sentences.
   If you cannot build a concrete reachable scenario, the answer is REFUTED.
5. Give the severity you would assign (P0 blocks onboarding or the budget builder, loses data or crosses users; P1 wrong money, data not landing, exploitable weakness; P2 edge case or degraded; P3 polish). For CONFIRMED, describe the smallest failing test.`

const SEV = { P0: 0, P1: 1, P2: 2, P3: 3 }
const MAX_VERIFY = args.maxVerify || 8

const verifyOne = async (f, lane, i) => {
  const prompt = verifyPrompt(f, lane)
  const base = { label: `verify:${lane.key}:${i + 1}`, phase: 'Verify', schema: VERDICT, effort: args.effort || 'high' }
  let v = null
  try { v = await agent(prompt, { ...base, model: 'opus' }) } catch (e) { v = null }
  if (!v) { try { v = await agent(prompt, base) } catch (e) { v = null } }
  return { ...f, lane: lane.key, verification: v || { verdict: 'UNVERIFIED', severity: f.severity, reasoning: 'verifier did not return' } }
}

const results = await pipeline(
  lanes,
  lane => agent(finderPrompt(lane), { label: `audit:${lane.key}`, phase: 'Audit', schema: FINDINGS, effort: args.effort || 'high' }),
  async (res, lane) => {
    if (!res) {
      log(`${lane.key}: finder returned nothing`)
      return { lane: lane.key, error: 'finder failed', findings: [], unverified: [] }
    }
    const ranked = [...(res.findings || [])].sort((a, b) => SEV[a.severity] - SEV[b.severity])
    const toVerify = ranked.filter(f => f.severity !== 'P3').slice(0, MAX_VERIFY)
    const rest = ranked.filter(f => !toVerify.includes(f)).map(f => ({ ...f, lane: lane.key }))
    if (rest.length) log(`${lane.key}: ${rest.length} finding(s) left unverified (P3, or beyond the cap of ${MAX_VERIFY})`)
    const verified = (await parallel(toVerify.map((f, i) => () => verifyOne(f, lane, i)))).filter(Boolean)
    const kept = verified.filter(f => f.verification.verdict !== 'REFUTED').length
    log(`${lane.key}: ${ranked.length} found, ${toVerify.length} checked, ${kept} survived`)
    return { lane: lane.key, covered: res.covered, not_covered: res.not_covered || '', findings: verified, unverified: rest }
  }
)

return { group, lanes: results.filter(Boolean) }