import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp, SNAPSHOT } from './support/modules'
import { buildPlan, statusOf, pricesUpdated } from '../engine/plan'
import { SCENARIOS, MUST } from '../engine/allocate'
import { stable, hash, toMinor, convert } from '../money'
import { POLICY, POLICY_BASIS } from '../policy'
import { LEVELS } from '../engine/readiness'
import { REFERENCE } from '../reference'
import { PERSONAS, stages } from '../__fixtures__/personas'
import { guardReading, cutSnapshot } from '../market/guard'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }


const shuffle = (xs: Loose) => [...(xs ?? [])].reverse()
const E = (amt: Loose): Loose => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const line = (plan: Loose, id: Loose) => plan.alloc.lines.find((l: Loose) => l.id === id)
const part = (plan: Loose, id: Loose) => plan.alloc.parts.find((p: Loose) => p.id === id)
const S2: Loose = (id: Loose) => structuredClone(stages(PERSONAS.find((p) => p.id === id)!).s2)
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const base = (): Loose => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'savings.rate'],
  spend: [], debts: [], goals: [], irregular: [],
})
const quick: Loose = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })

// Invariants that must hold for any plan. Used on the personas and on the random profiles.
function invariants(plan: Loose, tag: Loose) {
  const { alloc, n, cashflow: cf } = plan
  const funded = alloc.lines.reduce((s: Loose, l: Loose) => s + l.funded, 0)
  // 1. Every pound of planned income is accounted for exactly once: funded, held for the user to rank, or free.
  ok(funded + alloc.undistributed + alloc.free === alloc.income, `${tag}: funded + held + free must equal income`)
  ok(alloc.parts.reduce((s: Loose, p: Loose) => s + p.funded, 0) === funded, `${tag}: parts and lines disagree`)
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
  ok(plan.status !== 'ok' || (alloc.mode === 'ok' && (cf.timingGap === 0 || (cf.note && cf.note.amount === cf.timingGap)) && !plan.questions.some((q: Loose) => q.critical)), `${tag}: status ok while something is wrong (a short week is ok only with the savings note, n4 item 8)`)
  ok(plan.status !== 'shortfall' || alloc.mode === 'shortfall', `${tag}: status shortfall without a shortfall`)
  // The plain verdict never says covered while something is held out or a critical question is open.
  ok(plan.verdict.covered !== true || (plan.verdict.heldOut.length === 0 && plan.verdict.missing.length === 0), `${tag}: covered while information is missing`)
  // 4. A need is never cut unless the plan is in shortfall; lifestyle is never cut by the engine (A3).
  if (alloc.mode === 'ok') for (const l of alloc.lines) if (l.kind === 'spend' && (l.need === 'fixed' || l.need === 'flexneed')) ok(l.funded === l.want, `${tag}: need ${l.label} was cut`)
  const after = alloc.parts.filter((p: Loose) => ['catchup', 'starter', 'costly', 'reserve', 'goals', 'longterm'].includes(p.tier)).reduce((s: Loose, p: Loose) => s + p.funded, 0)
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

test('INV9', 'more of the same income never lowers a funded line by more than rounding (scoped: deadline-ordered goals are not monotone)', () => {
  for (const id of ['karim', 'hassan', 'youssef', 'layla', 'salma', 'tamer']) {
    const a = quick(S2(id))
    for (const step of [1, 500, 5000]) {
      const r: Loose = S2(id); r.incomes[0].value.amt += step
      const b = quick(r)
      ok(a.meta.inputHash !== b.meta.inputHash, `${id}: input hash did not change with the input`)
      for (const l of a.alloc.lines) ok((line(b, l.id)?.funded ?? 0) >= l.funded - 1, `${id} +${step}: more income reduced ${l.label}`)
    }
  }
})

test('INV10', 'a gold debt keeps its grams; its value follows the local 21 karat price exactly (A9)', () => {
  const profile = S2('youssef')
  const gold = (p: Loose) => p.debts.perDebt.find((d: Loose) => d.conv?.via?.kind === 'gold')
  const a = gold(quick(profile))
  const doubled = { ...SNAPSHOT, gold: { ...SNAPSHOT.gold, local21k: { ...SNAPSHOT.gold.local21k, price: SNAPSHOT.gold.local21k.price * 2 } } }
  const b = gold(buildPlan(profile, doubled, { sensitivity: false, options: false }))
  ok(a.kind === 'family' && a.orig.mg === 50000 && a.orig.purity === 875 && b.orig.mg === 50000, 'gold debt lost its original unit')
  ok(b.balance === a.balance * 2 && a.balance === 50 * SNAPSHOT.gold.local21k.price * 100 && a.conv.via.karat === '21k', 'a 21 karat debt is valued at the local 21 karat price')
})

test('INV11', 'no exchange rate: the foreign income is left out; with one, money coming in is converted at the bank buy rate', () => {
  const profile = S2('salma')
  const noRate = buildPlan(profile, { ...SNAPSHOT, fx: {} }, { sensitivity: false, options: false })
  ok(noRate.warnings.some((w) => w.code === 'no_conversion') && noRate.alloc.income === 600000, 'without a dollar rate only the pound income may be planned')
  const sp = quick(profile); const usd = sp.n.incomes.find((i: Loose) => i.id === 'inc.freelance')
  ok(sp.alloc.income === 600000 + usd.typical && sp.n.lean.income === 600000 + Math.round(700 * SNAPSHOT.fx.USD.buy * 100), 'dollar income: usual month planned; the slow month at the buy rate is the lean figure (D39)')
  ok(buildPlan(profile, SNAPSHOT).sensitivity.some((s: Loose) => s.id === 'fx-10:USD'), 'a dollar earner gets an exchange-rate sensitivity')
})

test('INV12', 'payout on its way counted once; a weekly earner holds cash across pay dates', () => {
  const school = quick(S2('karim')).n.irregular.find((x: Loose) => x.cat === 'education.school')
  ok(school.inflow === 3600000 && school.pace === Math.ceil((4000000 - 3600000) / school.months), 'school fees net off the savings-circle payout')
  const h = quick(S2('hassan'))
  ok(h.cashflow.periods.some((p: Loose) => p.holdForNext > 0) && h.cashflow.periods.length >= 12, 'hassan: weekly periods holding cash for rent')
})

// ---------------------------------------------------------------- Part 2: regressions from document 17
test('R-01', 'a known cost due before pay leaves cash on its date (P4a)', () => {
  const p = base(); p.housing = { status: 'rent' }; p.incomes[0].value = E(40000); p.accounts[0].balance = E(8000)
  p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(6000), cadence: monthly(1), prov: conf }, { id: 'sp.util', cat: 'utilities.electricity', value: E(500), cadence: monthly(10), prov: conf }]
  p.irregular = [{ id: 'ir.school', cat: 'education.school', label: 'School fees', value: E(15000), due: '2026-12-20', prov: conf }]
  const plan = quick(p)
  ok(plan.cashflow.firstGapDate === '2026-12-20', `gap must be on the due date, got ${plan.cashflow.firstGapDate}`)
  ok(plan.cashflow.periods[0].due.some((e: Loose) => e.known && e.amount === 1500000), 'the bill must leave cash on its date')
  ok(plan.status === 'timing_gap' && plan.quality.level === 'indicative', 'a timing gap sets the status and caps the level')
})

test('R-02', 'a dropped value caps the level and asks (P4)', () => {
  const noRate = buildPlan(S2('salma'), { ...SNAPSHOT, fx: {} }, { sensitivity: false, options: false })
  ok(noRate.quality.level === 'indicative' && noRate.status === 'needs_info', 'missing USD rate caps the level and needs info')
  const n: Loose = S2('nour'); n.goals.push({ id: 'g.sar', label: 'Hajj', target: { amt: 200000, cur: 'AFN' }, deadline: '2027-06-01', priority: 1, prov: conf })
  const c = quick(n)
  ok(c.questions.some((q: Loose) => q.critical && q.id.includes('g.sar')) && c.quality.level === 'indicative', 'a goal priced in an unconvertible currency is asked about')
})

test('R-03', 'cadence errors are reported, not crashes or silent drops (P10); a one-off debt stays a debt (B3)', () => {
  for (const cadence of [{ type: 'weekly' }, { type: 'semimonthly' }, { type: 'annual' }, { type: 'quarterly' }, { type: 'irregular' }]) {
    const p = base(); p.spend = [{ id: 'sp.t', cat: 'food.groceries', value: E(1000), cadence, prov: conf }]
    const plan = quick(p)
    ok(plan.warnings.some((w: Loose) => w.id === 'sp.t' && w.code === 'invalid') && plan.status === 'needs_info', `${cadence.type} with a missing field is reported`)
  }
  const once = base(); once.spend = [{ id: 'sp.o', cat: 'education.school', value: E(9000), cadence: { type: 'once', date: '2027-01-15' }, prov: conf }]
  const po = quick(once)
  ok(po.n.irregular.some((x: Loose) => x.id === 'sp.o' && x.due === '2027-01-15') && po.cashflow.periods.some((p: Loose) => p.due.some((e: Loose) => e.date === '2027-01-15' && e.amount === 900000)), 'a one-off becomes a known cost paid on its date')
})

test('R-04', 'bad amounts are excluded at the boundary (P3, Q1)', () => {
  for (const amt of [-5000, NaN, '7500', Infinity, undefined]) {
    const p = base(); p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: { amt, cur: 'EGP' }, cadence: monthly(1), prov: conf }, { id: 'sp.out', cat: 'food.eating_out', value: E(30000), cadence: monthly(), prov: conf }]
    const plan = quick(p)
    invariants(plan, `amount ${String(amt)}`)
    ok(!line(plan, 'sp.rent') && plan.warnings.some((w: Loose) => w.id === 'sp.rent') && plan.quality.level === 'indicative', `amount ${String(amt)} is excluded and reported`)
  }
  const q = base(); q.spend = [{ id: 'sp.out', cat: 'food.eating_out', value: E(30000), cadence: monthly(), prov: conf }]
  q.debts = [{ id: 'd.neg', label: 'Refund?', creditor: 'Shop', kind: 'store', value: E(5000), payment: E(-5000), consequence: 'priority', prov: conf }]
  const pq = quick(q)
  ok(pq.alloc.lines.reduce((s: Loose, l: Loose) => s + l.funded, 0) <= pq.alloc.income && !line(pq, 'd.neg#min'), 'a negative payment never creates money')
  const bad = base(); bad.goals = [{ id: 'g', label: 'G', target: E(1000), deadline: '2027-02-30', prov: conf }]
  bad.debts = [{ id: 'd', label: 'D', creditor: 'C', kind: 'bank_loan', value: E(100), payment: E(10), remaining: 2.5, apr: 250, prov: conf }]
  bad.accounts.push({ id: 'gold', label: 'Gold', role: 'store', balance: { mg: 1000, purity: 1200 }, prov: conf })
  const pbad = quick(bad)
  ok(['g', 'd', 'gold'].every((id) => pbad.warnings.some((w: Loose) => w.id === id && w.code === 'invalid')), 'invalid date, remaining, APR and purity are each reported')
})

