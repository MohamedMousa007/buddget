// The invariants every plan keeps (check.mjs part 1), shared by the persona, property and determinism suites.
import assert from 'node:assert/strict'
import { MUST } from '../../engine/allocate'
import type { Loose, Plan } from '../../types'

export const ok = (cond: unknown, msg?: string) => assert.ok(cond, msg)
export const E = (amt: number) => ({ amt, cur: 'EGP' })
export const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
export const shuffle = <T>(xs: T[] | undefined): T[] => [...(xs ?? [])].reverse()
export const base = (): Loose => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'savings.rate'],
  spend: [], debts: [], goals: [], irregular: [],
})

/** Invariants that must hold for any plan. Used on the personas and on the random profiles. */
export function invariants(plan: Plan, tag: string) {
  const { alloc, n, cashflow: cf } = plan
  const funded = alloc.lines.reduce((s, l) => s + l.funded, 0)
  // 1. Every pound of planned income is accounted for exactly once: funded, held for the user to rank, or free.
  ok(funded + alloc.undistributed + alloc.free === alloc.income, `${tag}: funded + held + free must equal income`)
  ok(alloc.parts.reduce((s: number, p: Loose) => s + p.funded, 0) === funded, `${tag}: parts and lines disagree`)
  // 2. Nothing is funded above what it asks, nothing is negative.
  for (const l of alloc.lines) ok(Number.isInteger(l.funded) && l.funded >= 0 && l.funded <= l.want, `${tag}: ${l.label} funded outside 0..want`)
  ok(alloc.free >= 0 && alloc.undistributed >= 0, `${tag}: free or held is negative`)
  // 3. A shortfall never coexists with money handed to the steps after the ones that must be paid.
  if (alloc.mode === 'shortfall') {
    ok(alloc.free === 0, `${tag}: free money during a shortfall`)
    ok(alloc.parts.filter((p: Loose) => !MUST.has(p.tier)).every((p: Loose) => p.funded === 0), `${tag}: lower steps funded during a shortfall`)
  }
  ok((alloc.shortfall > 0) === (alloc.mode === 'shortfall'), `${tag}: mode and shortfall disagree`)
  ok(alloc.undistributed === 0 || alloc.rankNeeded, `${tag}: money held without a ranking question`)
  // D40: no debt points at a card that does not exist; a card's year never counts money twice.
  ok(n.debts.every((d: Loose) => !d.cardId || (n.cards ?? []).some((c: Loose) => c.id === d.cardId)), `${tag}: a debt points at a missing card`)
  ok((plan.cards ?? []).every((c: Loose) => c.year.cashOut === c.year.spending + c.year.interest - c.year.balanceChange), `${tag}: a card counts money twice`)
  ok(plan.status !== 'ok' || (alloc.mode === 'ok' && (cf.timingGap === 0 || (cf.note && cf.note.amount === cf.timingGap)) && !plan.questions.some((q) => q.critical)), `${tag}: status ok while something is wrong`)
  ok(plan.status !== 'shortfall' || alloc.mode === 'shortfall', `${tag}: status shortfall without a shortfall`)
  // The plain verdict never says covered while something is held out or a critical question is open.
  ok(plan.verdict.covered !== true || (plan.verdict.heldOut.length === 0 && plan.verdict.missing.length === 0), `${tag}: covered while information is missing`)
  // 4. A need is never cut unless the plan is in shortfall; lifestyle is never cut by the engine (A3).
  if (alloc.mode === 'ok') for (const l of alloc.lines) if (l.kind === 'spend' && (l.need === 'fixed' || l.need === 'flexneed')) ok(l.funded === l.want, `${tag}: need ${l.label} was cut`)
  const after = alloc.parts.filter((p: Loose) => ['catchup', 'starter', 'costly', 'reserve', 'goals', 'longterm'].includes(p.tier)).reduce((s: number, p: Loose) => s + p.funded, 0)
  if (after > 0 || alloc.free > 0) for (const l of alloc.lines) if (l.kind === 'spend' && l.tier === 'living') ok(l.funded === l.want - l.trim, `${tag}: lifestyle ${l.label} cut beyond the accepted trim while money went further down`)
  // 5. Money is counted once: the reserve is savings minus what is already set aside for something else.
  ok(n.reserve.now + n.earmarked <= n.savings || n.reserve.now === 0, `${tag}: reserve double-counts earmarked savings`)
  // 6. The dated ledger never moves more to savings and goals than was planned, and never from cash that is needed.
  ok(cf.transfersMade <= cf.transfersPlanned, `${tag}: transfers exceed plan`)
  for (const p of cf.periods) ok(p.transfer >= 0, `${tag}: negative transfer`)
  ok(!/NaN|Infinity/.test(JSON.stringify(plan, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))), `${tag}: a value that is not a number reached the plan`)
  // 14. One line per category key unless labelled.
  const keys = n.lines.map((l: Loose) => l.key)
  ok(new Set(keys).size === keys.length, `${tag}: two lines for the same category were both counted`)
}
