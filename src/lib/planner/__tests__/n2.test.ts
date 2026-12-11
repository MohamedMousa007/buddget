import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }



const E = (amt: Loose, cur: Loose = 'EUR'): Loose => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })


const TEXT_KEYS = new Set(['text', 'ask', 'why', 'detail', 'what', 'reason', 'note', 'template', 'title', 'label', 'basisNote', 'help'])


  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const money = await imp('./engine/money.js')
  const quick = (p: Loose, opts: Loose = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra: Loose = {}): Loose => ({
    id: 'n', country: 'DE', planCur: 'EUR', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(2000), cadence: monthly(28), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(300), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(700), cadence: monthly(1), prov: conf }],
    answered: ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any'],
    ...extra,
  })
  const shuffled = (p: Loose, seed: Loose) => {
    let s = seed
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
    const out = structuredClone(p)
    for (const k of Object.keys(out)) if (Array.isArray(out[k])) { const a = out[k]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } }
    return out
  }

  test('N2-1', 'a plan and its hash do not depend on the order of any array, removed records with the same id included', async () => {
    const p = person({ rejected: [{ id: 'debts.x.0', quote: null, at: null, removedBy: 'q:a' }, { id: 'debts.x.0', quote: null, at: null, removedBy: 'q:b' }, { id: 'debts.x.0', quote: 'w', at: null }, { id: 'c1', quote: 'z' }] })
    const a = quick(p)
    for (let k = 1; k <= 30; k++) { const b = quick(shuffled(p, k)); ok(b.meta.inputHash === a.meta.inputHash && money.stable(b) === money.stable(a), `shuffle ${k}`) }
  })

  test('N2-3', 'a debt the payment never clears prints no interest total', async () => {
    const p = person({ incomes: [{ id: 'inc', label: 'Pay', value: E(730), cadence: monthly(28), net: true, stability: 'fixed', prov: conf }], cards: [{ id: 'cc', label: 'Card', type: 'credit', balance: E(2700), apr: 25, payment: E(20), cadence: monthly(5), consequence: 'standard', prov: conf }] })
    const d = quick(p).debts.perDebt.find((x: Loose) => x.id === 'cc')
    ok(d.never === true && d.interest === null, `never ${d.never}, interest ${d.interest}`)
  })

  test('N2-10', 'with no income, the money runs out sooner when lifestyle as lived is counted; the date says which version', async () => {
    const p = person({ incomes: [], answered: [...person().answered, 'income.any'], accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(6000), prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(700), cadence: monthly(1), prov: conf }, { id: 'fun', cat: 'food.eating_out', value: E(800), cadence: monthly(), prov: conf }] })
    const cf = quick(p).cashflow
    ok(cf.runsOutBasis === 'current' && cf.runsOutOn && cf.runsOutOn < '2027-04-15', `runs out ${cf.runsOutOn} (${cf.runsOutBasis})`)
  })

  test('N2-12', 'a cash gap says what would close it from the person\'s own savings', async () => {
    const p = person({ accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(100), prov: conf }, { id: 'sav', label: 'Savings', type: 'savings', role: 'savings', balance: E(5000), prov: conf }], goals: [{ id: 'g', label: 'Car', target: E(9000), saved: E(5000), heldIn: 'sav', deadline: '2028-01-01', prov: conf }] })
    const plan = quick(p)
    const c = plan.cashflow.closeGap
    ok(plan.cashflow.timingGap > 0 && c && c.accountId === 'sav' && c.amount >= plan.cashflow.timingGap && c.goalId === 'g' && typeof c.weeks === 'number' && /would cover it/.test(c.text), JSON.stringify(c))
  })
  const three = (extra: Loose = {}, rent: Loose = 700) => person({
    incomes: [
      { id: 'shop', label: 'Shop', value: E(2100), low: E(1000), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'day', label: 'Day work', value: E(1500), low: E(0), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'pen', label: 'Pension', value: E(1000), cadence: monthly(28), net: true, stability: 'fixed', prov: conf },
    ],
    accounts: [{ id: 'acc', label: 'Giro', type: 'bank', role: 'spending', balance: E(3000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(rent), cadence: monthly(1), prov: conf }],
    ...extra,
  })
  const together = (p: Loose, v: Loose): Loose => ({ ...p, household: { ...p.household, slowTogether: v }, answered: [...p.answered, 'income.slowTogether'] })

  test('D39-2', 'covered in a usual month but short on needs in the lean month never reads "covered"', async () => {
    const plan = quick(together(three({}, 2500), 'yes'))
    const l = plan.verdict.lean
    ok(plan.status === 'timing_gap' && plan.verdict.covered !== true, `status ${plan.status}, covered ${plan.verdict.covered}`)
    ok(l && l.income === 200000 && l.basis === 'all_slow' && l.shortOnNeeds === 50000 && l.holdBack === 50000 && l.holdBackPossible === true, JSON.stringify(l))
    ok(/^Covered in a usual month\. In a slow month you would be short by .+ on what you need\./.test(l.text) && l.strings?.key, l.text)
    ok(plan.cashflow.lean && plan.cashflow.lean.amount > 0 && typeof plan.cashflow.lean.firstGapDate === 'string' && plan.cashflow.lean.strings?.key, JSON.stringify(plan.cashflow.lean))
    const ok2 = quick(together(three({}, 700), 'yes'))
    ok(ok2.status === 'ok' && ok2.verdict.covered === true && ok2.verdict.lean.shortOnNeeds === 0, 'needs paid in the lean month too: covered')
  })

  test('D39-3', 'a usual month already short is a shortfall sized on the usual month, with the lean figure second and no hold-back', async () => {
    const plan = quick(together(three({}, 5000), 'yes'))
    ok(plan.status === 'shortfall' && plan.verdict.shortBy === 40000, `status ${plan.status} short ${plan.verdict.shortBy}`)
    ok(plan.verdict.lean && plan.verdict.lean.income === 200000 && plan.verdict.lean.holdBack === null && !/aside/i.test(plan.verdict.lean.text), JSON.stringify(plan.verdict.lean))
  })

  test('D39-4', 'a seasonal income and a day-work income follow the same approach as any two varying incomes', async () => {
    const byMonth = [800, 800, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 800]
    const p = person({ incomes: [
      { id: 'farm', label: 'Farm', value: E(1100), byMonth, cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'day', label: 'Day work', value: E(900), low: E(300), cadence: monthly(28), net: true, stability: 'variable', prov: conf },
    ] })
    const a = quick(p)
    ok(a.alloc.income === 110000 + 90000, `usual ${a.alloc.income}`)
    ok(a.questions.some((q: Loose) => q.id === 'income.slowTogether'), 'asked')
    ok(a.n.lean.basis === 'all_slow' && a.n.lean.income === 80000 + 30000, JSON.stringify(a.n.lean))
    ok(quick(together(p, 'no')).n.lean.income === 200000 - 60000, 'one slow: the biggest single drop (day work, 600)')
  })

  test('D39-5', 'month-by-month figures for every varying income: the lowest household month', async () => {
    const p = person({ incomes: [
      { id: 'a', label: 'Stall', value: E(1000), byMonth: [500, 1000, 1000, 1500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000], cadence: monthly(28), net: true, stability: 'variable', prov: conf },
      { id: 'b', label: 'Tutoring', value: E(1000), byMonth: [1500, 1000, 1000, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000], cadence: monthly(28), net: true, stability: 'variable', prov: conf },
    ] })
    const a = quick(p)
    ok(a.n.lean.basis === 'household_low' && a.n.lean.income === 200000 && !a.questions.some((q: Loose) => q.id === 'income.slowTogether'), JSON.stringify(a.n.lean))
  })

  test('D39-6', 'one varying income: its slow month; no slow figure: the labelled 80% and needs information; a zero from no records is asked', async () => {
    const one = person({ incomes: [{ id: 'inc', label: 'Pay', value: E(2000), low: E(1200), cadence: monthly(28), net: true, stability: 'variable', prov: conf }] })
    const a = quick(one)
    ok(a.alloc.income === 200000 && a.n.lean.income === 120000 && a.n.lean.basis === 'one_slow' && !a.questions.some((q: Loose) => q.id === 'income.slowTogether'), JSON.stringify(a.n.lean))
    const none = { ...one, incomes: [{ ...one.incomes[0], low: undefined }] }
    const b = quick(none)
    ok(b.alloc.income === 200000 && b.n.lean.income === 160000 && b.n.lean.fallback === true && /80%/.test(b.n.lean.label) && b.status === 'needs_info', JSON.stringify(b.n.lean))
    const guess = quick({ ...none, spend: [{ id: 'r', cat: 'housing.rent', value: E(1800), cadence: monthly(1), prov: conf }] })
    ok(guess.status === 'needs_info' && guess.verdict.covered === null, `a lean month on a guessed slow figure never says not covered: ${guess.verdict.covered}`)
    ok(!b.questions.find((q: Loose) => q.id === 'income.low:inc').why.includes('built on') && b.questions.find((q: Loose) => q.id === 'income.low:inc').stake === 40000, 'the slow-month question says what it is for and what it moves')
    const zero = { ...one, incomes: [{ ...one.incomes[0], low: undefined, observedLow: E(0) }] }
    const c = quick(zero)
    ok(c.questions.some((q: Loose) => q.id === 'income.low:inc' && q.critical) && c.n.lean.income !== 0, 'a zero month seen in records with nothing behind it is asked, not assumed')
  })

  test('D39-7', 'hold-back: offered only with room in the usual month; dated slow months that come too soon are said instead', async () => {
    const tight = quick(together(three({ spend: [{ id: 'r', cat: 'housing.rent', value: E(2500), cadence: monthly(1), prov: conf }, { id: 'loan', cat: 'housing.rent', label: 'Second flat', value: E(2050), cadence: monthly(1), prov: conf }] }), 'yes'))
    ok(tight.verdict.lean?.holdBackPossible === false && tight.verdict.lean.holdBack === null, JSON.stringify(tight.verdict.lean))
    const byMonth = [1000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000]
    const soon = quick(person({ incomes: [{ id: 'farm', label: 'Farm', value: E(1900), byMonth, cadence: monthly(28), net: true, stability: 'variable', prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(1600), cadence: monthly(1), prov: conf }] }))
    ok(soon.status === 'timing_gap' && soon.verdict.lean.holdBackPossible === false && /January/.test(soon.verdict.lean.text), JSON.stringify(soon.verdict.lean))
  })

  // Data round: the Saudi pack from the second check, the gold source, and no null in any sentence.
  const sa = (extra: Loose = {}) => person({ country: 'SA', planCur: 'SAR', incomes: [{ id: 'inc', label: 'Pay', value: E(9000, 'SAR'), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }], accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(6000, 'SAR'), prov: conf }], spend: [{ id: 'r', cat: 'housing.rent', value: E(3000, 'SAR'), cadence: monthly(1), prov: conf }], ...extra })

  test('DATA-SA', 'a Saudi resident: the Saudi inflation range, nothing Egyptian, and items not held reported rather than borrowed', async () => {
    const plan = quick(sa({ goals: [{ id: 'g', label: 'Car', target: E(40000, 'SAR'), deadline: '2028-12-01', indexed: true, prov: conf }] }))
    const m = plan.n.market
    ok(m.pack === 'approved' && m.values.inflation?.base === 0.018 && m.values.weekend?.join() === 'fri,sat' && m.values.currency === 'SAR', JSON.stringify(m.values))
    const held = Object.fromEntries((m.items ?? []).map((x: Loose) => [x.item, x.held]))
    ok(held.inflation === true && held.liquidRate === false && held.termRate === false && held.gold === false, JSON.stringify(m.items))
    ok(plan.n.inflationRange?.low === 0.017 && plan.n.inflationRange?.high === 0.019 && plan.n.goals[0].indexed, JSON.stringify(plan.n.inflationRange))
    ok(plan.n.threshold.basis === 'none' && plan.n.threshold.apr === null, `no local saver rate: ${JSON.stringify(plan.n.threshold)}`)
    ok(plan.warnings.some((w: Loose) => w.code === 'not_held' && /saving rate/.test(w.detail) && /gold/.test(w.detail)), 'saving rates and gold reported as not held')
    ok(!/EGP|Egypt|12\.7|18\.75|5,?810/.test(JSON.stringify({ w: plan.warnings, q: plan.questions, t: plan.n.threshold, m: m.values })), 'nothing Egyptian')
    const COUNTRIES = (await imp('./data/countries.js')).COUNTRIES
    ok(COUNTRIES.SA.policyRate?.status === 'information' && /owner/.test(COUNTRIES.SA.inflation.note ?? ''), 'policy rate is information only; the approval note is kept')
  })

  test('NULLTEXT', 'no engine sentence shows null, undefined or NaN (lean month with no cash date)', async () => {
    const lean = together(three({}, 2500), 'yes')
    const plan = quick(lean)
    const bad = await brokenTexts(plan, lean)
    ok(bad.length === 0, bad.join(' | '))
  })