test('R-22', 'a family debt with only an expectation is planned ahead of goals and flagged late, not a required payment (P16)', () => {
  const k = quick(S2('karim'))
  const bro = line(k, 'debts.k9#flex')
  ok(bro && bro.tier === 'goals' && bro.want === 300000 && !line(k, 'debts.k9#min'), 'the brother expects the money in 20 months: 3,000 a month, in the goals step')
  const d = k.debts.perDebt.find((x: Loose) => x.id === 'debts.k9')
  ok(d.expectedBy === '2028-08-01' && d.late === (d.date === null || d.date > d.expectedBy), 'late is flagged with both dates')
  const p = base(); p.incomes[0].value = E(5000)
  p.spend = [{ id: 'r', cat: 'housing.rent', value: E(4000), cadence: monthly(1), prov: conf }]
  p.debts = [{ id: 'f', label: 'Brother', creditor: 'Brother', kind: 'family', value: E(24000), horizonMonths: 12, prov: conf }]
  p.accounts.push({ id: 'sav', label: 'Savings', role: 'savings', balance: E(100000), prov: conf })
  p.goals = [{ id: 'g', label: 'G', target: E(12000), deadline: '2027-12-01', prov: conf }]
  const q = quick(p)
  ok(q.alloc.mode === 'ok' && line(q, 'f#flex').funded === 100000 && line(q, 'g').funded === 0, 'it is not a shortfall, and it comes before the goal')
})

test('R-29', 'zakat and family support are commitments in the owed list, not needs (K3)', () => {
  const p = base(); p.spend = [{ id: 'z', cat: 'giving.zakat', value: E(500), cadence: monthly(), prov: conf }, { id: 's', cat: 'family.support', value: E(800), cadence: monthly(), prov: conf }]
  const plan = quick(p)
  ok(line(plan, 'z').tier === 'owed' && line(plan, 's').tier === 'owed', 'zakat and support sit in the owed list')
  p.prefs = { debtOrder: ['z', 's'] }; p.incomes[0].value = E(1000)
  const q = quick(p)
  ok(line(q, 'z').funded === 50000 && line(q, 's').funded === 50000, 'the user can put zakat first')
})

test('R-30', 'an unknown debt standing is asked; it never orders the debt', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(10000), payment: E(500), apr: 10, cadence: monthly(2), prov: conf }]
  const plan = quick(p)
  ok(plan.questions.some((q: Loose) => q.id === 'debt.standing:d') && line(plan, 'd#min').tier === 'owed', 'standing question and the owed list')
})

test('R-08', 'costly debt pace amortises: the card clears in 24 months (P2)', () => {
  for (const [apr, min] of [[36, 900], [40, 600]]) {
    const p = base(); p.debts = [{ id: 'd.card', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(45000), payment: E(min), cadence: monthly(5), apr, consequence: 'standard', prov: conf }]
    const d = quick(p).debts.perDebt[0]
    ok(d.date !== null && d.months <= POLICY.costlyDebtMonths, `${apr}%: projection clears in ${d.months} months`)
  }
  for (const f of ['money', 'normalize', 'allocate', 'debts', 'project', 'cashflow', 'plan']) ok(!/[\w)\]]\s*\*\*\s*[\w(]|Math\.pow/.test(readFileSync(join(__dirname, '..', f === 'money' ? 'money.ts' : `engine/${f}.ts`), 'utf8').replace(/\/\/.*$/gm, '')), `${f}.js uses an engine-dependent power`)
})

test('R-09', 'a flat rate is converted and projected on its contract (Q3)', () => {
  const P = 100000; const pay = Math.round((P * (1 + 0.18 * 3)) / 36)
  const p = base(); p.debts = [{ id: 'd.car', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(P), payment: E(pay), apr: 18, rateType: 'flat', consequence: 'standard', cadence: monthly(5), prov: conf }]
  const plan = quick(p)
  const d = plan.n.debts[0]
  ok(Math.abs(d.effApr - 30.6) < 0.2 && d.costly && !d.flatMismatch, `18% flat is about 30.6% effective and costly, got ${d.effApr}`)
  ok(plan.debts.perDebt[0].interest === (pay * 36 - P) * 100 && plan.debts.perDebt[0].contractual, 'contractual interest 54,008')
})

test('R-10', 'a payment below the interest is costly and asked about (Q2)', () => {
  const p = base(); p.debts = [{ id: 'd.l', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(100000), payment: E(1000), apr: 15, consequence: 'standard', cadence: monthly(5), prov: conf }]
  const plan = quick(p)
  ok(plan.n.debts[0].negAm && plan.n.debts[0].costly && plan.debts.perDebt[0].negAm, 'negative amortisation flagged and costly')
  ok(plan.questions.some((q: Loose) => q.critical && q.id === 'debt.rate:d.l') && plan.status === 'needs_info', 'a critical question')
})

test('R-11', 'a card with an unknown rate is costly, says interest is not included, caps the level (Q11)', () => {
  const p = base(); p.debts = [{ id: 'd.c', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(45000), payment: E(900), consequence: 'standard', cadence: monthly(5), prov: conf }]
  const plan = quick(p)
  const d = plan.debts.perDebt[0]
  ok(plan.alloc.costlyTarget === 'd.c' && d.aprUnknown && !d.interestIncluded && plan.n.debts[0].apr === null, 'costly, flagged, no rate invented')
  ok(LEVELS.indexOf(plan.quality.level) <= LEVELS.indexOf('usable'), 'an unknown rate caps the level')
})

test('R-28', 'a payment with no balance is still reserved (P5)', () => {
  const k: Loose = S2('karim'); k.debts.push({ id: 'd.loan', label: 'Personal loan', creditor: 'Bank X', kind: 'bank_loan', payment: E(5000), cadence: monthly(3), apr: 25, consequence: 'standard', prov: conf })
  const plan = quick(k)
  ok(line(plan, 'd.loan#min')?.want === 500000 && plan.n.debts.find((d: Loose) => d.id === 'd.loan').balanceUnknown, 'the payment is reserved')
  ok(plan.cashflow.periods.some((p: Loose) => p.due.some((e: Loose) => e.label.startsWith('Personal loan'))) && plan.questions.some((q: Loose) => q.id === 'debt.balance:d.loan'), 'in the ledger, and the balance is asked')
})

test('R-36', 'payment capped at the balance; a cleared debt is dropped', () => {
  const p = base(); p.debts = [{ id: 'a', label: 'A', creditor: 'A', kind: 'store', value: E(500), payment: E(3000), consequence: 'standard', cadence: monthly(2), prov: conf }, { id: 'b', label: 'B', creditor: 'B', kind: 'store', value: E(0), payment: E(1000), consequence: 'standard', prov: conf }]
  const plan = quick(p)
  ok(line(plan, 'a#min').want === 50000 && !line(plan, 'b#min') && plan.warnings.some((w: Loose) => w.id === 'b' && w.code === 'debt_cleared'), 'capped and dropped')
})

test('R-24', 'starter reserve is one week while a costly debt exists, and labelled a choice', () => {
  const k = quick(S2('karim'))
  ok(k.n.anyCostly && k.reserve.starterWeeks === 1 && POLICY_BASIS.starterWeeks.basis === 'choice', 'one week with the 36% card')
  ok(quick(S2('layla')).reserve.starterWeeks === 3, 'three weeks otherwise')
})

test('R-12', 'an allowance that covers groceries plus a groceries line is asked about (P18)', () => {
  const k: Loose = S2('karim'); k.spend.push({ id: 'sp.groc', cat: 'food.groceries', value: E(6000), cadence: monthly(), prov: conf })
  const plan = quick(k)
  ok(plan.questions.some((q: Loose) => q.critical && q.id === 'allowance.overlap:sp.groc') && plan.status === 'needs_info', 'a critical question, not a silent net')
})

test('R-13', 'money already saved is counted once (P18)', () => {
  const n0 = quick(S2('nour'))
  const a: Loose = S2('nour'); delete a.goals.find((g: Loose) => g.label === 'Replace the car').heldIn; a.answered = a.answered.filter((x: Loose) => !x.startsWith('saved.where'))
  const pa = quick(a)
  ok(pa.reserve.now === n0.reserve.now && pa.questions.some((q: Loose) => q.id.startsWith('saved.where:')), 'no account named: out of the reserve, and asked')
  const b: Loose = S2('nour'); b.goals.find((g: Loose) => g.label === 'Replace the car').heldIn = 'acc.main'
  const pb = quick(b)
  ok(pb.n.opening === n0.n.opening - 2200000 && pb.reserve.now === n0.reserve.now + 5000000, 'held in a spending account: out of opening cash, not the reserve')
})

test('R-14', 'a payout already collected pays nothing in the future; the rest is owed (Q8)', () => {
  const k: Loose = S2('karim'); k.gameya[0] = { ...k.gameya[0], payoutDate: '2026-10-01' }
  const plan = quick(k)
  const school = plan.n.irregular.find((x: Loose) => x.cat === 'education.school')
  ok(school.inflow === 0 && line(plan, k.gameya[0].id).tier === 'owed' && line(plan, k.gameya[0].id).collected, 'no inflow; the contributions are owed')
})

test('R-23', 'a circle that ended is not funded (P10)', () => {
  const k: Loose = S2('karim'); k.gameya[0].endsOn = '2026-10-01'
  const plan = quick(k)
  ok(!line(plan, k.gameya[0].id) && plan.warnings.some((w: Loose) => w.code === 'circle_ended'), 'not funded')
})

test('R-15', 'dated goals across months: both met (P14); dates from the roll-forward (P15)', () => {
  const p = base(); p.incomes[0].value = E(15500)
  p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(5000), cadence: monthly(1), prov: conf }, { id: 'sp.food', cat: 'food.groceries', value: E(5000), cadence: monthly(), prov: conf }]
  p.accounts = [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }, { id: 'sav', label: 'Savings', role: 'savings', balance: E(200000), prov: conf }]
  // Fixed prices: this case is about two dated goals sharing months, not inflation (expert review (c) would raise A by default).
  p.goals = [{ id: 'g.a', label: 'A', target: E(60000), deadline: '2027-12-01', priority: 1, indexed: false, prov: conf }, { id: 'g.b', label: 'B', target: E(4000), deadline: '2027-02-01', priority: 2, indexed: false, prov: conf }]
  ok(quick(p).goals.every((g: Loose) => g.onTime), 'both goals are met')
  const nour = buildPlan(S2('nour'), SNAPSHOT, { sensitivity: false })
  ok(nour.goals.some((g) => g.date !== null), 'Nour: goals get dates')
  ok(nour.goals.filter((g) => !g.onTime).every((g) => g.options && 'first' in g.options), 'a late goal carries its options')
  const late = nour.goals.find((g) => g.options && g.options.first && g.options.earliest && g.options.first < g.options.earliest)
  ok(late && late.options.slips.length > 0, 'putting a late goal first moves it earlier and says what slips')
})

// Council rule 19 replaces Q6: each pay day moves its share of the month (transfers / pay days a month), none before the first pay.
test('R-16', 'transfers are planned per pay day, none before the first pay (council rule 19)', () => {
  const p = base(); p.incomes.push({ id: 'inc.bonus', label: 'Yearly bonus', value: E(60000), cadence: { type: 'annual', month: 7 }, net: true, stability: 'fixed', prov: conf })
  p.goals = [{ id: 'g', label: 'Flat deposit', target: E(400000), deadline: '2028-12-01', priority: 1, prov: conf }]
  const plan = quick(p)
  const monthlyT = plan.alloc.lines.filter((l: Loose) => ['reserve', 'goal', 'debt_extra', 'debt_flex', 'longterm'].includes(l.kind)).reduce((s: Loose, l: Loose) => s + l.funded, 0)
  const perPay = Math.round(monthlyT / plan.n.payPerMonth)
  for (const q of plan.cashflow.periods) ok(q.planned === (q.income > 0 ? perPay : 0), `period ${q.start}: ${q.planned} vs ${q.income > 0 ? perPay : 0}`)
})

test('R-17', 'the backward pass sees past the window (Q7)', () => {
  const h = S2('hassan')
  const a = quick(h, { policy: { horizonDays: 95 } }).cashflow.periods
  const b = quick(h, { policy: { horizonDays: 100 } }).cashflow.periods
  for (const pa of a) { const pb = b.find((x: Loose) => x.start === pa.start); if (pb) ok(pb.transfer === pa.transfer, `period ${pa.start}: ${pa.transfer} vs ${pb.transfer}`) }
})

test('R-37', 'undated income lands on the last day of the month, flagged (P13)', () => {
  const s = quick(S2('salma'))
  const undated = s.cashflow.periods.filter((p: Loose) => p.undatedIncome).map((p: Loose) => p.start)
  ok(undated.includes('2026-12-31') && undated.includes('2027-02-28') && s.cashflow.undatedIncome, `undated income on month ends: ${undated}`)
})

test('R-19', 'a timing gap sets the status and caps the level (P13)', () => {
  const h: Loose = S2('hassan'); h.accounts = h.accounts.map((a: Loose): Loose => ({ ...a, balance: E(0) }))
  const plan = quick(h)
  ok(plan.status === 'timing_gap' && plan.quality.level === 'indicative' && plan.cashflow.firstGapDate === '2026-12-01', 'timing gap status')
  const nan = base(); nan.spend = [{ id: 'r', cat: 'housing.rent', value: { amt: NaN, cur: 'EGP' }, cadence: monthly(), prov: conf }]
  ok(quick(nan).quality.level === 'indicative', 'a NaN amount caps the level')
})

test('R-26', 'every snapshot field is age-checked; the threshold says which rate it used (P20)', () => {
  const y: Loose = S2('youssef'); delete y.prefs.savingsRate
  const old = { ...SNAPSHOT, safeReturn: { ...SNAPSHOT.safeReturn, asOf: '2024-01-01' } }
  const plan = buildPlan(y, old, { sensitivity: false, options: false })
  ok(plan.quality.freshness.some((f: Loose) => f.state === 'stale') && LEVELS.indexOf(plan.quality.level) <= LEVELS.indexOf('usable'), 'a stale rate caps the level')
  ok(quick(y).alloc.costlyBasis === 'term' && SNAPSHOT.liquidRate === null, 'no own and no liquid rate: the term rate is used and named')
  const liquid = buildPlan(y, { ...SNAPSHOT, liquidRate: { apr: 12, asOf: '2026-11-30', src: 'test' } }, { sensitivity: false, options: false })
  ok(liquid.alloc.costlyBasis === 'liquid' && liquid.alloc.costlyThreshold === 12, 'a liquid rate comes before the term rate')
})

test('R-18', 'certainty is kept; observed is required for the top level (P6)', () => {
  const k: Loose = stages(PERSONAS.find((x) => x.id === 'karim')!).s1
  ok(k.irregular.find((x: Loose) => x.cat === 'education.school').prov.status === 'stated', '"about 40,000" is stated, not confirmed')
  ok(S2('karim').cards.find((d: Loose) => d.id === 'card.credit').prov.status === 'confirmed', 'a tapped answer is confirmed')
  const p = base(); p.spend = [{ id: 'sp.mob', cat: 'utilities.mobile', value: E(70), cadence: monthly(), prov: conf }]
  const plan = quick(p)
  ok(plan.quality.level === 'indicative' && plan.quality.caps.some((c: Loose) => c.why.includes('too little')), 'a 70 EGP line stays a first sketch')
})

test('R-20', 'the hash is canonical (Q5, P9)', () => {
  const k = S2('karim')
  const a = quick(k)
  ok(a.meta.inputHash === quick({ ...k, spend: shuffle(k.spend), debts: shuffle(k.debts), accounts: shuffle(k.accounts) }).meta.inputHash, 'reordered records hash the same')
  ok(a.meta.inputHash === quick({ ...k, note: undefined }).meta.inputHash && a.meta.inputHash === quick(JSON.parse(JSON.stringify(k))).meta.inputHash, 'undefined keys and a JSON round trip hash the same')
  let threw = false
  try { hash({ x: NaN }) } catch { threw = true }
  ok(threw && hash({ x: -0 }) === hash({ x: 0 }), 'NaN rejected, -0 is 0')
  const d = base(); d.spend = [{ id: 'dup', cat: 'housing.rent', value: E(4000), cadence: monthly(), prov: conf }, { id: 'dup', cat: 'food.groceries', value: E(4000), cadence: monthly(), prov: conf }]
  const pd = quick(d)
  ok(!line(pd, 'dup') && pd.warnings.filter((w: Loose) => w.code === 'duplicate_id').length === 2, 'duplicate ids are rejected')
})

test('R-21', 'goal indexing: planning currency only, loop power', () => {
  const s = quick(S2('salma'))
  ok(s.goals.find((g: Loose) => g.label === 'September trip').indexed && !s.goals.find((g: Loose) => g.label === 'New laptop').indexed, 'the pound trip is indexed; the dollar laptop is not')
  const p = base(); p.goals = [{ id: 'g', label: 'G', target: { amt: 1000, cur: 'USD' }, deadline: '2027-12-01', indexed: true, prov: conf }]
  ok(!quick(p).n.goals[0].indexed, 'a dollar goal is never indexed by pound inflation')
})

test('R-34', 'dates: invalid rejected, past deadlines asked (P11)', () => {
  let threw = false
  try { quick(base(), { asOf: '2026-13-45' }) } catch { threw = true }
  ok(threw, 'an invalid planning date is rejected')
  const p = base(); p.goals = [{ id: 'g.past', label: 'Past', target: E(60000), deadline: '2026-06-01', priority: 1, prov: conf }]
  const pg = quick(p)
  ok(pg.goals[0].needed === 0 && pg.questions.some((q: Loose) => q.id === 'goal.past:g.past'), 'a past goal is not paced and is asked about')
  const q = base(); q.irregular = [{ id: 'ir.p', cat: 'transport.car_licence', label: 'Licence', value: E(30000), due: '2026-09-01', prov: conf }]
  const pq = quick(q)
  ok(pq.alloc.mode === 'ok' && pq.questions.some((x: Loose) => x.critical && x.id === 'known.past:ir.p'), 'an overdue cost is asked, not crammed into this month')
})

test('R-38', 'toMinor reads the decimal string', () => {
  ok(toMinor(1.005, 'EGP') === 101 && toMinor(2.675, 'EGP') === 268 && toMinor('7500', 'EGP') === 750000 && toMinor(0.1, 'EGP') === 10, 'decimal string rounding')
})

test('R-33', 'question order: the car is worth what it unlocks (Q10)', () => {
  const p = base(); delete p.car; p.answered = p.answered.filter((x: Loose) => x !== 'subs.any')
  const ids = quick(p).questions.map((q: Loose) => q.id)
  ok(ids.indexOf('car.owned') < ids.indexOf('subs.any'), 'car before subscriptions')
})

test('R-35', 'comparators are total: events on the same date keep one order', () => {
  const k: Loose = S2('karim'); k.gameya[0].endsOn = '2028-06-01'
  const a = quick(k); const b = quick({ ...k, debts: shuffle(k.debts), gameya: shuffle(k.gameya) })
  ok(stable(a.freeing) === stable(b.freeing) && stable(a.questions) === stable(b.questions), 'freed events and questions in one order')
})

test('R-40', 'every policy number has a basis; no protected share of lifestyle remains (A3)', () => {
  for (const k of Object.keys(POLICY)) if (k !== 'version') ok(POLICY_BASIS[k] && ['evidence', 'practice', 'choice', 'inherited'].includes(POLICY_BASIS[k].basis), `${k} has no basis`)
  ok(!('wantKeep' in POLICY) && !('wantKeep' in POLICY_BASIS), 'wantKeep is removed')
})

test('DUE', 'an assumed due day is flagged, asked and caps the level', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'store', value: E(10000), payment: E(500), consequence: 'standard', prov: conf }]
  const plan = quick(p)
  ok(plan.n.debts[0].dueAssumed && plan.cashflow.periods.some((q: Loose) => q.due.some((e: Loose) => e.dueAssumed && e.date.endsWith('-01'))), 'placed on the 1st and flagged')
  ok(plan.questions.some((q: Loose) => q.id === 'due:d') && plan.quality.caps.some((c: Loose) => c.why.includes('due day')), 'asked and capped')
})

// ---------------------------------------------------------------- Part 2b: document 21, rows A, B and K
test('A1', 'shared ranges only raise a neutral question, only when verified, and never set an amount', () => {
  ok(REFERENCE.every((r) => r.src.includes('market-isolated.md') && r.asOf && typeof r.verified === 'boolean'), 'every range names its source and date')
  const p = base(); p.region = 'greater_cairo'; p.household = { adults: 2, children: [{}, {}] }; p.household.partner = { earns: true }
  p.spend = [{ id: 'g', cat: 'food.groceries', value: E(1500), cadence: monthly(), prov: conf }]
  ok(!quick(p).questions.some((q: Loose) => q.id.startsWith('plausible:')), 'an unverified range raises nothing')
  const verified = REFERENCE.map((r): Loose => ({ ...r, verified: true }))
  const plan = quick(p, { reference: verified })
  const q = plan.questions.find((x: Loose) => x.id === 'plausible:g')
  ok(q && !q.critical && q.ask.includes('looks low') && q.reference.src, 'a verified range raises a neutral question with its source')
  ok(line(plan, 'g').want === 150000 && plan.status === quick(p).status, 'the amount and the status are unchanged')
})

test('A3', 'lifestyle is never trimmed by the engine; trims are suggested, largest first, with what they buy and by when (K1)', () => {
  ok(SCENARIOS.join() === 'current,chosen,all_trims', 'the three versions of the month')
  const k: Loose = S2('karim')
  const cur = buildPlan(k, SNAPSHOT, { scenario: 'current', sensitivity: false })
  ok(cur.alloc.lines.filter((l) => l.tier === 'living').every((l) => l.funded === l.want && l.trim === 0), 'as you live now: every lifestyle line in full')
  const s = cur.suggestions
  ok(s.length > 0 && s.every((x, i) => i === 0 || s[i - 1].by >= x.by) && s.every((x) => x.by <= Math.round(line(cur, x.lineId).want * POLICY.suggestedTrimShare)), 'suggested, largest effect first, each within its share')
  ok(s[0].buys.length > 0 && s[0].reaches && 'after' in s[0].reaches, 'each says what it buys and by when')
  const chosen = { ...k, prefs: { ...k.prefs, trims: { [s[0].lineId]: s[0].by } } }
  const pc = buildPlan(chosen, SNAPSHOT, { sensitivity: false, options: false })
  ok(line(pc, s[0].lineId).funded === line(cur, s[0].lineId).want - s[0].by && pc.alloc.lines.filter((l) => l.tier === 'living' && l.id !== s[0].lineId).every((l) => l.funded === l.want), 'with the trims you chose: only that trim applies')
  const all = buildPlan(k, SNAPSHOT, { scenario: 'all_trims', sensitivity: false })
  ok(all.scenarios.find((x) => x.scenario === 'all_trims').trims === s.reduce((a, x) => a + x.by, 0), 'if you accepted every suggested trim: their sum')
  const prot = { ...k, spend: k.spend.map((x: Loose) => (x.id === s[0].lineId ? { ...x, protect: true } : x)) }
  ok(!buildPlan(prot, SNAPSHOT, { sensitivity: false }).suggestions.some((x) => x.lineId === s[0].lineId), 'a protected line is never suggested')
})

test('A4', 'varying income (D39): planned on the usual month; the slow month is the lowest seen, else the one given, else a labelled 80% that needs information', () => {
  const p = base(); p.incomes[0] = { ...p.incomes[0], stability: 'variable' }
  const a = quick(p)
  ok(a.n.incomes[0].basis === 2000000 && a.n.lean.income === 1600000 && a.n.incomes[0].basisFallback && a.questions.some((q: Loose) => q.id === 'income.low:inc' && q.critical) && a.status === 'needs_info', '80% fallback for the lean month, labelled, critical')
  p.incomes[0].low = E(12000)
  ok(quick(p).n.incomes[0].basis === 2000000 && quick(p).n.lean.income === 1200000 && quick(p).status !== 'needs_info', 'the slow month given')
  p.incomes[0].observedLow = E(11000)
  ok(quick(p).n.lean.income === 1100000 && quick(p).n.incomes[0].basisNote.includes('transactions'), 'the lowest month in transactions wins')
})

test('A5', 'no engine-chosen order among debts when money is short; legal risk flagged first as a suggestion (K3)', () => {
  const p = base(); p.incomes[0].value = E(3000)
  p.debts = [
    { id: 'a', label: 'Trader', creditor: 'T', kind: 'other', value: E(30000), payment: E(2500), consequence: 'legal', cadence: monthly(10), prov: conf },
    { id: 'b', label: 'Card', creditor: 'V', kind: 'credit_card', value: E(20000), payment: E(2000), apr: 30, consequence: 'standard', cadence: monthly(5), prov: conf },
  ]
  const plan = quick(p)
  ok(plan.alloc.undistributed === 300000 && line(plan, 'a#min').funded === 0 && line(plan, 'b#min').funded === 0 && plan.alloc.rankNeeded, 'the money for debts is held undistributed')
  const q = plan.questions.find((x: Loose) => x.id === 'debts.rank')
  ok(q && q.critical && q.owed[0].id === 'a' && q.owed[0].legalRisk, 'the user is asked to rank, legal risk shown first')
  ok(plan.status === 'shortfall' && plan.verdict.missing.includes('debts.rank'), 'status is shortfall (K2) and the plan lists what is missing')
  const r = { ...p, prefs: { debtOrder: ['b', 'a'] } }
  const pr = quick(r)
  ok(line(pr, 'b#min').funded === 200000 && line(pr, 'a#min').funded === 100000 && pr.alloc.undistributed === 0 && !pr.questions.some((x: Loose) => x.id === 'debts.rank'), 'the user\'s order is applied, even against the suggestion')
  const rich = { ...p, incomes: [{ ...p.incomes[0], value: E(9000) }] }
  ok(!quick(rich).alloc.rankNeeded && quick(rich).alloc.undistributed === 0, 'when the money covers everything, order does not matter')
})

test('A6', 'is a debt costly? Against the user\'s own savings rate, then a liquid rate, then the term rate, labelled', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(50000), payment: E(2500), apr: 16, consequence: 'standard', cadence: monthly(5), prov: conf }]
  p.answered = p.answered.filter((x: Loose) => x !== 'savings.rate')
  const a = quick(p)
  ok(a.n.threshold.basis === 'term' && !a.n.debts[0].costly && a.questions.some((q: Loose) => q.id === 'savings.rate'), 'term rate, labelled, and the user is asked')
  p.prefs = { savingsRate: 12 }
  const b = quick(p)
  ok(b.n.threshold.basis === 'own' && b.n.threshold.apr === 12 && b.n.debts[0].costly, 'own rate first: 16% now costs more than savings earn')
})

test('A7', 'inflation is a range: goals planned on the base with low and high shown; a re-plan prompt when actual leaves it', () => {
  const s = quick(S2('salma')).goals.find((g: Loose) => g.label === 'September trip')
  ok(s.targetRange && s.targetRange.low < s.target && s.target < s.targetRange.high, 'the indexed goal carries low and high')
  ok(SNAPSHOT.inflation.low < SNAPSHOT.inflation.base && SNAPSHOT.inflation.base < SNAPSHOT.inflation.high, 'the snapshot holds a range')
  const later = { ...SNAPSHOT, id: 'EG-2027-01-10', asOf: '2027-01-10', inflation: { ...SNAPSHOT.inflation, latest: 0.16 } }
  const u = pricesUpdated(S2('salma'), SNAPSHOT, later)
  ok(u.replanPrompt && u.inflation.latest === 0.16, 'actual 16% is outside 12.0 to 13.9: re-plan prompt')
  ok(!pricesUpdated(S2('salma'), SNAPSHOT, { ...later, inflation: SNAPSHOT.inflation }).replanPrompt, 'inside the range: no prompt')
})

test('A8', 'official tariffs are not plan inputs: no tariff-based estimate in the people\'s data; their own figure is used', () => {
  for (const p of PERSONAS) ok(!(stages(p).s2.spend ?? []).some((s) => s.prov?.status === 'estimate' || s.prov?.source === 'calculator'), `${p.id}: a tariff estimate reached the plan`)
  ok(SNAPSHOT.tariffs && !('estimatesAsOf' in SNAPSHOT), 'tariffs are held as global facts only')
  ok(line(quick(S2('layla')), S2('layla').spend.find((s: Loose) => s.cat === 'transport.public').id).want === 70000, 'Layla\'s own 700 is planned')
})

test('A9', 'feed guards: two sources agree, no jump, not frozen, not too old; else the last good value, labelled stale (K4)', () => {
  const last = { value: 54.4, asOf: '2026-11-30', src: 'snap', repeats: 1 }
  const r = (v: Loose, src: Loose, at: Loose = '2026-12-01T08:00:00Z'): Loose => ({ value: v, src, at })
  const fresh = guardReading('fx', [r(54.41, 'A'), r(54.45, 'B')], last, '2026-12-01T09:00:00Z')
  ok(fresh.status === 'fresh' && fresh.value === 54.43, 'two sources within the band')
  ok(guardReading('fx', [r(54.4, 'A'), r(56, 'B')], last, '2026-12-01T09:00:00Z').status === 'stale', 'sources 2.9% apart: stale')
  const jump: Loose = guardReading('fx', [r(60, 'A'), r(60.1, 'B')], last, '2026-12-01T09:00:00Z')
  ok(jump.status === 'stale' && jump.value === 54.4 && jump.held.value === 60.05, 'a 10% jump is held for approval, the last value kept')
  ok(guardReading('fx', [r(54.41, 'A')], last, '2026-12-01T09:00:00Z').status === 'stale', 'one source is not enough')
  ok(guardReading('fx', [r(54.41, 'A', '2026-11-29T08:00:00Z'), r(54.45, 'B', '2026-11-29T08:00:00Z')], last, '2026-12-01T09:00:00Z').status === 'stale', 'older than 24 hours: stale')
  ok(guardReading('fx', [r(54.4, 'A'), r(54.4, 'B')], { ...last, repeats: 5 }, '2026-12-01T09:00:00Z').status === 'stale', 'identical over six fetches: frozen')
  ok(guardReading('gold', [r(5810, 'S4'), r(5765, 'S6')], { value: 5800, asOf: '2026-11-30', repeats: 1 }, '2026-12-01T09:00:00Z').status === 'fresh', 'the two Egyptian 21k readings (0.8% apart) agree')
  ok(POLICY.feed.agreeBand.fx === 0.015 && POLICY.feed.jumpBand.fx === 0.05 && POLICY.feed.frozenRepeats === 6 && POLICY.maxAgeDays.fx === 1 && POLICY.maxAgeDays.gold === 1, 'K4 tolerances')
  ok(SNAPSHOT.fx.USD.buy < SNAPSHOT.fx.USD.perUnit && SNAPSHOT.fx.USD.perUnit < SNAPSHOT.fx.USD.sell && SNAPSHOT.gold.local21k.price > 0, 'bank buy and sell rates and the local 21 karat price are held')
})

test('A10', 'snapshots are immutable and cut daily or on an approval; a plan is never recalculated silently', () => {
  const same = cutSnapshot(SNAPSHOT, { date: '2026-12-01' })
  ok(!same.cut && same.snapshot === SNAPSHOT, 'no cut within the day without an approval')
  const g = guardReading('gold', [{ value: 6400, src: 'A', at: '2026-12-02T08:00:00Z' }, { value: 6410, src: 'B', at: '2026-12-02T08:00:00Z' }], { value: 6613, asOf: '2026-12-01', repeats: 1 }, '2026-12-02T09:00:00Z')
  const next = cutSnapshot(SNAPSHOT, { date: '2026-12-02', guarded: { 'gold.perGram24k': g }, approvals: [{ path: 'safeReturn.apr', old: 18.75, new: 19.75, src: 'CBE', link: 'https://example.invalid/cbe' }, { path: 'safeReturn.apr', old: 17, new: 1, src: 'x', link: 'y' }] })
  ok(next.cut && next.snapshot.id === 'EG-2026-12-02' && Object.isFrozen(next.snapshot) && Object.isFrozen(next.snapshot.gold) && SNAPSHOT.safeReturn.apr === 18.75, 'a new frozen snapshot; the old one unchanged')
  ok(next.snapshot.safeReturn.apr === 19.75 && next.refused.length === 1 && next.snapshot.approvals[0].link, 'an approval needs the old value, a source and a link')
  const y = S2('youssef')
  const dearer = { ...SNAPSHOT, id: 'EG-2026-12-02', asOf: '2026-12-02', gold: { ...SNAPSHOT.gold, local21k: { ...SNAPSHOT.gold.local21k, price: 6400 } } }
  const u = pricesUpdated(y, SNAPSHOT, dearer)
  ok(u.material && u.date === '2026-12-02' && u.effects.some((e: Loose) => e.what.startsWith("Gold owed to sister's husband")), '"Prices updated on [date]" with the effect on the user\'s own numbers')
  ok(pricesUpdated(y, SNAPSHOT, SNAPSHOT) === null && quick(y).meta.snapshot === SNAPSHOT.id, 'same snapshot: nothing to say; the plan keeps its snapshot id')
})

test('K2', 'one status: shortfall, then needs information, then timing gap, then ok', () => {
  const q = [{ critical: true }]
  ok(statusOf(q, { mode: 'shortfall', shortfall: 100 }, { timingGap: 0 }, 0) === 'shortfall', 'short whatever the answer: shortfall wins')
  ok(statusOf(q, { mode: 'shortfall', shortfall: 100 }, { timingGap: 0 }, 500) === 'needs_info', 'an open answer could cover it: needs information')
  ok(statusOf(q, { mode: 'ok', shortfall: 0 }, { timingGap: 5 }) === 'needs_info' && statusOf([], { mode: 'ok', shortfall: 0 }, { timingGap: 5 }) === 'timing_gap' && statusOf([], { mode: 'ok', shortfall: 0 }, { timingGap: 0 }) === 'ok', 'the rest of the order')
})

test('K5', 'a cost with no schedule is taken as monthly and shown for correction, unless commonly yearly or large', () => {
  const p = base()
  p.spend = [
    { id: 'g', cat: 'food.groceries', value: E(3000), prov: conf },
    { id: 'sch', cat: 'education.school', value: E(2000), prov: conf },
    { id: 'big', cat: 'household.supplies', value: E(6000), prov: conf },
    { id: 'heard', cat: 'household.help', value: E(1000), cadence: monthly(), prov: { ...conf, schedule: { said: false, heard: 'annual' } } },
  ]
  const plan = quick(p)
  ok(line(plan, 'g').want === 300000 && line(plan, 'g').assumedMonthly && plan.questions.some((q: Loose) => q.id === 'schedule.check:g' && !q.critical), 'groceries: each month, shown for correction, not blocking')
  ok(!line(plan, 'sch') && plan.questions.some((q: Loose) => q.id === 'schedule:sch' && q.critical), 'school fees: commonly yearly, asked first')
  ok(!line(plan, 'big') && plan.questions.some((q: Loose) => q.id === 'schedule:big' && q.critical), `6,000 is above ${POLICY.scheduleAskShare * 100}% of 20,000: asked first`)
  ok(!line(plan, 'heard') && plan.questions.some((q: Loose) => q.id === 'schedule:heard'), 'words that named another schedule are never overridden')
  ok(POLICY.yearlyCategories.includes('education.school') && POLICY_BASIS.scheduleAskShare.basis === 'choice', 'the list and the share are product choices in policy')
})

test('K6', 'a dated payment with legal risk is set aside before lifestyle; if it cannot be, the plan is short', () => {
  const p = base(); p.incomes[0].value = E(8000)
  p.spend = [{ id: 'out', cat: 'food.eating_out', value: E(3000), cadence: monthly(), prov: conf }]
  p.debts = [{ id: 'w', label: 'Trust receipt', creditor: 'W', kind: 'other', value: E(30000), payment: E(30000), consequence: 'legal', cadence: { type: 'once', date: '2027-03-20' }, prov: conf }]
  const plan = quick(p)
  ok(part(plan, 'w#min').want === 1000000 && part(plan, 'w#min').funded === 800000 && line(plan, 'out').funded === 0 && plan.status === 'shortfall', 'the 10,000 a month comes before eating out; 8,000 of income leaves the plan short')
  p.debts[0].consequence = 'standard'
  const q = quick(p)
  ok(q.alloc.mode === 'ok' && part(q, 'w#min').want === 250000 && line(q, 'out').funded === 300000, 'without legal risk the month carries its steady 2,500 and the rest is a catch-up after lifestyle (B6)')
})

test('K8', 'seasonal income on the yearly average, the low months named', () => {
  const m = quick(S2('mona')).n.incomes[0]
  ok(m.lowMonths.join() === '5,6,7,8,9' && m.basis === m.typical, 'May to September named as the low months')
})

test('B1', 'the fuller reserve includes the ongoing pace of essential yearly costs', () => {
  const n = quick(S2('nour'))
  const yearly = n.n.irregular.filter((x: Loose) => x.essential && x.paceAfter !== null).reduce((s: Loose, x: Loose) => s + x.paceAfter, 0)
  ok(yearly > 0 && n.n.knownOngoing === yearly && n.reserve.fullTarget === (n.n.essentialMonthly + yearly) * n.reserve.months, 'car servicing, licence and insurance pace is in the target')
})

test('B2', 'a yearly or one-off commitment stays a commitment to people', () => {
  const p = base(); p.spend = [{ id: 'z', cat: 'giving.zakat', value: E(12000), cadence: { type: 'annual', month: 3 }, prov: conf }, { id: 'out', cat: 'food.eating_out', value: E(3000), cadence: monthly(), prov: conf }]
  const plan = quick(p)
  ok(line(plan, 'z').tier === 'owed' && part(plan, 'z#steady').tier === 'owed' && part(plan, 'z#steady').want === 100000, 'zakat in the owed list at its steady pace, not a goal')
  p.incomes[0].value = E(500)
  ok(quick(p).alloc.shortfall > 0 && line(quick(p), 'out').funded === 0, 'it is a must-pay: unfunded zakat is part of the shortfall, ahead of lifestyle')
})

test('B3', 'a one-off debt payment keeps its standing and stays in the debt list', () => {
  const p = base(); p.debts = [{ id: 'w', label: 'Wholesaler', creditor: 'W', kind: 'other', value: E(60000), payment: E(60000), consequence: 'legal', cadence: { type: 'once', date: '2027-03-20' }, prov: conf }]
  const plan = quick(p)
  const d = plan.n.debts.find((x: Loose) => x.id === 'w')
  ok(d && d.standing === 'legal' && d.legalRisk && d.once.date === '2027-03-20' && plan.debts.perDebt.some((x: Loose) => x.id === 'w'), 'a debt with its standing and its date')
  ok(part(plan, 'w#min').tier === 'owed' && part(plan, 'w#min').want === 2000000 && !plan.n.irregular.some((x: Loose) => x.id === 'w'), 'it is in the owed list, not in known costs; with legal risk its whole set-aside is there (K6)')
})

test('B4', 'a flat-rate loan\'s rate comes from the quoted rate and term; a contradiction is asked', () => {
  const p = base(); p.debts = [{ id: 'l', label: 'Egyptian bank loan', creditor: 'Bank', kind: 'bank_loan', value: E(160000), payment: E(4250), remaining: 38, apr: 14, rateType: 'flat', consequence: 'standard', cadence: monthly(5), prov: conf }]
  const plan = quick(p)
  const d = plan.n.debts[0]
  ok(Math.abs(d.effApr - 24.3) < 0.1 && d.costly, `14% flat over 38 payments is about 24.3% a year, costly (got ${d.effApr})`)
  ok(d.flatMismatch && plan.questions.some((q: Loose) => q.id === 'debt.flat:l'), 'the stated balance and payment do not fit the quoted rate: asked')
})

test('B6', 'a known cost due soon does not make the month a shortfall; the ledger names the date', () => {
  const p = base(); p.incomes[0].value = E(12000); p.accounts[0].balance = E(7000)
  p.spend = [{ id: 'r', cat: 'housing.rent', value: E(6000), cadence: monthly(1), prov: conf }]
  p.irregular = [{ id: 'fee', cat: 'education.school', label: 'Second term', value: E(24000), due: '2027-01-15', prov: conf }]
  const plan = quick(p)
  ok(plan.alloc.mode === 'ok' && part(plan, 'fee#steady').want === 200000 && part(plan, 'fee#steady').tier === 'known', 'the month carries 2,000, not 24,000')
  ok(plan.cashflow.firstGapDate === '2027-01-15' && plan.status === 'timing_gap', 'cash runs short on the due date')
})

test('B7', 'the ledger pays required items in full; with no income it shows the date the money runs out', () => {
  const p = base(); p.incomes = []; p.answered.push('income.any')
  p.accounts[0].balance = E(20000)
  p.spend = [{ id: 'r', cat: 'housing.rent', value: E(5000), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', value: E(3000), cadence: monthly(), prov: conf }]
  const plan = quick(p)
  ok(plan.alloc.mode === 'shortfall' && plan.cashflow.periods[0].due.some((e: Loose) => e.label === 'Rent' && e.amount === 500000), 'unfunded rent still leaves cash')
  ok(plan.cashflow.runsOutOn === '2027-02-01', `20,000 with rent of 5,000 on each 1st and 3,000 of food runs out when February's rent is due (got ${plan.cashflow.runsOutOn})`)
  ok(plan.quality.level === 'needs_clarification' && plan.verdict.covered === false, 'the zero-income plan is labelled and never covered')
})

test('B8', 'a saving that cannot be reached before a date is not reserve until then', () => {
  const m = quick(S2('mona'))
  ok(m.reserve.now === 0 && m.n.locked[0].maturesOn === '2027-06-15' && m.reserve.locked === 8000000, 'the certificate is not reserve today')
  ok(m.reserve.fullDate !== null && m.reserve.fullDate >= '2027-06-01', 'it counts from the month it matures (92,000 at maturity)')
  const p = base(); p.accounts.push({ id: 'cert', label: 'Certificate', type: 'certificate', role: 'savings', balance: E(50000), prov: conf })
  ok(quick(p).reserve.now === 0 && quick(p).questions.some((q: Loose) => q.id === 'account.matures:cert'), 'a certificate with no date is locked and its date asked')
})

test('B10', 'after a description, ordinary costs nobody mentioned are still asked', () => {
  const p = base(); p.answered = ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries']
  p.housing = { status: 'rent' }; p.spend = [{ id: 'r', cat: 'housing.rent', value: E(4000), cadence: monthly(1), prov: conf }, { id: 'e', cat: 'utilities.electricity', value: E(300), cadence: monthly(), prov: conf }, { id: 'o', cat: 'food.eating_out', value: E(500), cadence: monthly(), prov: conf }]
  delete p.car
  const ids = quick(p).questions.map((q: Loose) => q.id)
  for (const id of ['transport.any', 'bills.other', 'health.any']) ok(ids.includes(id), `${id} is asked`)
  p.spend.pop()
  ok(quick(p).questions.some((q: Loose) => q.id === 'personal.any'), 'personal spending is asked')
})

test('B11', 'the profile holds seasonal income, a pay window, a maturity date, and a card balance and limit', () => {
  const m = quick(S2('mona'))
  const pays = m.cashflow.periods.filter((p: Loose) => p.income > 0).map((p: Loose) => p.income)
  ok(m.n.incomes[0].byMonth.length === 12 && m.n.incomeBasis === Math.round((14000 * 7 + 6000 * 5) * 100 / 12) && pays.every((x: Loose) => x === 1400000), 'planned on the average month; the ledger pays each month its own amount')
  const runOut = buildPlan(S2('mona'), SNAPSHOT, { sensitivity: false, options: false, asOf: '2027-04-20' }).cashflow.periods.filter((p) => p.income > 0).map((p) => p.income)
  ok(runOut.includes(600000), 'the summer months pay the low amount')
  const p = base(); p.incomes[0].cadence = { type: 'monthly', window: [10, 20] }
  ok(quick(p).cashflow.periods.some((x: Loose) => x.start === '2026-12-20' && x.income === 2000000), 'a pay that falls in a window is placed on its last day')
  const c = base(); c.cards = [{ id: 'card.cc', label: 'Credit card', type: 'credit', balance: E(31000), limit: E(45000), prov: conf }]
  const pc = quick(c)
  const d = pc.n.debts.find((x: Loose) => x.id === 'card.cc')
  ok(d && d.balance === 3100000 && d.limit.amt === 45000 && d.fromCard && pc.questions.some((q: Loose) => q.id === 'debt.payment:card.cc'), 'a card balance at setup is a debt; its payment is asked')
  c.debts = [{ id: 'd', label: 'Visa', creditor: 'Visa', kind: 'credit_card', value: E(31000), payment: E(1550), cardId: 'card.cc', prov: conf }]
  ok(!quick(c).n.debts.some((x: Loose) => x.id === 'card.cc'), 'once a debt names the card, the balance is counted once')
})

test('B12', 'the input hash does not change with the order of answered-question ids', () => {
  const k: Loose = S2('karim')
  ok(quick(k).meta.inputHash === quick({ ...k, answered: [...k.answered].reverse() }).meta.inputHash, 'answered order does not change the stamp')
})

test('ASK-WORDS', 'every question names what it asks about; no "undefined", no subjectless "is it due"', () => {
  for (const persona of PERSONAS) for (const st of Object.values<Loose>(stages(persona)).filter((x) => x && x.id)) {
    for (const q of quick(st).questions) {
      // "... is it due?" is fine only after the thing is named ("the payment on Credit card, and when is it due?").
      ok(!/undefined|null/.test(q.ask) && !/^(Which day of the month is it due|When is it due|How much is it)\?/.test(q.ask) && !/\bon (it|that)\b/.test(q.ask), `${persona.id}: "${q.ask}"`)
      for (const f of q.fields) ok(!/undefined/.test(f.label), `${persona.id}: field label "${f.label}"`)
    }
  }
  const k = stages(PERSONAS[0]).s1
  ok(quick(k).questions.some((q: Loose) => q.id === 'due:spend.k5' && q.ask.includes('the rent')), 'Karim: "Which day of the month is the rent due?"')
})

test('MATERIAL-STATUS', 'pricesUpdated is material when the plan\'s status changes (D35 revised)', () => {
  const p = base(); p.incomes[0].value = { amt: 100, cur: 'USD' }
  p.spend = [{ id: 'r', cat: 'housing.rent', value: E(5400), cadence: monthly(1), prov: conf }]
  const cheaper = { ...SNAPSHOT, id: 'EG-2026-12-02', asOf: '2026-12-02', fx: { USD: { ...SNAPSHOT.fx.USD, perUnit: 54.0, buy: 53.9, sell: 54.1 } } }
  const u = pricesUpdated(p, SNAPSHOT, cheaper)
  ok(buildPlan(p, SNAPSHOT, { sensitivity: false, options: false }).status !== buildPlan(p, cheaper, { sensitivity: false, options: false, asOf: SNAPSHOT.asOf }).status && u.material, 'a status change alone is material')
})

test('QSUMMARY', 'the plan says how many questions are needed and how many only sharpen it', () => {
  const k = buildPlan(stages(PERSONAS[0]).s1, SNAPSHOT, { sensitivity: false, options: false })
  ok(k.questionSummary.needed === k.questions.filter((q) => q.critical).length && k.questionSummary.needed + k.questionSummary.sharpen === k.questions.length, `needed ${k.questionSummary.needed}, sharpen ${k.questionSummary.sharpen}`)
})

// ---------------------------------------------------------------- Part 7: the builder on the new onboarding (document 24)
// The intent (section 5.3): needs, known costs, what is owed, lifestyle, catch-ups and the starter safety net keep their
// order and amounts; the intent orders only what is shared after them.
const intentBase = () => {
  const p = base()
  p.incomes[0].value = E(30000)
  p.spend = [{ id: 'rent', cat: 'housing.rent', value: E(6000), cadence: monthly(1), prov: conf }, { id: 'food', cat: 'food.groceries', value: E(4000), cadence: monthly(), prov: conf }, { id: 'out', cat: 'food.eating_out', value: E(1500), cadence: monthly(), prov: conf }]
  p.debts = [{ id: 'loan', label: 'Bank debt', creditor: 'Bank', kind: 'bank_loan', value: E(60000), payment: E(2500), cadence: monthly(5), apr: 12, consequence: 'standard', prov: conf }]
  p.goals = [{ id: 'trip', label: 'Trip', target: E(40000), deadline: '2027-10-01', priority: 1, indexed: false, prov: conf }, { id: 'car', label: 'Car', target: E(90000), deadline: '2027-12-01', priority: 2, indexed: false, prov: conf }]
  p.answered = [...p.answered, 'debts.more:1', 'debt.security:loan', 'goal.earmark:trip', 'goal.earmark:car', 'owed.to.you', 'events.coming']
  return p
}
const withIntent = (p: Loose, intent: Loose, extra: Loose = {}): Loose => ({ ...p, prefs: { ...(p.prefs ?? {}), ...(intent ? { intent } : {}), ...extra } })
const before = (plan: Loose) => plan.alloc.parts.filter((x: Loose) => ['needs', 'known', 'owed', 'living', 'catchup', 'starter'].includes(x.tier)).map((x: Loose) => [x.id, x.tier, x.want, x.funded])
const stepFunded = (plan: Loose, tier: Loose) => plan.alloc.parts.filter((x: Loose) => x.tier === tier).reduce((s: Loose, x: Loose) => s + x.funded, 0)
test('INTENT-1', 'an intent leaves needs, known costs, what is owed, lifestyle, catch-ups and the starter safety net as they are; it is recorded and hashed', () => {
  const p = intentBase()
  const none = quick(p)
  for (const intent of ['save', 'goal', 'debt']) {
    const x = quick(withIntent(p, intent))
    ok(stable(before(x)) === stable(before(none)), `${intent}: the parts before the shared money changed`)
    ok(x.meta.intent === intent, `${intent}: plan.meta.intent is ${x.meta.intent}`)
    ok(x.meta.inputHash !== none.meta.inputHash, `${intent}: the intent is not part of the input hash`)
    invariants(x, `intent ${intent}`)
  }
  ok(none.meta.intent === null, 'no intent (Blank): plan.meta.intent is null')
  ok(stable(quick(withIntent(p, null)).alloc) === stable(none.alloc), 'no intent: the default order')
})
test('INTENT-2', 'Save more puts the fuller safety net before goals; Plan a big goal puts the chosen goal first; Get out of debt puts extra debt payments first', () => {
  const p = intentBase()
  const none = quick(p)
  const save = quick(withIntent(p, 'save'))
  ok(stepFunded(save, 'reserve') >= stepFunded(none, 'reserve') && stepFunded(save, 'reserve') > 0, 'save: the fuller safety net gets money first')
  ok(save.alloc.parts.findIndex((x: Loose) => x.tier === 'reserve') < save.alloc.parts.findIndex((x: Loose) => x.tier === 'goals'), 'save: the safety net comes before goals')
  const goal = quick(withIntent(p, 'goal', { intentGoal: 'car' }))
  const car: Loose = goal.alloc.lines.find((l: Loose) => l.id === 'car')
  ok(car.funded === car.want && goal.meta.intentGoal === 'car', `goal: the chosen goal is funded first and recorded (${car.funded} of ${car.want}, ${goal.meta.intentGoal})`)
  ok(goal.alloc.parts.findIndex((x: Loose) => x.tier === 'goals') < goal.alloc.parts.findIndex((x: Loose) => x.tier === 'reserve'), 'goal: goals come before the fuller safety net')
  ok(quick(withIntent(p, 'goal')).alloc.lines.find((l: Loose) => l.id === 'trip').funded === quick(withIntent(p, 'goal')).alloc.lines.find((l: Loose) => l.id === 'trip').want, 'goal with no goal named: the first goal by priority')
  const debt = quick(withIntent(p, 'debt'))
  const extra = debt.alloc.lines.find((l: Loose) => l.kind === 'debt_extra')
  ok(!none.alloc.lines.some((l: Loose) => l.kind === 'debt_extra' && l.funded > 0), 'no intent: a cheap bank debt takes no extra (it is not costly)')
  ok(extra && extra.funded > 0 && extra.ref === 'loan', 'debt: extra payments go to the bank debt')
  ok(debt.alloc.parts.findIndex((x: Loose) => x.tier === 'costly') < debt.alloc.parts.findIndex((x: Loose) => x.tier === 'reserve'), 'debt: extra debt payments come before the fuller safety net')
})
// D42 "% known": the share of this month's money as lived (income and the costs carried) the person gave; plan outputs
// are not counted; each line at most 40% of the total; a missing part at its category estimate; none is a known zero.
const est = (id: Loose, cat: Loose, amt: Loose): Loose => ({ id, cat, value: E(amt), cadence: monthly(), prov: { source: 'benchmark', status: 'estimate', at: '2026-12-01' } })
const closedOf = (p0: Loose) => { let p = p0; for (let i = 0; i < 6; i++) { const open = quick(p).questions.filter((q: Loose) => q.id !== 'debts.rank'); if (!open.length) break; p = { ...p, answered: [...p.answered, ...open.map((q: Loose) => q.id)], goals: (p.goals ?? []).map((g: Loose): Loose => ({ ...g, indexed: false })) } } return p }
test('D42-1', '"% known": nothing to measure gives no number; every amount given and nothing open is 100; plan outputs are not counted', () => {
  const empty = quick({ id: 'e', country: 'EG', planCur: 'EGP', incomes: [], accounts: [] })
  ok(empty.quality.knownPercent === null && empty.quality.known.total === 0, `nothing entered: no number (${empty.quality.knownPercent})`)
  const closed = quick(closedOf(intentBase()))
  ok(closed.questions.length === 0, `a closed profile has no open question (${closed.questions.map((q: Loose) => q.id)})`)
  ok(closed.quality.knownPercent === 100, `every amount from the person and nothing open is 100 (${closed.quality.knownPercent})`)
  ok(!closed.quality.known.lines.some((l: Loose) => ['goal', 'reserve', 'longterm', 'debt_extra', 'debt_flex'].includes(l.kind)), 'goals, the safety net and extra payments are not lines of "% known"')
  ok(closed.quality.known.lines.some((l: Loose) => l.kind === 'income') && closed.quality.known.lines.some((l: Loose) => l.kind === 'debt_min'), 'income and the debt payment are')
})
test('D42-2', '"% known": an estimate or a missing part is unknown, sized at its category estimate; one line weighs at most 40%; floor; none is a known zero', () => {
  const p = closedOf(intentBase())
  const withEst: Loose = quick({ ...p, spend: [...p.spend, est('util', 'utilities.electricity', 900)] })
  ok(withEst.quality.knownPercent < 100 && withEst.quality.known.lines.find((l: Loose) => l.id === 'util')?.known === false, `an estimated line is unknown (${withEst.quality.knownPercent})`)
  const k = withEst.quality.known
  ok(withEst.quality.knownPercent === Math.floor((100 * k.known) / k.total), `floor(100 x known / total): ${k.known} / ${k.total}`)
  const huge: Loose = quick({ ...p, spend: [...p.spend, est('big', 'household.clothing', 900000)] })
  const big = huge.quality.known.lines.find((l: Loose) => l.id === 'big')
  ok(big && big.weight === Math.round(0.4 * huge.quality.known.uncapped) && huge.quality.knownPercent > Math.floor((100 * huge.quality.known.known) / huge.quality.known.uncapped), `one large line weighs at most 40% of the total (${huge.quality.knownPercent}%, weight ${big?.weight} of ${huge.quality.known.uncapped})`)
  const noHousing = quick({ ...p, housing: undefined, answered: p.answered.filter((x: Loose) => !x.startsWith('housing')) })
  const missing = noHousing.quality.known.lines.find((l: Loose) => l.missing === 'housing')
  ok(missing && missing.known === false && missing.weight === Math.round(noHousing.n.incomeBasis * 0.25), `a missing home is unknown at its category estimate (${JSON.stringify(missing)})`)
  ok(!quick(p).quality.known.lines.some((l: Loose) => l.missing), 'a part closed with "none" carries no weight')
})
test('D43', 'money someone owes you: an "owed to you" record, never spending or income; its expected repayment is in the dated ledger on its date only; it does not close savings', () => {
  const p = intentBase()
  const lent = { ...p, answered: p.answered.filter((x: Loose) => x !== 'savings.any'), accounts: [...p.accounts, { id: 'ahmed', label: 'Ahmed', type: 'receivable', role: 'store', balance: E(2000), expectedBy: '2027-01-10', prov: conf }] }
  const pl = quick(lent)
  ok(pl.alloc.income === quick(p).alloc.income, 'not income in the month')
  ok(!pl.alloc.lines.some((l: Loose) => l.label === 'Ahmed'), 'not a spending line')
  const back = pl.cashflow.periods.find((x: Loose) => (x.repayments ?? []).some((r: Loose) => r.label.startsWith('Ahmed')))
  ok(back && back.start === '2027-01-10' && back.income === 0 && back.repaid === 200000, `the repayment arrives on its date as money coming back, not income: ${JSON.stringify(back && { start: back.start, income: back.income, repaid: back.repaid })}`)
  ok(pl.questions.some((q: Loose) => q.id === 'savings.any'), 'money owed to you is not savings: "do you have money put aside?" is still asked')
  ok(!quick({ ...lent, accounts: lent.accounts.map((a: Loose) => (a.id === 'ahmed' ? { ...a, expectedBy: undefined } : a)) }).cashflow.periods.some((x: Loose) => (x.repayments ?? []).length), 'no date: nothing in the ledger')
})
test('D44', 'the smartest order: legal risk first, then the highest effective rate; proposed beside the other order with interest and dates; pre-filled when money is short, applied only on a tap', () => {
  const p = intentBase()
  const two = { ...p, debts: [...p.debts, { id: 'shop', label: 'Shop instalment', creditor: 'Shop', kind: 'installment', value: E(9000), payment: E(1500), remaining: 6, cadence: monthly(10), consequence: 'legal', prov: conf }, { id: 'card', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(20000), payment: E(1500), apr: 30, cadence: monthly(12), consequence: 'standard', prov: conf }], answered: [...p.answered, 'debts.more:3', 'debt.security:card', 'debt.security:shop'] }
  const pl = quick(two)
  ok(stable(pl.debts.proposedOrder) === stable(['shop', 'card', 'loan']), `proposed order: ${pl.debts.proposedOrder}`)
  ok(pl.debts.avalanche && pl.debts.snowball && Number.isFinite(pl.debts.avalanche.totalInterest) && pl.debts.avalanche.debts.every((d: Loose) => 'months' in d), 'with its total interest and the other order beside it')
  const short = quick({ ...two, incomes: [{ ...two.incomes[0], value: E(11000) }] })
  ok(short.alloc.rankNeeded && stable(short.alloc.suggestedOrder) === stable(short.alloc.owed.map((o: Loose) => o.id).sort((a: Loose, b: Loose) => ['shop', 'card', 'loan'].indexOf(a) - ['shop', 'card', 'loan'].indexOf(b))), `money short: the proposed order is offered (${short.alloc.suggestedOrder})`)
  ok(short.alloc.undistributed > 0, 'and not applied until the person confirms it')
  ok(!/\bloans?\b/i.test(JSON.stringify(pl.questions.map((q: Loose) => [q.ask, q.why, q.fields]))), 'no question says "loan"')
})
// D45, D46 and counting a card once.
test('D45', 'a card purchase is spending in its month and adds to what is owed; interest is spending and adds to it; "charged to cards, not paid yet" is reported', () => {
  const p = intentBase()
  const c = { ...p, cards: [{ id: 'cc', label: 'Visa', type: 'credit', limit: E(30000), balance: E(5000), paysInFull: 'no', payment: E(1000), apr: 24, dueDay: 12, prov: conf }], spend: p.spend.map((x: Loose) => (x.id === 'out' ? { ...x, paidBy: 'cc' } : x)), answered: [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2'] }
  const pl: Loose = quick(c)
  const k = pl.cards[0]
  ok(pl.alloc.lines.find((l: Loose) => l.id === 'out').want === 150000, 'the purchase stays a spending line of its month')
  ok(k.months[0].balance === 500000 + k.months[0].interest - k.months[0].payment + 150000, 'it adds to what is owed, with the interest')
  ok(pl.charged && pl.charged.notPaid === 150000 + k.interestMonthly && pl.charged.interest === k.interestMonthly, `charged to cards, not paid yet: ${JSON.stringify(pl.charged)}`)
  const debtLines = pl.alloc.lines.filter((l: Loose) => l.kind === 'debt_min' && l.ref === 'cc')
  ok(debtLines.length === 1 && debtLines[0].want === 100000, 'the card line pays down the balance carried, never the month\'s purchases again')
})
test('D46', 'a cash advance or wallet top-up on a credit card lowers the available limit and adds to what is owed; it is not spending; its fee is', () => {
  const p = intentBase()
  const card = { id: 'cc', label: 'Visa', type: 'credit', limit: E(30000), balance: E(5000), paysInFull: 'no', payment: E(1000), apr: 24, dueDay: 12, prov: conf }
  const base0 = quick({ ...p, cards: [card], answered: [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2'] })
  const adv = quick({ ...p, cards: [{ ...card, advances: [{ amount: E(3000), fee: E(90), kind: 'atm' }] }], answered: [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2'] })
  ok(adv.cards[0].balance === base0.cards[0].balance + 309000 && adv.cards[0].available === base0.cards[0].available - 309000, 'owed and available move by the advance and its fee')
  ok(adv.alloc.lines.reduce((s: Loose, l: Loose) => s + l.want, 0) === base0.alloc.lines.reduce((s: Loose, l: Loose) => s + l.want, 0), 'the advance is not spending in the month\'s lines')
  ok(adv.charged.fees === 9000 && adv.charged.spending === base0.charged.spending && adv.charged.notPaid === adv.charged.spending + adv.charged.interest + 9000, `its fee is spending, charged to the card: ${JSON.stringify(adv.charged)}`)
})
test('ONCE', 'an instalment or BNPL plan is counted once: one payment line, no spending line for the same thing', () => {
  const p = intentBase()
  const pl = quick({ ...p, debts: [...p.debts, { id: 'bnpl', label: 'Phone (valU)', creditor: 'valU', kind: 'installment', value: E(6000), payment: E(1000), remaining: 6, cadence: monthly(3), consequence: 'standard', prov: conf }], answered: [...p.answered, 'debts.more:2', 'debt.security:bnpl'] })
  ok(pl.alloc.lines.filter((l: Loose) => l.ref === 'bnpl' || l.id.startsWith('bnpl')).length === 1, 'one line for the plan')
  ok(pl.cashflow.periods.flatMap((x: Loose) => x.due).filter((d: Loose) => d.label.startsWith('Phone (valU)') && d.date.slice(0, 7) === '2026-12').length === 1, 'paid once in the month')
})
test('PAYDAY', 'a monthly pay with the next payday the app snapped to a working day: that occurrence is on the snapped date, later months on their day', () => {
  const p = intentBase()
  p.incomes = [{ ...p.incomes[0], cadence: { type: 'monthly', day: 25, next: '2026-12-24' } }]
  const pays = quick(p).cashflow.periods.filter((x: Loose) => x.income > 0).map((x: Loose) => x.start)
  ok(pays[0] === '2026-12-24' && pays.includes('2027-01-25'), `paydays: ${pays.slice(0, 3)}`)
  ok(quick({ ...p, incomes: [{ ...p.incomes[0], cadence: { type: 'monthly', day: 25, next: 'soon' } }] }).warnings.some((w: Loose) => w.id === p.incomes[0].id), 'a next payday that is not a date is reported')
})
test('C-INCOME', 'with no income known, the first question is income: nothing else can be sized without it', () => {
  const q = quick({ id: 'c', country: 'EG', planCur: 'EGP', incomes: [], accounts: [] }).questions
  ok(q[0]?.id === 'income.any', `first question: ${q[0]?.id}`)
})

// "I'm not sure, estimate it for me" puts Buddgy's estimate into the plan (engine/policy.js estimateFor): a share of the
// person's own usual income, by household size, from the country's survey shares; a fixed figure only with no income.
const { estimateFor } = await imp('./engine/policy.js')
const estBase = (extra: Loose = {}): Loose => ({ ...base(), answered: base().answered.filter((x: Loose) => !['food.groceries', 'health.any'].includes(x)), ...extra })
test('EST-1', 'Buddgy\'s estimate is deterministic, from the person\'s own income and household; a fixed default only with no income; none where nothing supports one', () => {
  const p = estBase()
  const plan = quick(p)
  const food = plan.questions.find((x: Loose) => x.id === 'food.groceries')
  const e = estimateFor(food, p, plan)
  ok(stable(e) === stable(estimateFor(food, structuredClone(p), quick(structuredClone(p)))), 'same inputs, same estimate')
  // 20,000 x 34.4% of spending x 36,700/44,200 spent of income x (1 / 2.1 for one adult against two adults and two children)
  ok(e.value.cur === 'EGP' && e.value.amt === 2700 && e.minor === 270000 && e.basis.by === 'share' && e.basis.size === 1 && e.basis.pct === 14, `food for one adult on 20,000: ${JSON.stringify(e)}`)
  const four = estBase({ household: { adults: 2, children: [{}, {}] } })
  ok(estimateFor(food, four, quick(four)).value.amt === 5700, 'a household of four: the survey share itself')
  const none = estBase({ incomes: [] })
  const z = estimateFor(quick(none).questions.find((x: Loose) => x.id === 'food.groceries'), none, quick(none))
  ok(z.basis.by === 'fixed' && z.value.amt === 2000 && z.value.cur === 'EGP', `no income: the fixed figure for the country, scaled to the household (${JSON.stringify(z)})`)
  const de = estBase({ country: 'DE', planCur: 'EUR', incomes: [{ ...base().incomes[0], value: { amt: 2600, cur: 'EUR' } }], accounts: [{ ...base().accounts[0], balance: { amt: 500, cur: 'EUR' } }] })
  ok(estimateFor(quick(de).questions.find((x: Loose) => x.id === 'food.groceries'), de, quick(de)) === null, 'no survey shares held for the country: no estimate')
  for (const id of ['debt.balance:d', 'income.low:inc', 'estimate.confirm:x', 'housing.cost', 'stock.any']) ok(estimateFor({ id, fields: [] }, p, plan) === null, `${id}: no estimate`)
  ok(POLICY_BASIS.estimates && POLICY_BASIS.equivalence, 'each estimate figure says where it comes from')
})
const { proposed } = await imp('./engine/debts.js')
const { occurrences } = await imp('./engine/schedule.js')
const oneDebt = (over: Loose = {}): Loose => ({ id: 'd.c', label: 'Card', creditor: 'Bank', kind: 'credit_card', value: E(50000), payment: E(2000), cadence: monthly(5), apr: 15, rateType: 'reducing', consequence: 'standard', prov: conf, ...over })
test('QA1-1', 'a debt paid at its minimum clears in the month its last payment covers the interest, so date and months agree with the payoff run', () => {
  const p = base(); p.incomes[0].value = E(2000); p.debts = [oneDebt()]
  const d = quick(p).debts.perDebt[0]
  ok(d.months === 31 && d.date === '2029-07-01' && d.interest === 1032655, `50,000 at 15% paying 2,000: ${d.months} months, ${d.date}, interest ${d.interest} (hand: 31, 2029-07-01, 1,032,655)`)
})
test('QA1-1b', 'a debt row gives its date, months and interest from one run (the roll-forward), never the date of one run and the interest of another', () => {
  const p = base(); p.incomes[0].value = E(20000)
  p.debts = [oneDebt(), oneDebt({ id: 'd.l', label: 'Loan', kind: 'bank_loan', value: E(12000), payment: E(1500), apr: 22 })]
  const pl = quick(p)
  for (const d of pl.debts.perDebt) {
    const proj = pl.projection.debts.find((x: Loose) => x.id === d.id)
    ok(d.date === proj.date, `${d.label}: row date is the roll-forward's`)
    if (d.date && !d.beyondProjection) ok(d.interest === proj.interest && d.interest > 0 && d.interest <= Math.round(d.balance * (d.apr / 1200) * d.months), `${d.label}: interest ${d.interest} is the roll-forward's over ${d.months} months`)
  }
})
const carried = (spend: Loose = 1700) => {
  const p = base()
  p.cards = [{ id: 'cc', label: 'Visa', type: 'credit', limit: E(60000), balance: E(45000), paysInFull: 'no', payment: E(2250), apr: 36, dueDay: 12, prov: conf }]
  p.spend = spend ? [{ id: 'sp.x', cat: 'food.eating_out', value: E(spend), cadence: monthly(), paidBy: 'cc', prov: conf }] : []
  p.answered = [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2']
  return p
}
test('QA1-2', 'a carried card that its own spending outgrows never clears, so it prints no total interest (D40)', () => {
  const d = quick(carried()).debts.perDebt.find((x: Loose) => x.id === 'cc')
  ok(d.never === true && d.months === null && d.interest === null && d.date === null, `carried card: never ${d.never}, months ${d.months}, interest ${d.interest}`)
  const free = quick(carried(0)).debts.perDebt.find((x: Loose) => x.id === 'cc')
  ok(free.never === false && free.months > 0 && free.interest > 0, 'the same card with nothing put on it clears and has an interest total')
})
test('QA1-3', '"% known" is never 100 while income is still to be asked (D42), and QA1-13: a debt payment still to be asked weighs too', () => {
  const p = base(); p.incomes = []; p.housing = { status: 'rent' }; p.spend = [{ id: 'rent', cat: 'housing.rent', value: E(5000), cadence: monthly(1), prov: conf }]
  const k = quick(p).quality.known
  ok(k.percent !== null && k.percent < 100 && k.lines.some((l: Loose) => l.missing === 'income' && !l.known), `rent typed, income unknown: ${k.percent}% known`)
  ok(quick(base()).quality.knownPercent === 100, 'with income given and nothing missing it is still 100')
  const d = base(); d.debts = [{ id: 'd', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(9000), consequence: 'standard', prov: conf }]
  const kd = quick(d).quality.known
  ok(kd.lines.some((l: Loose) => l.missing === 'debts') && kd.percent < 100, `a debt with no payment asked: ${kd.percent}% known`)
})
test('QA1-5', 'D45: what goes on a carried card is spending that asks no cash of this month (the card payment is the cash); a pays-in-full card and a card with no payment keep their old behaviour', () => {
  const on: Loose = quick(carried()); const off: Loose = quick(carried(0))
  const l: Loose = on.alloc.lines.find((x: Loose) => x.id === 'sp.x')
  ok(l.want === 170000 && l.funded === 0 && l.unfunded === 0 && l.onCard === 'cc', `charged line: want ${l.want}, funded ${l.funded}, on card ${l.onCard}`)
  ok(on.alloc.free === off.alloc.free && on.alloc.lines.find((x: Loose) => x.id === 'cc#min').funded === off.alloc.lines.find((x: Loose) => x.id === 'cc#min').funded, 'free money and the card payment are the same with or without the charge')
  ok(on.quality.known.lines.some((x: Loose) => x.id === 'sp.x' && x.amount === 170000), 'it is still a spending line in "% known"')
  const full = carried(); full.cards[0] = { ...full.cards[0], paysInFull: 'yes' }
  ok(quick(full).alloc.lines.find((x: Loose) => x.id === 'sp.x').funded === 170000, 'pays in full: the purchase is funded once, as before')
  const nopay = carried(); delete nopay.cards[0].payment
  ok(quick(nopay).alloc.lines.find((x: Loose) => x.id === 'sp.x').funded === 170000, 'no card payment known: the charge stays a cash cost, nothing vanishes')
})
test('QA1-6', 'a monthly pay with a given next pay date has no pay in an earlier month (Samir: 1 Jan, not also 1 Dec)', () => {
  ok(stable(occurrences({ type: 'monthly', day: 1, next: '2027-01-01' }, '2026-12-01', '2027-03-01')) === stable(['2027-01-01', '2027-02-01']), 'pay from 1 Jan on')
  ok(stable(occurrences({ type: 'monthly', day: 27, next: '2026-12-24' }, '2026-12-01', '2027-02-01')) === stable(['2026-12-24', '2027-01-27']), 'the snapped date is used in its own month, the day after')
})
test('QA1-10', 'D44 order: a debt with a known rate is ranked by rate; one with no rate yet comes after the known ones, never ahead of a 22% debt', () => {
  const ds = [{ id: 'a', effApr: 15 }, { id: 'b', aprUnknown: true }, { id: 'c', effApr: 22 }, { id: 'd', effApr: 10, legalRisk: true }]
  ok(ds.sort(proposed).map((x) => x.id).join('') === 'dcab', ds.map((x) => x.id).join(''))
})
test('QA1-11', 'money in the base currency counted in a foreign plan currency uses the bank\'s sell rate coming in and buy rate going out: EGP 32,000 in USD is 587.48', () => {
  const inn = convert({ amt: 32000, cur: 'EGP' }, SNAPSHOT, 'USD', 'in'); const out = convert({ amt: 32000, cur: 'EGP' }, SNAPSHOT, 'USD', 'out')
  ok(inn.minor === Math.round((32000 / SNAPSHOT.fx.USD.sell) * 100) && out.minor === Math.round((32000 / SNAPSHOT.fx.USD.buy) * 100), `in ${inn.minor}, out ${out.minor}`)
  ok(convert({ amt: 100, cur: 'USD' }, SNAPSHOT, 'EGP', 'in').minor === Math.round(100 * SNAPSHOT.fx.USD.buy * 100), 'the old direction is unchanged')
})
test('QA1-16', 'with income not yet asked the status stays needs_info, never a shortfall (an answer could cover the rent)', () => {
  const p = base(); p.incomes = []; p.housing = { status: 'rent' }; p.spend = [{ id: 'rent', cat: 'housing.rent', value: E(5000), cadence: monthly(1), prov: conf }]
  const pl = quick(p)
  ok(pl.status === 'needs_info' && pl.verdict.covered === null && pl.verdict.shortBy === null, `status ${pl.status}`)
  ok(quick({ ...p, answered: [...p.answered, 'income.any'] }).status === 'shortfall', 'once income is answered as none, the rent is a real shortfall')
})
test('QA2-9', 'a plan with nothing in it says so (verdict.empty) and offers no income what-ifs', () => {
  const pl = buildPlan({ ...base(), incomes: [], accounts: [], answered: [] }, SNAPSHOT, { options: false })
  ok(pl.verdict.empty === true && pl.sensitivity.length === 0, 'empty plan')
  ok(quick(base()).verdict.empty === false, 'a plan with income is not empty')
})
test('QA2-10', 'a required payment the plan does not fund is marked short in the dated ledger, so "pay this" never contradicts a step that funds none of it', () => {
  const p = base(); p.incomes[0].value = E(1000); p.debts = [oneDebt({ payment: E(2000), kind: 'bank_loan' })]
  const pl = quick(p)
  const due = pl.cashflow.periods.flatMap((x: Loose) => x.due).find((e: Loose) => e.label === 'Card payment')
  ok(due && due.short > 0 && due.short <= due.amount, `payment ${due?.amount}, short ${due?.short}`)
  const q = base(); q.debts = [oneDebt({ payment: E(2000), kind: 'bank_loan' })]
  ok(!quick(q).cashflow.periods.flatMap((x: Loose) => x.due).find((e: Loose) => e.label === 'Card payment').short, 'a funded payment has no short')
})
test('QA7-R3', 'review: household and utilities are not "needed" for ever when no question can close them', () => {
  const fam = quick({ ...base(), household: undefined, housing: { status: 'family' } }).quality.checklist
  // B2: the household's size is now asked, so the household part carries that open question; it is never "needed".
  const st = (id: Loose) => fam.find((d: Loose) => d.id === id).status
  ok(st('household') === 'question' && st('utilities') === 'nothing', fam.map((d: Loose) => `${d.id}:${d.status}`).join(' '))
})
test('QA1-6b', 'a pay dated today has arrived: it is in the balance, not an income still to come', () => {
  const p = base(); p.incomes[0].cadence = monthly(1)
  const pl = quick(p)
  ok(pl.cashflow.periods[0].start === '2026-12-01' && pl.cashflow.periods[0].income === 0 && pl.cashflow.periods.some((x: Loose) => x.start === '2027-01-01' && x.income > 0), `first period income ${pl.cashflow.periods[0].income}`)
})
test('BUD-130', 'a quarterly cost with no due date inside the look-ahead is left out and said so, never planned with no date (web crash, Dec 9)', () => {
  const quarterly = (anchor: Loose): Loose => ({ id: 'sp.club', cat: 'subscriptions.item', label: 'Club', value: E(900), cadence: { type: 'quarterly', anchor }, prov: conf })
  // Starts more than the 13-month look-ahead out; dates so old that the quarterly cap (400) never reaches today.
  for (const anchor of ['2028-06-15', '1900-01-01']) {
    const p = base(); p.spend = [quarterly(anchor)]
    const pl = quick(p, { asOf: '2026-12-01' })
    ok(!pl.n.irregular.some((x: Loose) => x.id === 'sp.club') && pl.n.irregular.every((x: Loose) => typeof x.due === 'string'), `${anchor}: not a known cost with no date`)
    const w = pl.warnings.find((x: Loose) => x.id === 'sp.club')
    ok(w?.code === 'not_due_yet' && w.drops === false, `${anchor}: said so, without holding money out (${w?.code})`)
  }
  // Inside the look-ahead it is still a known cost on its first date.
  const p = base(); p.spend = [quarterly('2027-06-15')]
  const pl = quick(p, { asOf: '2026-12-01' })
  ok(pl.n.irregular.find((x: Loose) => x.id === 'sp.club')?.due === '2027-06-15' && !pl.warnings.some((x: Loose) => x.code === 'not_due_yet'), 'due on its start date')
})
test('BUD-130b', 'the look-ahead edge, a past quarterly start, a far yearly date, and a plan made only of such costs', () => {
  const quarterly = (anchor: Loose): Loose => ({ id: 'sp.club', cat: 'subscriptions.item', label: 'Club', value: E(900), cadence: { type: 'quarterly', anchor }, prov: conf })
  const at = (spend: Loose) => { const p = base(); p.spend = [spend]; return quick(p, { asOf: '2026-12-01' }) }
  // The look-ahead runs 13 months from the plan date and its last day is excluded: 2027-12-31 is in, 2028-01-01 is out.
  ok(at(quarterly('2027-12-31')).n.irregular.find((x: Loose) => x.id === 'sp.club')?.due === '2027-12-31', 'last day inside the look-ahead')
  const edge = at(quarterly('2028-01-01'))
  const w = edge.warnings.find((x: Loose) => x.id === 'sp.club')
  ok(!edge.n.irregular.some((x: Loose) => x.id === 'sp.club') && w?.code === 'not_due_yet' && String(w.detail).includes('2028-01-01'), `first day after the look-ahead is left out and names it (${w?.detail})`)
  // A quarterly cost that started years ago is due on its next quarter, not left out.
  ok(at(quarterly('2020-02-15')).n.irregular.find((x: Loose) => x.id === 'sp.club')?.due === '2027-02-15', 'past start: next quarter')
  // A yearly bill whose next date is far out is looked for from that date, so it always has one.
  const yearly = at({ id: 'sp.ins', cat: 'subscriptions.item', label: 'Insurance', value: E(6000), cadence: { type: 'annual', month: 3, day: 1, next: '2029-03-01' }, prov: conf })
  ok(yearly.n.irregular.find((x: Loose) => x.id === 'sp.ins')?.due === '2029-03-01' && !yearly.warnings.some((x: Loose) => x.code === 'not_due_yet'), 'far yearly date kept')
  // A plan whose only cost is left out this way still builds, holds nothing back for it and keeps every invariant.
  invariants(edge, 'BUD-130b')
  ok(!edge.alloc.lines.some((l: Loose) => l.id === 'sp.club'), 'nothing is set aside for a cost left out')
})
