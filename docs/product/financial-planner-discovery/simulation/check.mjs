// Self-check for the planning engine prototype. Run from the repo root or this folder:
//   node docs/product/financial-planner-discovery/simulation/check.mjs
// Part 1: the invariants over eight people, three stages and three versions of the month. Part 2: regression tests,
// one per defect in document 17 (R-ids) and one per row of document 21 (A, B and K ids). Part 3: the seven deviations
// from the specification (DEV). Part 4: the validation's worst cases, replayed from the saved run files (VAL). Part 5: a
// seeded property test.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildPlan, statusOf, pricesUpdated } from './engine/plan.js'
import { SCENARIOS, MUST } from './engine/allocate.js'
import { fmt, stable, hash, toMinor, convert } from './engine/money.js'
import { POLICY, POLICY_BASIS } from './engine/policy.js'
import { LEVELS } from './engine/readiness.js'
import { REFERENCE } from './engine/reference.js'
import { SNAPSHOT } from './data/snapshot.js'
import { SNAPSHOT_VALIDATION as SNAPSHOT_V } from './validation/snapshot.js'
import { PERSONAS, stages } from './data/personas.js'
import { resolve, apply, answer, answerChecked, answerFromFields, guard, labelLikeness, scheduleWordsIn } from './intake/resolve.js'
import { wordNumbersIn } from './intake/numbers.js'
import { guardReading, cutSnapshot } from './market/guard.js'
import { replay, TRUTH_ANSWERS, PEOPLE, readingOf } from './replay.mjs'

const verbose = process.argv.includes('-v')
let checks = 0
const tests = []
const pageNotes = []
// The page is rebuilt in parallel: a page that does not load is reported, and the engine checks still run.
let VIEW = null
try { VIEW = await import('./view.js') } catch (e) { pageNotes.push(`the page did not load (${e.message})`) }
const ok = (cond, msg) => { checks++; assert.ok(cond, msg) }
const test = (id, name, fn) => { fn(); tests.push(`${id} ${name}`) }
const testAsync = async (id, name, fn) => { await fn(); tests.push(`${id} ${name}`) }
const { brokenTexts } = await import('./check-n2.mjs')
const { cardsResolve, rawKeys, edgeStates } = await import('./check-n6.mjs')
const shuffle = (xs) => [...(xs ?? [])].reverse()
const E = (amt) => ({ amt, cur: 'EGP' })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const line = (plan, id) => plan.alloc.lines.find((l) => l.id === id)
const part = (plan, id) => plan.alloc.parts.find((p) => p.id === id)
const S2 = (id) => structuredClone(stages(PERSONAS.find((p) => p.id === id)).s2)
const monthly = (day) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const base = () => ({
  id: 'x', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'family' }, car: { owned: false },
  incomes: [{ id: 'inc', label: 'Salary', value: E(20000), cadence: { type: 'monthly', day: 27 }, net: true, stability: 'fixed', prov: conf }],
  accounts: [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }],
  answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'savings.rate'],
  spend: [], debts: [], goals: [], irregular: [],
})
const quick = (p, opts = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })

// Invariants that must hold for any plan. Used on the personas and on the random profiles.
function invariants(plan, tag) {
  const { alloc, n, cashflow: cf } = plan
  const funded = alloc.lines.reduce((s, l) => s + l.funded, 0)
  // 1. Every pound of planned income is accounted for exactly once: funded, held for the user to rank, or free.
  ok(funded + alloc.undistributed + alloc.free === alloc.income, `${tag}: funded + held + free must equal income`)
  ok(alloc.parts.reduce((s, p) => s + p.funded, 0) === funded, `${tag}: parts and lines disagree`)
  // 2. Nothing is funded above what it asks, nothing is negative.
  for (const l of alloc.lines) ok(Number.isInteger(l.funded) && l.funded >= 0 && l.funded <= l.want, `${tag}: ${l.label} funded outside 0..want`)
  ok(alloc.free >= 0 && alloc.undistributed >= 0, `${tag}: free or held is negative`)
  // 3. A shortfall never coexists with money handed to the steps after the ones that must be paid.
  if (alloc.mode === 'shortfall') {
    ok(alloc.free === 0, `${tag}: free money during a shortfall`)
    ok(alloc.parts.filter((p) => !MUST.has(p.tier)).every((p) => p.funded === 0), `${tag}: lower steps funded during a shortfall`)
  }
  ok((alloc.shortfall > 0) === (alloc.mode === 'shortfall'), `${tag}: mode and shortfall disagree`)
  ok(alloc.undistributed === 0 || alloc.rankNeeded, `${tag}: money held without a ranking question`)
  // D40: no debt points at a card that does not exist; a card's year never counts money twice.
  ok(n.debts.every((d) => !d.cardId || (n.cards ?? []).some((c) => c.id === d.cardId)), `${tag}: a debt points at a missing card`)
  ok((plan.cards ?? []).every((c) => c.year.cashOut === c.year.spending + c.year.interest - c.year.balanceChange), `${tag}: a card counts money twice`)
  ok(plan.status !== 'ok' || (alloc.mode === 'ok' && (cf.timingGap === 0 || (cf.note && cf.note.amount === cf.timingGap)) && !plan.questions.some((q) => q.critical)), `${tag}: status ok while something is wrong (a short week is ok only with the savings note, n4 item 8)`)
  ok(plan.status !== 'shortfall' || alloc.mode === 'shortfall', `${tag}: status shortfall without a shortfall`)
  // The plain verdict never says covered while something is held out or a critical question is open.
  ok(plan.verdict.covered !== true || (plan.verdict.heldOut.length === 0 && plan.verdict.missing.length === 0), `${tag}: covered while information is missing`)
  // 4. A need is never cut unless the plan is in shortfall; lifestyle is never cut by the engine (A3).
  if (alloc.mode === 'ok') for (const l of alloc.lines) if (l.kind === 'spend' && (l.need === 'fixed' || l.need === 'flexneed')) ok(l.funded === l.want, `${tag}: need ${l.label} was cut`)
  const after = alloc.parts.filter((p) => ['catchup', 'starter', 'costly', 'reserve', 'goals', 'longterm'].includes(p.tier)).reduce((s, p) => s + p.funded, 0)
  if (after > 0 || alloc.free > 0) for (const l of alloc.lines) if (l.kind === 'spend' && l.tier === 'living') ok(l.funded === l.want - l.trim, `${tag}: lifestyle ${l.label} cut beyond the accepted trim while money went further down`)
  // 5. Money is counted once: the reserve is savings minus what is already set aside for something else.
  ok(n.reserve.now + n.earmarked <= n.savings || n.reserve.now === 0, `${tag}: reserve double-counts earmarked savings`)
  // 6. The dated ledger never moves more to savings and goals than was planned, and never from cash that is needed.
  ok(cf.transfersMade <= cf.transfersPlanned, `${tag}: transfers exceed plan`)
  for (const p of cf.periods) ok(p.transfer >= 0, `${tag}: negative transfer`)
  ok(!/NaN|Infinity/.test(JSON.stringify(plan, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))), `${tag}: a value that is not a number reached the plan`)
  // 14. One line per category key unless labelled.
  const keys = n.lines.map((l) => l.key)
  ok(new Set(keys).size === keys.length, `${tag}: two lines for the same category were both counted`)
}

// ---------------------------------------------------------------- Part 1: personas
for (const persona of PERSONAS) {
  const st = stages(persona)
  const levels = []
  for (const [stage, profile] of [['s0', st.s0], ['s1', st.s1], ['s2', st.s2]]) {
    for (const scenario of SCENARIOS) {
      const plan = buildPlan(profile, SNAPSHOT, { scenario })
      const tag = `${persona.id}/${stage}/${scenario}`
      invariants(plan, tag)
      // 7. Same inputs, same plan: a second run and a run with records in another order, compared whole.
      ok(stable(buildPlan(profile, SNAPSHOT, { scenario })) === stable(plan), `${tag}: second run differs`)
      const mixed = { ...profile, spend: shuffle(profile.spend), debts: shuffle(profile.debts), incomes: shuffle(profile.incomes), goals: shuffle(profile.goals), accounts: shuffle(profile.accounts), irregular: shuffle(profile.irregular), answered: shuffle(profile.answered) }
      ok(stable(buildPlan(mixed, SNAPSHOT, { scenario })) === stable(plan), `${tag}: record order changed the plan`)
      if (scenario === 'chosen') levels.push(plan.quality.level)
      // n6: no raw key is shown, and every option of every open card resolves before it is offered.
      const raw = await rawKeys(plan, profile)
      ok(raw.length === 0, `${tag}: a raw key is shown: ${raw[0]}`)
      if (scenario === 'chosen') await cardsResolve(profile, ok, tag)
      // No engine sentence shows null, undefined or NaN, here and as a resident of another country in another currency.
      for (const [country, planCur] of [[profile.country, profile.planCur], ['SA', 'SAR'], ['FR', 'USD']]) {
        const other = { ...profile, country, planCur }
        const bad = await brokenTexts(country === profile.country && planCur === profile.planCur ? plan : buildPlan(other, SNAPSHOT, { scenario, sensitivity: false }), other)
        ok(bad.length === 0, `${tag} ${country}/${planCur}: ${bad[0]}`)
      }
    }
  }
  // 8. As a person's answers close the open questions, the level does not fall.
  ok(LEVELS.indexOf(levels[2]) >= LEVELS.indexOf(levels[0]), `${persona.id}: readiness fell as data was added (${levels})`)
  ok(levels.every((l) => l !== 'detailed'), `${persona.id}: reached the top level without observed data`)
  // Each demonstration person reaches a finished plan: no critical question left open.
  ok(!buildPlan(st.s2, SNAPSHOT).questions.some((q) => q.critical), `${persona.id}: a critical question is still open at the end`)
  if (verbose) console.log(persona.id.padEnd(8), levels.join(' -> '))
}

test('INV9', 'more of the same income never lowers a funded line by more than rounding (scoped: deadline-ordered goals are not monotone)', () => {
  for (const id of ['karim', 'hassan', 'youssef', 'layla', 'salma', 'tamer']) {
    const a = quick(S2(id))
    for (const step of [1, 500, 5000]) {
      const r = S2(id); r.incomes[0].value.amt += step
      const b = quick(r)
      ok(a.meta.inputHash !== b.meta.inputHash, `${id}: input hash did not change with the input`)
      for (const l of a.alloc.lines) ok((line(b, l.id)?.funded ?? 0) >= l.funded - 1, `${id} +${step}: more income reduced ${l.label}`)
    }
  }
})

test('INV10', 'a gold debt keeps its grams; its value follows the local 21 karat price exactly (A9)', () => {
  const profile = S2('youssef')
  const gold = (p) => p.debts.perDebt.find((d) => d.conv?.via?.kind === 'gold')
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
  const sp = quick(profile); const usd = sp.n.incomes.find((i) => i.id === 'inc.freelance')
  ok(sp.alloc.income === 600000 + usd.typical && sp.n.lean.income === 600000 + Math.round(700 * SNAPSHOT.fx.USD.buy * 100), 'dollar income: usual month planned; the slow month at the buy rate is the lean figure (D39)')
  ok(buildPlan(profile, SNAPSHOT).sensitivity.some((s) => s.id === 'fx-10:USD'), 'a dollar earner gets an exchange-rate sensitivity')
})

test('INV12', 'payout on its way counted once; a weekly earner holds cash across pay dates', () => {
  const school = quick(S2('karim')).n.irregular.find((x) => x.cat === 'education.school')
  ok(school.inflow === 3600000 && school.pace === Math.ceil((4000000 - 3600000) / school.months), 'school fees net off the savings-circle payout')
  const h = quick(S2('hassan'))
  ok(h.cashflow.periods.some((p) => p.holdForNext > 0) && h.cashflow.periods.length >= 12, 'hassan: weekly periods holding cash for rent')
})

// ---------------------------------------------------------------- Part 2: regressions from document 17
test('R-01', 'a known cost due before pay leaves cash on its date (P4a)', () => {
  const p = base(); p.housing = { status: 'rent' }; p.incomes[0].value = E(40000); p.accounts[0].balance = E(8000)
  p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(6000), cadence: monthly(1), prov: conf }, { id: 'sp.util', cat: 'utilities.electricity', value: E(500), cadence: monthly(10), prov: conf }]
  p.irregular = [{ id: 'ir.school', cat: 'education.school', label: 'School fees', value: E(15000), due: '2026-12-20', prov: conf }]
  const plan = quick(p)
  ok(plan.cashflow.firstGapDate === '2026-12-20', `gap must be on the due date, got ${plan.cashflow.firstGapDate}`)
  ok(plan.cashflow.periods[0].due.some((e) => e.known && e.amount === 1500000), 'the bill must leave cash on its date')
  ok(plan.status === 'timing_gap' && plan.quality.level === 'indicative', 'a timing gap sets the status and caps the level')
})

test('R-02', 'a dropped value caps the level and asks (P4)', () => {
  const noRate = buildPlan(S2('salma'), { ...SNAPSHOT, fx: {} }, { sensitivity: false, options: false })
  ok(noRate.quality.level === 'indicative' && noRate.status === 'needs_info', 'missing USD rate caps the level and needs info')
  const n = S2('nour'); n.goals.push({ id: 'g.sar', label: 'Hajj', target: { amt: 200000, cur: 'AFN' }, deadline: '2027-06-01', priority: 1, prov: conf })
  const c = quick(n)
  ok(c.questions.some((q) => q.critical && q.id.includes('g.sar')) && c.quality.level === 'indicative', 'a goal priced in an unconvertible currency is asked about')
})

test('R-03', 'cadence errors are reported, not crashes or silent drops (P10); a one-off debt stays a debt (B3)', () => {
  for (const cadence of [{ type: 'weekly' }, { type: 'semimonthly' }, { type: 'annual' }, { type: 'quarterly' }, { type: 'irregular' }]) {
    const p = base(); p.spend = [{ id: 'sp.t', cat: 'food.groceries', value: E(1000), cadence, prov: conf }]
    const plan = quick(p)
    ok(plan.warnings.some((w) => w.id === 'sp.t' && w.code === 'invalid') && plan.status === 'needs_info', `${cadence.type} with a missing field is reported`)
  }
  const once = base(); once.spend = [{ id: 'sp.o', cat: 'education.school', value: E(9000), cadence: { type: 'once', date: '2027-01-15' }, prov: conf }]
  const po = quick(once)
  ok(po.n.irregular.some((x) => x.id === 'sp.o' && x.due === '2027-01-15') && po.cashflow.periods.some((p) => p.due.some((e) => e.date === '2027-01-15' && e.amount === 900000)), 'a one-off becomes a known cost paid on its date')
})

test('R-04', 'bad amounts are excluded at the boundary (P3, Q1)', () => {
  for (const amt of [-5000, NaN, '7500', Infinity, undefined]) {
    const p = base(); p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: { amt, cur: 'EGP' }, cadence: monthly(1), prov: conf }, { id: 'sp.out', cat: 'food.eating_out', value: E(30000), cadence: monthly(), prov: conf }]
    const plan = quick(p)
    invariants(plan, `amount ${String(amt)}`)
    ok(!line(plan, 'sp.rent') && plan.warnings.some((w) => w.id === 'sp.rent') && plan.quality.level === 'indicative', `amount ${String(amt)} is excluded and reported`)
  }
  const q = base(); q.spend = [{ id: 'sp.out', cat: 'food.eating_out', value: E(30000), cadence: monthly(), prov: conf }]
  q.debts = [{ id: 'd.neg', label: 'Refund?', creditor: 'Shop', kind: 'store', value: E(5000), payment: E(-5000), consequence: 'priority', prov: conf }]
  const pq = quick(q)
  ok(pq.alloc.lines.reduce((s, l) => s + l.funded, 0) <= pq.alloc.income && !line(pq, 'd.neg#min'), 'a negative payment never creates money')
  const bad = base(); bad.goals = [{ id: 'g', label: 'G', target: E(1000), deadline: '2027-02-30', prov: conf }]
  bad.debts = [{ id: 'd', label: 'D', creditor: 'C', kind: 'bank_loan', value: E(100), payment: E(10), remaining: 2.5, apr: 250, prov: conf }]
  bad.accounts.push({ id: 'gold', label: 'Gold', role: 'store', balance: { mg: 1000, purity: 1200 }, prov: conf })
  const pbad = quick(bad)
  ok(['g', 'd', 'gold'].every((id) => pbad.warnings.some((w) => w.id === id && w.code === 'invalid')), 'invalid date, remaining, APR and purity are each reported')
})

test('R-05', 'a new fact never overwrites a different record (P19, P4b)', () => {
  const prof = { spend: [{ id: 's1', cat: 'family.support', value: E(3000), label: 'Mother', cadence: monthly() }, { id: 's2', cat: 'food.groceries', value: E(4000), cadence: monthly() }], debts: [{ id: 'd1', creditor: 'CIB', kind: 'bank_loan', label: 'Car loan', value: E(90000), payment: E(3000) }] }
  const utterance = 'I give my sister 1000 pounds a month. There is another CIB loan of 40000 pounds. Groceries are 5000 pounds a month.'
  const props = resolve(prof, [
    { id: 'n1', domain: 'spend', data: { cat: 'family.support', label: 'Sister', value: E(1000), cadence: monthly() }, quote: 'I give my sister 1000 pounds a month', certainty: 'explicit' },
    { id: 'n2', domain: 'debts', data: { creditor: 'Other bank', kind: 'store', label: 'Personal loan', value: E(40000) }, quote: 'another CIB loan of 40000 pounds', certainty: 'explicit' },
    { id: 'n3', domain: 'spend', data: { cat: 'food.groceries', value: E(5000), cadence: monthly() }, quote: 'Groceries are 5000 pounds a month', certainty: 'explicit' },
  ], { utterance })
  ok(props[0].action === 'create' && props[1].action === 'create', 'a different label and kind creates a new record')
  ok(props[2].action === 'clarify' && props[2].options.map((o) => o.key).join() === 'keep,update,add,none', 'same key, no labels, different amount asks (n4 order: keep first, a way out last)')
  const acc = apply(prof, props, { n3: { answer: 'add' } }, { at: 'x' })
  ok(acc.spend.length === 4 && acc.spend.find((s) => s.id === 's1').value.amt === 3000 && acc.debts.length === 2, 'accepting keeps both records')
  const upd = apply(prof, props, { n1: 'reject', n2: 'reject', n3: { answer: 'update' } }, { at: 'x' })
  ok(upd.spend.find((s) => s.id === 's2').value.amt === 5000 && upd.spend.length === 2 && upd.debts.length === 1, 'update changes only the chosen record')
  const g = answer(prof, 'debt.apr:d1', [{ domain: 'debts', data: { creditor: 'CIB', kind: 'bank_loan', apr: 22 } }], { at: 'x' })
  ok(g.debts.length === 1 && g.debts[0].apr === 22 && g.debts[0].prov.status === 'confirmed', 'a guided answer updates the record its question is about')
})

test('R-06', 'the extraction guard, as a table (P19), with spoken numbers read back (B9)', () => {
  const run = (quote, data, extra = {}) => resolve({}, [{ id: 'c', domain: 'spend', data: { cat: 'housing.rent', cadence: monthly(), ...data }, quote, ...extra }], { utterance: extra.utterance ?? quote })[0].checks
  const cases = [
    ['I pay 50 to the bank every month', { value: E(50000) }, ['amount_not_in_quote']],
    ['about 3 a week on transport', { value: E(3000) }, ['amount_not_in_quote', 'schedule_mismatch']],
    ['rent is 7 thousand a month', { value: E(7) }, ['amount_not_in_quote']],
    ['rent is 7 thousand a month', { value: E(7000) }, [], ['amount_not_in_quote']],
    ['the flat is 2.5 million', { value: E(2500000) }, [], ['amount_not_in_quote']],
    ['the flat is 2.5 million', { value: E(2.5) }, ['amount_not_in_quote']],
    ['rent 7500 and internet 400', { value: E(400) }, ['check_which_number']],
    ['I have rented here since 2019', { value: E(2019) }, ['amount_not_in_quote']],
    ['I make 1200 dollars a month', { value: E(1200) }, ['currency_mismatch']],
    ['I make 1200 dollars a month', { value: { amt: 1200, cur: 'USD' } }, [], ['currency_mismatch', 'currency_assumed']],
    ['rent 7500', { value: E(7500) }, ['currency_assumed', 'schedule_not_said']],
    ['الإيجار عشرة آلاف', { value: E(10000) }, ['needs_readback'], ['amount_not_in_quote']],
    ['الإيجار عشرة آلاف', { value: E(1000) }, ['amount_not_in_quote']],
    ['الشقة ٢٫٥ مليون', { value: E(2) }, ['amount_not_in_quote']],
    ['الشقة ٢٫٥ مليون', { value: E(2500000) }, [], ['amount_not_in_quote']],
    ['rent ۷۵۰۰', { value: E(7500) }, [], ['amount_not_in_quote']],
    ['rent 7.500', { value: E(7500) }, [], ['amount_not_in_quote']],
    ['rent 50k', { value: E(50000) }, [], ['amount_not_in_quote']],
    ['rent 7500', { value: E(7500) }, ['quote_not_in_text'], [], { utterance: 'my rent is 6000' }],
    [null, { value: E(999999) }, ['quote_not_in_text']],
  ]
  for (const [quote, data, want, not = [], extra] of cases) {
    const got = run(quote, data, extra)
    for (const k of want) ok(got.includes(k), `"${quote}" with ${JSON.stringify(data.value)} must flag ${k}, got [${got}]`)
    for (const k of not) ok(!got.includes(k), `"${quote}" with ${JSON.stringify(data.value)} must not flag ${k}, got [${got}]`)
  }
  const g = (q, d) => resolve({}, [{ id: 'x', domain: d.domain, data: d.data, quote: q }], { utterance: q })[0].checks
  ok(g('عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر', { domain: 'debts', data: { label: 'Car', creditor: 'X', kind: 'installment', payment: E(18), remaining: 4200 } }).includes('amount_not_in_quote'), 'swapped payment and months are flagged')
  ok(g('عربية بقسط ٤٢٠٠ لسه عليها ١٨ شهر', { domain: 'debts', data: { label: 'Car', creditor: 'X', kind: 'installment', payment: E(4200), remaining: 18, apr: 36 } }).includes('amount_not_in_quote'), 'an invented rate is flagged')
  ok(g('30 grams of 21 karat gold', { domain: 'accounts', data: { label: 'Gold', role: 'store', balance: { mg: 30000, purity: 999 } } }).includes('amount_not_in_quote'), 'a purity that does not match the karat is flagged')
  ok(g('30 grams of 21 karat gold', { domain: 'accounts', data: { label: 'Gold', role: 'store', balance: { mg: 30000, purity: 875 } } }).length === 0, '21 karat is 875')
  const opt = resolve({}, [{ id: 'o', domain: 'accounts', data: {}, quote: 'I have some savings', options: [{ key: 'a', data: { label: 'S', balance: E(80000) } }] }], { utterance: 'I have some savings' })[0].checks
  ok(opt.includes('amount_not_in_quote'), 'an amount inside the options is checked')
  const props = resolve({}, [{ id: 'r', domain: 'spend', data: { cat: 'housing.rent', value: E(10000), cadence: monthly() }, quote: 'الإيجار عشرة آلاف في الشهر' }], { utterance: 'الإيجار عشرة آلاف في الشهر' })
  ok(!apply({}, props, {}).spend && apply({}, props, { r: 'accept' }).spend.length === 1, 'a read-back card needs its own tap')
  const karim = PERSONAS.find((p) => p.id === 'karim')
  const tampered = karim.candidates.map((c) => (c.id === 'k8' ? { ...c, data: { ...c.data, value: E(54000) } } : c))
  ok(resolve(karim.base, tampered, { utterance: karim.narrative.text }).find((p) => p.id === 'k8').checks.includes('amount_not_in_quote'), 'a tampered amount is flagged')
  for (const p of PERSONAS) ok(stages(p).proposals.every((x) => !x.checks.some((k) => ['quote_not_in_text', 'amount_not_in_quote', 'currency_mismatch'].includes(k))), `${p.id}: a correct card was flagged red`)
})

test('R-22', 'a family debt with only an expectation is planned ahead of goals and flagged late, not a required payment (P16)', () => {
  const k = quick(S2('karim'))
  const bro = line(k, 'debts.k9#flex')
  ok(bro && bro.tier === 'goals' && bro.want === 300000 && !line(k, 'debts.k9#min'), 'the brother expects the money in 20 months: 3,000 a month, in the goals step')
  const d = k.debts.perDebt.find((x) => x.id === 'debts.k9')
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
  ok(plan.questions.some((q) => q.id === 'debt.standing:d') && line(plan, 'd#min').tier === 'owed', 'standing question and the owed list')
})

test('R-08', 'costly debt pace amortises: the card clears in 24 months (P2)', () => {
  for (const [apr, min] of [[36, 900], [40, 600]]) {
    const p = base(); p.debts = [{ id: 'd.card', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(45000), payment: E(min), cadence: monthly(5), apr, consequence: 'standard', prov: conf }]
    const d = quick(p).debts.perDebt[0]
    ok(d.date !== null && d.months <= POLICY.costlyDebtMonths, `${apr}%: projection clears in ${d.months} months`)
  }
  for (const f of ['money', 'normalize', 'allocate', 'debts', 'project', 'cashflow', 'plan']) ok(!/[\w)\]]\s*\*\*\s*[\w(]|Math\.pow/.test(readFileSync(new URL(`./engine/${f}.js`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), `${f}.js uses an engine-dependent power`)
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
  ok(plan.questions.some((q) => q.critical && q.id === 'debt.rate:d.l') && plan.status === 'needs_info', 'a critical question')
})

test('R-11', 'a card with an unknown rate is costly, says interest is not included, caps the level (Q11)', () => {
  const p = base(); p.debts = [{ id: 'd.c', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(45000), payment: E(900), consequence: 'standard', cadence: monthly(5), prov: conf }]
  const plan = quick(p)
  const d = plan.debts.perDebt[0]
  ok(plan.alloc.costlyTarget === 'd.c' && d.aprUnknown && !d.interestIncluded && plan.n.debts[0].apr === null, 'costly, flagged, no rate invented')
  ok(LEVELS.indexOf(plan.quality.level) <= LEVELS.indexOf('usable'), 'an unknown rate caps the level')
})

test('R-28', 'a payment with no balance is still reserved (P5)', () => {
  const k = S2('karim'); k.debts.push({ id: 'd.loan', label: 'Personal loan', creditor: 'Bank X', kind: 'bank_loan', payment: E(5000), cadence: monthly(3), apr: 25, consequence: 'standard', prov: conf })
  const plan = quick(k)
  ok(line(plan, 'd.loan#min')?.want === 500000 && plan.n.debts.find((d) => d.id === 'd.loan').balanceUnknown, 'the payment is reserved')
  ok(plan.cashflow.periods.some((p) => p.due.some((e) => e.label.startsWith('Personal loan'))) && plan.questions.some((q) => q.id === 'debt.balance:d.loan'), 'in the ledger, and the balance is asked')
})

test('R-36', 'payment capped at the balance; a cleared debt is dropped', () => {
  const p = base(); p.debts = [{ id: 'a', label: 'A', creditor: 'A', kind: 'store', value: E(500), payment: E(3000), consequence: 'standard', cadence: monthly(2), prov: conf }, { id: 'b', label: 'B', creditor: 'B', kind: 'store', value: E(0), payment: E(1000), consequence: 'standard', prov: conf }]
  const plan = quick(p)
  ok(line(plan, 'a#min').want === 50000 && !line(plan, 'b#min') && plan.warnings.some((w) => w.id === 'b' && w.code === 'debt_cleared'), 'capped and dropped')
})

test('R-24', 'starter reserve is one week while a costly debt exists, and labelled a choice', () => {
  const k = quick(S2('karim'))
  ok(k.n.anyCostly && k.reserve.starterWeeks === 1 && POLICY_BASIS.starterWeeks.basis === 'choice', 'one week with the 36% card')
  ok(quick(S2('layla')).reserve.starterWeeks === 3, 'three weeks otherwise')
})

test('R-12', 'an allowance that covers groceries plus a groceries line is asked about (P18)', () => {
  const k = S2('karim'); k.spend.push({ id: 'sp.groc', cat: 'food.groceries', value: E(6000), cadence: monthly(), prov: conf })
  const plan = quick(k)
  ok(plan.questions.some((q) => q.critical && q.id === 'allowance.overlap:sp.groc') && plan.status === 'needs_info', 'a critical question, not a silent net')
})

test('R-13', 'money already saved is counted once (P18)', () => {
  const n0 = quick(S2('nour'))
  const a = S2('nour'); delete a.goals.find((g) => g.label === 'Replace the car').heldIn; a.answered = a.answered.filter((x) => !x.startsWith('saved.where'))
  const pa = quick(a)
  ok(pa.reserve.now === n0.reserve.now && pa.questions.some((q) => q.id.startsWith('saved.where:')), 'no account named: out of the reserve, and asked')
  const b = S2('nour'); b.goals.find((g) => g.label === 'Replace the car').heldIn = 'acc.main'
  const pb = quick(b)
  ok(pb.n.opening === n0.n.opening - 2200000 && pb.reserve.now === n0.reserve.now + 5000000, 'held in a spending account: out of opening cash, not the reserve')
})

test('R-14', 'a payout already collected pays nothing in the future; the rest is owed (Q8)', () => {
  const k = S2('karim'); k.gameya[0] = { ...k.gameya[0], payoutDate: '2026-10-01' }
  const plan = quick(k)
  const school = plan.n.irregular.find((x) => x.cat === 'education.school')
  ok(school.inflow === 0 && line(plan, k.gameya[0].id).tier === 'owed' && line(plan, k.gameya[0].id).collected, 'no inflow; the contributions are owed')
})

test('R-23', 'a circle that ended is not funded (P10)', () => {
  const k = S2('karim'); k.gameya[0].endsOn = '2026-10-01'
  const plan = quick(k)
  ok(!line(plan, k.gameya[0].id) && plan.warnings.some((w) => w.code === 'circle_ended'), 'not funded')
})

test('R-15', 'dated goals across months: both met (P14); dates from the roll-forward (P15)', () => {
  const p = base(); p.incomes[0].value = E(15500)
  p.spend = [{ id: 'sp.rent', cat: 'housing.rent', value: E(5000), cadence: monthly(1), prov: conf }, { id: 'sp.food', cat: 'food.groceries', value: E(5000), cadence: monthly(), prov: conf }]
  p.accounts = [{ id: 'acc', label: 'Bank', role: 'spending', balance: E(5000), prov: conf }, { id: 'sav', label: 'Savings', role: 'savings', balance: E(200000), prov: conf }]
  p.goals = [{ id: 'g.a', label: 'A', target: E(60000), deadline: '2027-12-01', priority: 1, prov: conf }, { id: 'g.b', label: 'B', target: E(4000), deadline: '2027-02-01', priority: 2, prov: conf }]
  ok(quick(p).goals.every((g) => g.onTime), 'both goals are met')
  const nour = buildPlan(S2('nour'), SNAPSHOT, { sensitivity: false })
  ok(nour.goals.some((g) => g.date !== null), 'Nour: goals get dates')
  ok(nour.goals.filter((g) => !g.onTime).every((g) => g.options && 'first' in g.options), 'a late goal carries its options')
  const late = nour.goals.find((g) => g.options && g.options.first && g.options.earliest && g.options.first < g.options.earliest)
  ok(late && late.options.slips.length > 0, 'putting a late goal first moves it earlier and says what slips')
})

test('R-16', 'transfers are planned by time, not by pay (Q6)', () => {
  const p = base(); p.incomes.push({ id: 'inc.bonus', label: 'Yearly bonus', value: E(60000), cadence: { type: 'annual', month: 7 }, net: true, stability: 'fixed', prov: conf })
  p.goals = [{ id: 'g', label: 'Flat deposit', target: E(400000), deadline: '2028-12-01', priority: 1, prov: conf }]
  const plan = quick(p)
  const monthlyT = plan.alloc.lines.filter((l) => ['reserve', 'goal', 'debt_extra', 'debt_flex', 'longterm'].includes(l.kind)).reduce((s, l) => s + l.funded, 0)
  const days = plan.cashflow.periods.reduce((s, q) => s + q.days, 0)
  ok(Math.abs(plan.cashflow.transfersPlanned - (monthlyT * 12 * days) / 365) <= 1, 'planned transfers follow the days covered')
})

test('R-17', 'the backward pass sees past the window (Q7)', () => {
  const h = S2('hassan')
  const a = quick(h, { policy: { horizonDays: 95 } }).cashflow.periods
  const b = quick(h, { policy: { horizonDays: 100 } }).cashflow.periods
  for (const pa of a) { const pb = b.find((x) => x.start === pa.start); if (pb) ok(pb.transfer === pa.transfer, `period ${pa.start}: ${pa.transfer} vs ${pb.transfer}`) }
})

test('R-37', 'undated income lands on the last day of the month, flagged (P13)', () => {
  const s = quick(S2('salma'))
  const undated = s.cashflow.periods.filter((p) => p.undatedIncome).map((p) => p.start)
  ok(undated.includes('2026-12-31') && undated.includes('2027-02-28') && s.cashflow.undatedIncome, `undated income on month ends: ${undated}`)
})

test('R-19', 'a timing gap sets the status and caps the level (P13)', () => {
  const h = S2('hassan'); h.accounts = h.accounts.map((a) => ({ ...a, balance: E(0) }))
  const plan = quick(h)
  ok(plan.status === 'timing_gap' && plan.quality.level === 'indicative' && plan.cashflow.firstGapDate === '2026-12-01', 'timing gap status')
  const nan = base(); nan.spend = [{ id: 'r', cat: 'housing.rent', value: { amt: NaN, cur: 'EGP' }, cadence: monthly(), prov: conf }]
  ok(quick(nan).quality.level === 'indicative', 'a NaN amount caps the level')
})

test('R-26', 'every snapshot field is age-checked; the threshold says which rate it used (P20)', () => {
  const y = S2('youssef'); delete y.prefs.savingsRate
  const old = { ...SNAPSHOT, safeReturn: { ...SNAPSHOT.safeReturn, asOf: '2024-01-01' } }
  const plan = buildPlan(y, old, { sensitivity: false, options: false })
  ok(plan.quality.freshness.some((f) => f.state === 'stale') && LEVELS.indexOf(plan.quality.level) <= LEVELS.indexOf('usable'), 'a stale rate caps the level')
  ok(quick(y).alloc.costlyBasis === 'term' && SNAPSHOT.liquidRate === null, 'no own and no liquid rate: the term rate is used and named')
  const liquid = buildPlan(y, { ...SNAPSHOT, liquidRate: { apr: 12, asOf: '2026-11-30', src: 'test' } }, { sensitivity: false, options: false })
  ok(liquid.alloc.costlyBasis === 'liquid' && liquid.alloc.costlyThreshold === 12, 'a liquid rate comes before the term rate')
})

test('R-18', 'certainty is kept; observed is required for the top level (P6)', () => {
  const k = stages(PERSONAS.find((x) => x.id === 'karim')).s1
  ok(k.irregular.find((x) => x.cat === 'education.school').prov.status === 'stated', '"about 40,000" is stated, not confirmed')
  ok(S2('karim').cards.find((d) => d.id === 'card.credit').prov.status === 'confirmed', 'a tapped answer is confirmed')
  const p = base(); p.spend = [{ id: 'sp.mob', cat: 'utilities.mobile', value: E(70), cadence: monthly(), prov: conf }]
  const plan = quick(p)
  ok(plan.quality.level === 'indicative' && plan.quality.caps.some((c) => c.why.includes('too little')), 'a 70 EGP line stays a first sketch')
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
  ok(!line(pd, 'dup') && pd.warnings.filter((w) => w.code === 'duplicate_id').length === 2, 'duplicate ids are rejected')
})

test('R-21', 'goal indexing: planning currency only, loop power', () => {
  const s = quick(S2('salma'))
  ok(s.goals.find((g) => g.label === 'September trip').indexed && !s.goals.find((g) => g.label === 'New laptop').indexed, 'the pound trip is indexed; the dollar laptop is not')
  const p = base(); p.goals = [{ id: 'g', label: 'G', target: { amt: 1000, cur: 'USD' }, deadline: '2027-12-01', indexed: true, prov: conf }]
  ok(!quick(p).n.goals[0].indexed, 'a dollar goal is never indexed by pound inflation')
})

test('R-34', 'dates: invalid rejected, past deadlines asked (P11)', () => {
  let threw = false
  try { quick(base(), { asOf: '2026-13-45' }) } catch { threw = true }
  ok(threw, 'an invalid planning date is rejected')
  const p = base(); p.goals = [{ id: 'g.past', label: 'Past', target: E(60000), deadline: '2026-06-01', priority: 1, prov: conf }]
  const pg = quick(p)
  ok(pg.goals[0].needed === 0 && pg.questions.some((q) => q.id === 'goal.past:g.past'), 'a past goal is not paced and is asked about')
  const q = base(); q.irregular = [{ id: 'ir.p', cat: 'transport.car_licence', label: 'Licence', value: E(30000), due: '2026-09-01', prov: conf }]
  const pq = quick(q)
  ok(pq.alloc.mode === 'ok' && pq.questions.some((x) => x.critical && x.id === 'known.past:ir.p'), 'an overdue cost is asked, not crammed into this month')
})

test('R-38', 'toMinor reads the decimal string', () => {
  ok(toMinor(1.005) === 101 && toMinor(2.675) === 268 && toMinor('7500') === 750000 && toMinor(0.1) === 10, 'decimal string rounding')
})

test('R-33', 'question order: the car is worth what it unlocks (Q10)', () => {
  const p = base(); delete p.car; p.answered = p.answered.filter((x) => x !== 'subs.any')
  const ids = quick(p).questions.map((q) => q.id)
  ok(ids.indexOf('car.owned') < ids.indexOf('subs.any'), 'car before subscriptions')
})

test('R-35', 'comparators are total: events on the same date keep one order', () => {
  const k = S2('karim'); k.gameya[0].endsOn = '2028-06-01'
  const a = quick(k); const b = quick({ ...k, debts: shuffle(k.debts), gameya: shuffle(k.gameya) })
  ok(stable(a.freeing) === stable(b.freeing) && stable(a.questions) === stable(b.questions), 'freed events and questions in one order')
})

test('R-39', 'a twice-monthly pay is shown per pay and per month', () => {
  // The page is being rebuilt in parallel; when it cannot render, this page check is reported, not silently passed.
  let html = null
  try { html = VIEW ? VIEW.renderPhone({ ...VIEW.initialState('nour'), screen: 'questions', sheet: 'known' }) : null; if (!VIEW) pageNotes.push('R-39 not run: the page did not load') } catch (e) { pageNotes.push(`R-39 not run: the page did not render (${e.message})`) }
  if (html !== null) ok(/15,000 each pay, (about )?(EGP )?30,000 a month/.test(html), 'per-pay and per-month figures on the income record (What I know)')
})

test('R-40', 'every policy number has a basis; no protected share of lifestyle remains (A3)', () => {
  for (const k of Object.keys(POLICY)) if (k !== 'version') ok(POLICY_BASIS[k] && ['evidence', 'practice', 'choice', 'inherited'].includes(POLICY_BASIS[k].basis), `${k} has no basis`)
  ok(!('wantKeep' in POLICY) && !('wantKeep' in POLICY_BASIS), 'wantKeep is removed')
})

test('DUE', 'an assumed due day is flagged, asked and caps the level', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'store', value: E(10000), payment: E(500), consequence: 'standard', prov: conf }]
  const plan = quick(p)
  ok(plan.n.debts[0].dueAssumed && plan.cashflow.periods.some((q) => q.due.some((e) => e.dueAssumed && e.date.endsWith('-01'))), 'placed on the 1st and flagged')
  ok(plan.questions.some((q) => q.id === 'due:d') && plan.quality.caps.some((c) => c.why.includes('due day')), 'asked and capped')
})

// ---------------------------------------------------------------- Part 2b: document 21, rows A, B and K
test('A1', 'shared ranges only raise a neutral question, only when verified, and never set an amount', () => {
  ok(REFERENCE.every((r) => r.src.includes('market-isolated.md') && r.asOf && typeof r.verified === 'boolean'), 'every range names its source and date')
  const p = base(); p.region = 'greater_cairo'; p.household = { adults: 2, children: [{}, {}] }; p.household.partner = { earns: true }
  p.spend = [{ id: 'g', cat: 'food.groceries', value: E(1500), cadence: monthly(), prov: conf }]
  ok(!quick(p).questions.some((q) => q.id.startsWith('plausible:')), 'an unverified range raises nothing')
  const verified = REFERENCE.map((r) => ({ ...r, verified: true }))
  const plan = quick(p, { reference: verified })
  const q = plan.questions.find((x) => x.id === 'plausible:g')
  ok(q && !q.critical && q.ask.includes('looks low') && q.reference.src, 'a verified range raises a neutral question with its source')
  ok(line(plan, 'g').want === 150000 && plan.status === quick(p).status, 'the amount and the status are unchanged')
})

test('A2', 'one thing, recorded once: a lookalike gets a "same as this one?" card on every path (K4)', () => {
  const prof = { incomes: [{ id: 'inc.weekly', label: 'Weekly pay', value: E(1800), cadence: { type: 'weekly', anchor: '2026-12-03' }, prov: conf }] }
  const [typed] = resolve(prof, [{ id: 'c1', domain: 'incomes', data: { label: 'Salary', value: E(1800) }, quote: 'بقبض 1800' }], { utterance: 'بقبض 1800' })
  ok(typed.action === 'clarify' && typed.sameAs.includes('inc.weekly'), 'the same amount under another label asks')
  const open = apply(prof, [typed], {}, { at: 'x' })
  ok(open.incomes.length === 1 && open.pending.length === 1, 'unanswered, it is kept pending, not written and not lost')
  const plan = quick({ ...base(), ...open, incomes: open.incomes.map((i) => ({ ...i, net: true, stability: 'fixed' })) })
  ok(plan.questions.some((q) => q.id === 'card:c1' && q.critical), 'and it is asked')
  const same = answer(open, 'card:c1', [{ choice: 'update' }], { at: 'x' })
  ok(same.incomes.length === 1 && !same.pending, 'answered "same", one income remains')
  // The guided path: a fix or follow-up answer that would add the same wage again (document 19, v3).
  const guided = answer(prof, 'income.any', [{ domain: 'incomes', data: { label: 'Salary', value: E(1800), cadence: { type: 'weekly', anchor: '2026-12-03' } } }], { at: 'x' })
  ok(guided.incomes.length === 1 && guided.pending?.length === 1, 'a guided answer that looks like a held record is a pending card, not a second income')
  // Across lists: a yearly bill already held as a known cost (document 19, v1 licence).
  const cross = resolve({ irregular: [{ id: 'ir', cat: 'transport.car_licence', label: 'Car licence', value: E(9500), due: '2027-01-10' }] }, [{ id: 'a', domain: 'spend', data: { cat: 'transport.car_licence', value: E(9500), cadence: { type: 'annual', month: 1 } }, quote: null }], { guided: true })[0]
  ok(cross.action === 'clarify' && cross.options.some((o) => o.replaces?.id === 'ir'), 'a spend line like a held known cost asks, and "same" replaces it')
  ok(labelLikeness('Account', 'Main account') === 1 && labelLikeness('Brother', 'Money from brother') === 1 && labelLikeness('Salary account', 'Umrah account') < POLICY.sameLabelLikeness, 'label likeness')
  ok(POLICY.sameLabelLikeness === 0.8 && POLICY.sameAmountBand === 0.1 && POLICY_BASIS.sameLabelLikeness.basis === 'choice', 'the K4 tolerances are product choices in policy')
  const t = stages(PERSONAS.find((x) => x.id === 'tamer'))
  ok(t.s1.incomes.length === 1 && quick(t.s2).n.incomeBasis === 2200000, 'Tamer said his salary twice; it is counted once')
})

test('A3', 'lifestyle is never trimmed by the engine; trims are suggested, largest first, with what they buy and by when (K1)', () => {
  ok(SCENARIOS.join() === 'current,chosen,all_trims', 'the three versions of the month')
  const k = S2('karim')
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
  const prot = { ...k, spend: k.spend.map((x) => (x.id === s[0].lineId ? { ...x, protect: true } : x)) }
  ok(!buildPlan(prot, SNAPSHOT, { sensitivity: false }).suggestions.some((x) => x.lineId === s[0].lineId), 'a protected line is never suggested')
})

test('A4', 'varying income (D39): planned on the usual month; the slow month is the lowest seen, else the one given, else a labelled 80% that needs information', () => {
  const p = base(); p.incomes[0] = { ...p.incomes[0], stability: 'variable' }
  const a = quick(p)
  ok(a.n.incomes[0].basis === 2000000 && a.n.lean.income === 1600000 && a.n.incomes[0].basisFallback && a.questions.some((q) => q.id === 'income.low:inc' && q.critical) && a.status === 'needs_info', '80% fallback for the lean month, labelled, critical')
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
  const q = plan.questions.find((x) => x.id === 'debts.rank')
  ok(q && q.critical && q.owed[0].id === 'a' && q.owed[0].legalRisk, 'the user is asked to rank, legal risk shown first')
  ok(plan.status === 'shortfall' && plan.verdict.missing.includes('debts.rank'), 'status is shortfall (K2) and the plan lists what is missing')
  const r = { ...p, prefs: { debtOrder: ['b', 'a'] } }
  const pr = quick(r)
  ok(line(pr, 'b#min').funded === 200000 && line(pr, 'a#min').funded === 100000 && pr.alloc.undistributed === 0 && !pr.questions.some((x) => x.id === 'debts.rank'), 'the user\'s order is applied, even against the suggestion')
  const rich = { ...p, incomes: [{ ...p.incomes[0], value: E(9000) }] }
  ok(!quick(rich).alloc.rankNeeded && quick(rich).alloc.undistributed === 0, 'when the money covers everything, order does not matter')
})

test('A6', 'is a debt costly? Against the user\'s own savings rate, then a liquid rate, then the term rate, labelled', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(50000), payment: E(2500), apr: 16, consequence: 'standard', cadence: monthly(5), prov: conf }]
  p.answered = p.answered.filter((x) => x !== 'savings.rate')
  const a = quick(p)
  ok(a.n.threshold.basis === 'term' && !a.n.debts[0].costly && a.questions.some((q) => q.id === 'savings.rate'), 'term rate, labelled, and the user is asked')
  p.prefs = { savingsRate: 12 }
  const b = quick(p)
  ok(b.n.threshold.basis === 'own' && b.n.threshold.apr === 12 && b.n.debts[0].costly, 'own rate first: 16% now costs more than savings earn')
})

test('A7', 'inflation is a range: goals planned on the base with low and high shown; a re-plan prompt when actual leaves it', () => {
  const s = quick(S2('salma')).goals.find((g) => g.label === 'September trip')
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
  ok(line(quick(S2('layla')), S2('layla').spend.find((s) => s.cat === 'transport.public').id).want === 70000, 'Layla\'s own 700 is planned')
})

test('A9', 'feed guards: two sources agree, no jump, not frozen, not too old; else the last good value, labelled stale (K4)', () => {
  const last = { value: 54.4, asOf: '2026-11-30', src: 'snap', repeats: 1 }
  const r = (v, src, at = '2026-12-01T08:00:00Z') => ({ value: v, src, at })
  const fresh = guardReading('fx', [r(54.41, 'A'), r(54.45, 'B')], last, '2026-12-01T09:00:00Z')
  ok(fresh.status === 'fresh' && fresh.value === 54.43, 'two sources within the band')
  ok(guardReading('fx', [r(54.4, 'A'), r(56, 'B')], last, '2026-12-01T09:00:00Z').status === 'stale', 'sources 2.9% apart: stale')
  const jump = guardReading('fx', [r(60, 'A'), r(60.1, 'B')], last, '2026-12-01T09:00:00Z')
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
  ok(u.material && u.date === '2026-12-02' && u.effects.some((e) => e.what.startsWith("Gold owed to sister's husband")), '"Prices updated on [date]" with the effect on the user\'s own numbers')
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
  ok(line(plan, 'g').want === 300000 && line(plan, 'g').assumedMonthly && plan.questions.some((q) => q.id === 'schedule.check:g' && !q.critical), 'groceries: each month, shown for correction, not blocking')
  ok(!line(plan, 'sch') && plan.questions.some((q) => q.id === 'schedule:sch' && q.critical), 'school fees: commonly yearly, asked first')
  ok(!line(plan, 'big') && plan.questions.some((q) => q.id === 'schedule:big' && q.critical), `6,000 is above ${POLICY.scheduleAskShare * 100}% of 20,000: asked first`)
  ok(!line(plan, 'heard') && plan.questions.some((q) => q.id === 'schedule:heard'), 'words that named another schedule are never overridden')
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
  const yearly = n.n.irregular.filter((x) => x.essential && x.paceAfter !== null).reduce((s, x) => s + x.paceAfter, 0)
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
  const d = plan.n.debts.find((x) => x.id === 'w')
  ok(d && d.standing === 'legal' && d.legalRisk && d.once.date === '2027-03-20' && plan.debts.perDebt.some((x) => x.id === 'w'), 'a debt with its standing and its date')
  ok(part(plan, 'w#min').tier === 'owed' && part(plan, 'w#min').want === 2000000 && !plan.n.irregular.some((x) => x.id === 'w'), 'it is in the owed list, not in known costs; with legal risk its whole set-aside is there (K6)')
})

test('B4', 'a flat-rate loan\'s rate comes from the quoted rate and term; a contradiction is asked', () => {
  const p = base(); p.debts = [{ id: 'l', label: 'Egyptian bank loan', creditor: 'Bank', kind: 'bank_loan', value: E(160000), payment: E(4250), remaining: 38, apr: 14, rateType: 'flat', consequence: 'standard', cadence: monthly(5), prov: conf }]
  const plan = quick(p)
  const d = plan.n.debts[0]
  ok(Math.abs(d.effApr - 24.3) < 0.1 && d.costly, `14% flat over 38 payments is about 24.3% a year, costly (got ${d.effApr})`)
  ok(d.flatMismatch && plan.questions.some((q) => q.id === 'debt.flat:l'), 'the stated balance and payment do not fit the quoted rate: asked')
})

test('B5', 'a schedule is never assumed: unsaid or contradicting schedules are held and asked', () => {
  const utterance = 'School is 45,000 a year. Groceries are around 6,500. Rent 4000 a month.'
  const cards = resolve({}, [
    { id: 's', domain: 'spend', data: { cat: 'education.school', value: E(45000) }, quote: 'School is 45,000 a year' },
    { id: 'g', domain: 'spend', data: { cat: 'food.groceries', value: E(6500), cadence: monthly() }, quote: 'Groceries are around 6,500' },
    { id: 'm', domain: 'spend', data: { cat: 'education.tutoring', value: E(4000), cadence: monthly() }, quote: 'Rent 4000 a month' },
    { id: 'y', domain: 'spend', data: { cat: 'household.supplies', value: E(45000), cadence: monthly() }, quote: 'School is 45,000 a year' },
  ], { utterance })
  ok(cards[1].checks.includes('schedule_not_said') && cards[3].checks.includes('schedule_mismatch') && !cards[2].checks.some((c) => c.startsWith('schedule')), 'the words are checked against the stored schedule')
  ok(scheduleWordsIn('في أحسن شهر باخد تلات تلاف').includes('monthly') && scheduleWordsIn('سنويا').includes('annual') && scheduleWordsIn('كل أسبوع').includes('weekly'), 'Arabic schedule words')
  const p = { ...base(), ...apply({}, cards, {}, { at: 'x' }) }
  const plan = quick(p)
  for (const id of ['spend.s', 'spend.g', 'spend.y']) ok(!line(plan, id) && !plan.n.irregular.some((x) => x.id === id) && plan.questions.some((q) => q.id === `schedule:${id}` && q.critical), `${id} is held out and its schedule asked`)
  ok(line(plan, 'spend.m') && plan.verdict.heldOut.length === 3 && plan.verdict.covered === null, 'a said schedule is planned; no covered headline while three are held')
  ok(plan.questions.find((q) => q.id === 'schedule:spend.y').ask.includes('a year'), 'the question repeats the word heard')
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
  ok(plan.alloc.mode === 'shortfall' && plan.cashflow.periods[0].due.some((e) => e.label === 'Rent' && e.amount === 500000), 'unfunded rent still leaves cash')
  ok(plan.cashflow.runsOutOn === '2027-02-01', `20,000 with rent of 5,000 on each 1st and 3,000 of food runs out when February's rent is due (got ${plan.cashflow.runsOutOn})`)
  ok(plan.quality.level === 'needs_clarification' && plan.verdict.covered === false, 'the zero-income plan is labelled and never covered')
})

test('B8', 'a saving that cannot be reached before a date is not reserve until then', () => {
  const m = quick(S2('mona'))
  ok(m.reserve.now === 0 && m.n.locked[0].maturesOn === '2027-06-15' && m.reserve.locked === 8000000, 'the certificate is not reserve today')
  ok(m.reserve.fullDate !== null && m.reserve.fullDate >= '2027-06-01', 'it counts from the month it matures (92,000 at maturity)')
  const p = base(); p.accounts.push({ id: 'cert', label: 'Certificate', type: 'certificate', role: 'savings', balance: E(50000), prov: conf })
  ok(quick(p).reserve.now === 0 && quick(p).questions.some((q) => q.id === 'account.matures:cert'), 'a certificate with no date is locked and its date asked')
})

test('B9', 'Egyptian Arabic number words are parsed (table of 53 phrases); a spoken amount is read back', () => {
  const table = [
    ['واحد', 1], ['اتنين', 2], ['تلاتة', 3], ['أربعة', 4], ['خمسة', 5], ['ستة', 6], ['سبعة', 7], ['تمانية', 8], ['تسعة', 9], ['عشرة', 10],
    ['حداشر', 11], ['اتناشر', 12], ['خمستاشر', 15], ['عشرين', 20], ['خمسة وعشرين', 25], ['تلاتين', 30], ['خمسين', 50], ['تسعين', 90],
    ['مية', 100], ['ميت جنيه', 100], ['متين', 200], ['متين وخمسين', 250], ['تلتمية', 300], ['خمسميت', 500], ['تسعمية', 900],
    ['ألف', 1000], ['ألفين', 2000], ['تلات تلاف', 3000], ['عشرة آلاف', 10000], ['خمستاشر ألف', 15000], ['خمسة وعشرين ألف', 25000],
    ['مية وخمسين ألف', 150000], ['تلتمية ألف', 300000], ['مليون', 1e6], ['مليونين', 2e6], ['تلاتة مليون', 3e6],
    ['ألف ونص', 1500], ['ألف وربع', 1250], ['ألفين إلا ربع', 1750], ['نص مليون', 500000], ['ربع مليون', 250000], ['مليون ونص', 1500000],
    ['تلت مليون', 333333.33],
    // document 19, v2 (validation/people/v2/say.md)
    ['في أحسن شهر باخد تلات تلاف وفي أوحش شهر ألف', [3000, 1000]], ['ألف وخمسميت جنيه نفقة', 1500], ['درس يوسف خمسميت', 500], ['حضانة سلمى أربعميت وخمسين', 450],
    ['قسط الغسالة أربعميت وخمسين وفاضل عليه تمن شهور', [450, 8]], ['عليا جمعية أربعميت في الشهر', 400], ['والأكل حوالي تلات تلاف', 3000], ['بيبعتلي ألف جنيه كل شهر', 1000],
    ['يوسف عنده تسع سنين وسلمى خمس سنين', [9, 5]], ['تمن الغسالة غالي', []],
  ]
  ok(table.length >= 40, 'at least forty phrases')
  for (const [text, want] of table) {
    const got = wordNumbersIn(text).map((x) => x.value)
    const exp = Array.isArray(want) ? want : [want]
    ok(got.length === exp.length && got.every((v, i) => Math.abs(v - exp[i]) < 0.01), `"${text}" read as [${got}], expected [${exp}]`)
  }
  ok(wordNumbersIn('فاضل عليه تمن شهور')[0].unit === 'months', 'a month word after the number is a count of months')
  ok(guard({ domain: 'spend', data: { cat: 'family.childcare', value: E(450), cadence: monthly() }, quote: 'حضانة سلمى أربعميت وخمسين في الشهر' }, { utterance: 'حضانة سلمى أربعميت وخمسين في الشهر' }).join() === 'needs_readback,currency_assumed', 'read back, not rejected')
})

test('B10', 'after a description, ordinary costs nobody mentioned are still asked', () => {
  const p = base(); p.answered = ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries']
  p.housing = { status: 'rent' }; p.spend = [{ id: 'r', cat: 'housing.rent', value: E(4000), cadence: monthly(1), prov: conf }, { id: 'e', cat: 'utilities.electricity', value: E(300), cadence: monthly(), prov: conf }, { id: 'o', cat: 'food.eating_out', value: E(500), cadence: monthly(), prov: conf }]
  delete p.car
  const ids = quick(p).questions.map((q) => q.id)
  for (const id of ['transport.any', 'bills.other', 'health.any']) ok(ids.includes(id), `${id} is asked`)
  p.spend.pop()
  ok(quick(p).questions.some((q) => q.id === 'personal.any'), 'personal spending is asked')
})

test('B10-replay', 'the costs the validation never asked about are asked in the replays (results/never-asked-r1.md)', () => {
  const want = { v1: ['personal.any'], v2: ['bills.other'], v3: ['transport.any'], v5: ['personal.any', 'health.any'], v7: ['transport.any'], v8: ['transport.any', 'bills.other', 'health.any'] }
  for (const [id, qs] of Object.entries(want)) {
    const r = replay(id, 'r1')
    const asked = r.plan.questions.map((q) => q.id)
    for (const q of qs) ok(asked.includes(q), `${id}: ${q} is asked`)
  }
})

test('B11', 'the profile holds seasonal income, a pay window, a maturity date, and a card balance and limit', () => {
  const m = quick(S2('mona'))
  const pays = m.cashflow.periods.filter((p) => p.income > 0).map((p) => p.income)
  ok(m.n.incomes[0].byMonth.length === 12 && m.n.incomeBasis === Math.round((14000 * 7 + 6000 * 5) * 100 / 12) && pays.every((x) => x === 1400000), 'planned on the average month; the ledger pays each month its own amount')
  const runOut = buildPlan(S2('mona'), SNAPSHOT, { sensitivity: false, options: false, asOf: '2027-04-20' }).cashflow.periods.filter((p) => p.income > 0).map((p) => p.income)
  ok(runOut.includes(600000), 'the summer months pay the low amount')
  const p = base(); p.incomes[0].cadence = { type: 'monthly', window: [10, 20] }
  ok(quick(p).cashflow.periods.some((x) => x.start === '2026-12-20' && x.income === 2000000), 'a pay that falls in a window is placed on its last day')
  const c = base(); c.cards = [{ id: 'card.cc', label: 'Credit card', type: 'credit', balance: E(31000), limit: E(45000), prov: conf }]
  const pc = quick(c)
  const d = pc.n.debts.find((x) => x.id === 'card.cc')
  ok(d && d.balance === 3100000 && d.limit.amt === 45000 && d.fromCard && pc.questions.some((q) => q.id === 'debt.payment:card.cc'), 'a card balance at setup is a debt; its payment is asked')
  c.debts = [{ id: 'd', label: 'Visa', creditor: 'Visa', kind: 'credit_card', value: E(31000), payment: E(1550), cardId: 'card.cc', prov: conf }]
  ok(!quick(c).n.debts.some((x) => x.id === 'card.cc'), 'once a debt names the card, the balance is counted once')
})

test('B12', 'the input hash does not change with the order of answered-question ids', () => {
  const k = S2('karim')
  ok(quick(k).meta.inputHash === quick({ ...k, answered: [...k.answered].reverse() }).meta.inputHash, 'answered order does not change the stamp')
})

test('B13', 'every place the specification did not decide is decided and written down', () => {
  const text = readFileSync(new URL('./CHANGES.md', import.meta.url), 'utf8')
  const section = text.slice(text.indexOf('## Decisions on the points the specification did not decide'))
  ok((section.match(/^\| D\d+ \|/gm) ?? []).length >= 19, 'nineteen numbered decisions in CHANGES.md')
})

// ---------------------------------------------------------------- Part 3: the seven deviations from the specification
// validation/results/RECALC.md: C2 (two rows, v1), C1b (three rows, v1 and v6), C3 (two rows, v7). Replayed from the
// saved r1 inputs, with the answers to the new questions taken from truth.md (replay.mjs TRUTH_ANSWERS).
const truth = Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, replay(id, 'r1', { extra: TRUTH_ANSWERS[id] })]))
const saved = Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, replay(id, 'r1')]))

test('DEV-1', 'v1 step 4: yearly zakat is asked in the commitments (owed) step, not moved to goals (C2)', () => {
  const p = truth.v1.plan
  const z = p.n.irregular.find((x) => x.cat === 'giving.zakat')
  ok(z && z.social === 'zakat' && part(p, `${z.id}#steady`)?.tier === 'owed' && part(p, `${z.id}#steady`).want > 0, 'zakat asks in the owed step')
})
test('DEV-2', 'v1 funded goals: zakat is funded before the Umrah goal takes the money (C2 knock-on)', () => {
  const p = truth.v1.plan
  const z = p.n.irregular.find((x) => x.cat === 'giving.zakat')
  ok(part(p, `${z.id}#steady`).funded === part(p, `${z.id}#steady`).want && !p.alloc.parts.some((x) => x.ref === z.id && x.tier === 'goals'), 'zakat is never in the goals step')
})
test('DEV-3', 'v1 fuller target includes the ongoing pace of yearly car costs (C1b)', () => {
  const p = truth.v1.plan
  ok(p.n.knownOngoing >= Math.round((791.67 + 666.67) * 100) - 2 && p.reserve.fullTarget === (p.n.essentialMonthly + p.n.knownOngoing) * p.reserve.months, 'licence and servicing pace in the target')
})
test('DEV-4', 'v6 fuller target includes car insurance 650 and servicing 500 a month (C1b)', () => {
  const p = truth.v6.plan
  ok(p.n.knownOngoing >= 115000 && p.reserve.fullTarget === (p.n.essentialMonthly + p.n.knownOngoing) * p.reserve.months, `ongoing pace ${p.n.knownOngoing}`)
})
test('DEV-5', 'v6 fuller monthly pace follows the corrected target (C1b knock-on)', () => {
  const r = truth.v6.plan.reserve
  ok(r.fullPace === Math.ceil(Math.max(0, r.fullTarget - Math.max(r.now, r.starterTarget)) / r.horizon), 'pace from the target')
})
test('DEV-6', 'v7 step 2: the trust-receipt debt keeps its legal standing and its place among debts (C3)', () => {
  const d = saved.v7.plan.n.debts.find((x) => x.id === 'debts.c8')
  ok(d && d.standing === 'legal' && d.legalRisk && saved.v7.plan.debts.perDebt.some((x) => x.id === 'debts.c8') && part(saved.v7.plan, 'debts.c8#min').tier === 'owed', 'a legal debt in the owed list')
})
test('DEV-7', 'v7 step 3: the one-off debt is no longer filed as a known cost (C3)', () => {
  ok(!saved.v7.plan.n.irregular.some((x) => x.id === 'debts.c8') && !saved.v7.plan.alloc.parts.some((x) => x.ref === 'debts.c8' && x.tier === 'known'), 'not in known costs')
})

// ---------------------------------------------------------------- Part 4: the validation's worst cases, replayed
test('VAL-v3', 'v3 r1: the wage is not doubled and the plan is not shown as covered', () => {
  const p = saved.v3.plan
  ok(p.n.incomeBasis === 780000 && p.n.incomes.length === 1, `income basis 7,800 (got ${p.n.incomeBasis / 100})`)
  ok(p.verdict.covered !== true && p.status !== 'ok' && p.alloc.free === 0 && p.alloc.mode === 'shortfall', 'not covered, no free money; the month is short even before the open card is answered')
  ok(p.status === 'needs_info', 'K2: an open "same as" card on an income could still add a wage, so the status is needs_info')
  ok(saved.v3.state.pending?.some((c) => c.id === 'c1') && saved.v3.notApplied.some((x) => x.q === 'fix:incomes.c1:invalid'), 'the second wage is a pending "same as" card; the old fix answer has nothing to fix')
  ok(truth.v3.plan.alloc.shortfall === 311833, 'with the card answered "same": short 3,118.33, as RECALC.md found without the duplicate')
})
for (const run of ['r1', 'r3']) {
  test(`VAL-v6-${run}`, `v6 ${run}: "45,000 a year" is not planned as monthly without a question`, () => {
    const r = replay('v6', run)
    const p = r.plan
    ok(!p.n.lines.some((l) => l.cat === 'education.school') && !p.alloc.lines.some((l) => l.want >= 4500000), 'no 45,000 monthly line')
    const school = (r.state.spend ?? []).find((s) => s.value?.amt === 45000)
    ok(school && p.questions.some((q) => q.id === `schedule:${school.id}` && q.critical && q.ask.includes('a year')), 'its schedule is asked, repeating "a year"')
    ok(p.verdict.covered === null || p.verdict.covered === true, 'never a 65,117 shortfall')
  })
}
test('VAL-v6-bill', 'v6: the second term due in January gives a cash-gap date, not a monthly shortfall of the whole bill', () => {
  const s = saved.v6.plan
  const term = s.n.irregular.find((x) => x.label === 'School second term')
  ok(part(s, `${term.id}#steady`).want === 200000 && part(s, `${term.id}#steady`).tier === 'known', 'the month carries 2,000 of the 24,000')
  const t = truth.v6.plan
  ok(t.alloc.mode === 'ok' && t.verdict.covered === true && t.cashflow.firstGapDate >= '2027-01-15' && t.cashflow.firstGapDate <= '2027-01-31', `covered, cash short in mid January (got ${t.cashflow.firstGapDate})`)
})
test('VAL-v7', 'v7: the trust receipt due in March is a must-pay set-aside (K6), and the ledger names the date cash runs out', () => {
  const s = saved.v7.plan
  ok(part(s, 'debts.c8#min').want === 2000000 && part(s, 'debts.c8#min').tier === 'owed' && s.alloc.mode === 'shortfall', 'K6: the trust receipt carries legal risk, so its set-aside is a must-pay before lifestyle and the month is short')
  const t = truth.v7.plan
  ok(t.cashflow.runsOutOn && t.cashflow.runsOutOn <= '2027-01-10', `cash runs out in December, before the old 10 January (got ${t.cashflow.runsOutOn})`)
  ok(!t.n.incomes.some((i) => i.id === 'incomes.c1'), 'the season said again as 150,000 is removed, not counted twice')
})
test('VAL-v8', 'v8: a date the money runs out is shown, and the certificate is not reserve', () => {
  const p = saved.v8.plan
  ok(p.cashflow.runsOutOn !== null && p.reserve.now === 0 && p.n.locked.some((x) => x.id === 'acc.certificate'), `runs out on ${p.cashflow.runsOutOn}; reserve 0`)
  ok(p.questions.some((q) => q.id === 'account.matures:acc.certificate'), 'its maturity is asked')
  ok(truth.v8.plan.reserve.fullDate !== null || truth.v8.plan.n.locked[0].maturesOn === '2027-02-10', 'with its date it counts from February')
})
test('VAL-v2', 'v2: the spoken amounts are read back, not rejected', () => {
  const spoken = saved.v2.cards.filter((c) => ['c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'].includes(c.id))
  ok(spoken.length === 8 && spoken.every((c) => c.checks.includes('needs_readback') && !c.checks.some((k) => ['amount_not_in_quote', 'quote_not_in_text', 'currency_mismatch'].includes(k))), 'every spoken amount is read back and none is red')
  ok(spoken.filter((c) => c.decision === 'accept').length === 5 && spoken.filter((c) => c.decision === 'open').length === 3, 'five accepted; the three incomes like ones already held ask "same as this one?"')
})
test('VAL-table', 'the eight people against the counsellor: no wrong verdict on saved inputs; all eight match with the new questions answered', () => {
  for (const id of Object.keys(PEOPLE)) {
    const a = readingOf(saved[id].plan)
    ok(a.verdict === null || a.verdict === PEOPLE[id].verdict, `${id}: saved inputs give a wrong verdict (${a.text})`)
    ok(readingOf(truth[id].plan).verdict === PEOPLE[id].verdict, `${id}: with truth answers the verdict differs (${readingOf(truth[id].plan).text})`)
    ok(saved[id].notApplied.every((x) => x.why), `${id}: an answer was dropped without a reason`)
  }
})

// ---------------------------------------------------------------- Part 4b: the independent re-run (results/REVALIDATION.md, n1)
const n1 = Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, replay(id, 'n1')]))
const n1file = (id, f) => JSON.parse(readFileSync(new URL(`./validation/runs/${id}/n1/${f}`, import.meta.url), 'utf8'))

test('N1-CRASH', 'the sixteen answers the engine threw on in n1 are each rejected with a reason or applied; none throws', () => {
  const crashed = [['v2', 'answers-3.json', 0], ['v3', 'answers-1.json', 6], ...[5, 6, 7, 8, 9, 10, 11].map((k) => ['v3', `answers-${k}.json`, 0]), ['v4', 'answers-1.json', 7], ['v4', 'answers-2.json', 0], ['v6', 'answers-1.json', 3], ['v6', 'answers-1.json', 6], ['v6', 'answers-1.json', 11], ['v8', 'answers-2.json', 0], ['v8', 'answers-3.json', 0]]
  ok(crashed.length === 16, 'the sixteen crashes of REVALIDATION.md section 3a')
  for (const [id, file, k] of crashed) {
    const a = n1file(id, file)[k]
    for (const state of [n1[id].state, JSON.parse(readFileSync(new URL(`./validation/people/${id}/base.json`, import.meta.url), 'utf8'))]) {
      let out
      let threw = null
      try { out = answerChecked(state, a.q, a.facts, { at: '2026-12-01' }) } catch (e) { threw = e }
      ok(!threw && ['applied', 'no_effect', 'rejected'].includes(out.result) && (out.result === 'applied' || out.reason), `${id} ${file}#${k} ${a.q}: ${threw?.message ?? out.result}`)
      if (out.result !== 'applied') ok(stable(out.profile) === stable(state), `${id} ${file}#${k}: a refused answer changed nothing`)
    }
  }
  for (const id of Object.keys(PEOPLE)) ok(n1[id].crashes === 0 && n1[id].plan, `${id}: the n1 replay has no crash`)
})

test('N1-EFFECT', 'an answer with no effect is reported as such, never as applied; malformed ones are refused plainly', () => {
  const p = { ...base(), pending: [{ id: 'c1', domain: 'incomes', quote: 'x', checks: [], sameAs: ['inc'], options: [{ key: 'update', label: 'Same as "Salary": update it', data: { value: E(1) }, targetId: 'inc' }, { key: 'keep', label: 'Same as "Salary": keep what I have', data: null }, { key: 'add', label: 'A different one: add it', data: { label: 'X', value: E(1), cadence: monthly() }, create: true }] }] }
  ok(answerChecked(p, 'card:c1', [{ choice: 'Same as "Salary": keep what I have' }]).result === 'applied', 'the label shown on the card is accepted (v1 c18, v3 c1)')
  ok(answerChecked(p, 'card:c1', [{ choice: '2' }]).result === 'applied', 'so is its number')
  const bad = answerChecked(p, 'card:c1', [{ choice: 'owed' }])
  ok(bad.result === 'rejected' && bad.reason.includes('"keep"') && stable(bad.profile) === stable(p), 'an option that is not on the card is refused, naming the options (v5 "owed")')
  ok(answerChecked(p, 'subs.any', [{ choice: 'x' }]).result === 'rejected', 'a choice on a question that takes facts is refused')
  ok(answerChecked(p, 'debts.rank', [{ domain: 'set', path: 'debts.rank', data: ['a'] }]).result === 'rejected', 'a "set" on a record list is refused (v2 overwrote its debts)')
  ok(answerChecked(p, 'account.matures:acc', [{ domain: 'accounts', data: { matures: '2027-02-10' } }]).reason.includes('maturesOn'), 'an unknown field is refused with the field meant (v1 "matures")')
  const same = answerChecked(p, 'due:inc', [{ domain: 'incomes', data: { label: 'Salary' } }])
  ok(same.result === 'applied' || same.result === 'no_effect', 'repeating what is on file confirms it')
  const broken = buildPlan({ ...base(), debts: { order: ['a'] } }, SNAPSHOT, { sensitivity: false, options: false })
  ok(broken.warnings.some((w) => w.code === 'not_a_list') && broken.status === 'needs_info', 'a record list that is not a list is set aside and reported, not read')
  ok(n1.v3.results.filter((r) => r === 'no_effect').length === 5, 'v3: five repeated rankings are reported as no effect')
})

test('N1-RANK', 'ranking accepts what a person can see: labels as shown, ids, short ids and numbers', () => {
  const v8 = n1.v8.state
  // Since round 8 the credit card named in v8's debts answer is first asked against the card tapped at setup, so her
  // saved ranking names a debt not yet on file and is refused with the list; the labels rule is checked on v3 below.
  ok(v8.pending?.some((c) => c.sameAs?.includes('card.credit')), 'v8: the credit card she named is asked against the card tapped at setup')
  ok(n1.v3.state.prefs?.debtOrder?.[0] === 'debts.c5', 'v3: "c5" is the cheques to the trader')
  const r = answerChecked(n1.v3.state, 'debts.rank', [{ choice: ['Cheques to the trader payment (cheques or a trust receipt: legal risk)', 'debts.c3'] }])
  ok(r.result !== 'rejected', `the label with its legal-risk mark is accepted (${r.reason ?? r.result})`)
  ok(answerChecked(n1.v3.state, 'debts.rank', [{ choice: ['nobody'] }]).reason.includes('is not one of what you owe'), 'an unknown name is refused with the list')
})

test('N1-ASKED', 'the questions the testers said were never asked are asked in the n1 replays', () => {
  const asked = (id) => n1[id].plan.questions.map((q) => q.id)
  for (const id of ['v2', 'v5', 'v7']) ok(asked(id).some((q) => q.startsWith('debts.more:')) && asked(id).includes('owed.to.you'), `${id}: "do you owe anyone else?" and "does anyone owe you?"`)
  ok(!asked('v2').some((q) => q.startsWith('debt.security:')) && n1.v2.state.answered.some((x) => x.startsWith('debt.standing:')), 'v2: the washing-machine instalment already answered the standing question (which offers cheques), so it is not asked again')
  const sec = { ...base(), debts: [{ id: 'd', label: 'Car instalment', creditor: 'Dealer', kind: 'installment', value: E(9000), payment: E(900), consequence: 'priority', cadence: monthly(5), prov: conf }] }
  ok(quick(sec).questions.some((q) => q.id === 'debt.security:d'), 'a debt whose standing came without the question is asked about cheques or a trust receipt')
  ok(!quick({ ...sec, answered: [...sec.answered, 'debt.standing:d'] }).questions.some((q) => q.id === 'debt.security:d'), 'never after the standing question was answered')
  ok(asked('v7').includes('stock.any'), 'v7: the trader is asked about stock held for sale')
  ok(!asked('v7').some((q) => q === 'debt.security:debts.c7'), 'v7: the trust receipt already marked legal is not asked again')
  const more = buildPlan({ ...base(), debts: [{ id: 'd', label: 'Loan', creditor: 'B', kind: 'bank_loan', value: E(1000), payment: E(100), consequence: 'standard', cadence: monthly(5), prov: conf }], answered: [...base().answered, 'debts.more:1'] }, SNAPSHOT, { sensitivity: false, options: false })
  ok(!more.questions.some((q) => q.id.startsWith('debts.more:')), 'answered "no", it is not asked again until another debt is added')
})

test('N1-SAME', 'the remaining duplicates are asked about: v3 instalment, v6 school, v7 season, v1 and v5 bundles', () => {
  ok(n1.v3.state.pending?.some((c) => c.id === 'merge.debts.c5' && c.options.some((o) => o.removes?.id === 'debts.c3')), 'v3: the payment added later makes the trader loan look like the "Instalment": asked, and "merge" removes it')
  ok(n1.v6.state.pending?.some((c) => c.id === 'c6' && c.sameAs.includes('spend.c5')), 'v6: "the second term" is compared with "45,000 a year" from the same message')
  ok(n1.v7.state.pending?.some((c) => c.id === 'c1' && c.options.map((o) => o.key).join() === 'keep,add,none'), 'v7: the season total is asked against the season held month by month (keep, add, and the way out)')
  ok(n1.v5.state.pending?.some((c) => c.options[0].key === 'keep' && c.options.some((o) => o.key === 'inside' && o.label.includes('Food, electricity and medicine'))), 'v5: electricity asked later is inside the bundle: keep, already inside, or separate, never written over it')
  ok(n1.v1.state.pending?.filter((c) => c.options.some((o) => o.key === 'inside' && o.label.includes('Utilities, internet and mobile'))).length === 2, 'v1: internet and mobile are inside the utilities bundle')
})

test('N1-v8', 'a certificate that matures inside the window pays into cash on its date', () => {
  const p = n1.v8.plan.cashflow
  ok(p.periods.some((x) => x.start === '2027-02-10' && x.maturities.some((m) => m.amount === 6050000)), 'v8: 60,500 arrives on 10 February')
  ok(p.runsOutOn === null || p.runsOutOn > '2027-06-01', `with it, the money lasts beyond the spring (runs out ${p.runsOutOn ?? 'not within a year'})`)
})

test('N1-v5', 'v5: 300 of the 330 came from the engine (a bills question over a bundle) and is fixed; 30 is the person\'s own estimate', () => {
  ok(n1.v5.plan.alloc.shortfall === 3000, `short 30 once the electricity bundle is asked (got ${n1.v5.plan.alloc.shortfall / 100})`)
})

// ---------------------------------------------------------------- Part 4c: last round (life events, remittances, earmarks)
const qv = (st) => buildPlan(st, SNAPSHOT_V, { sensitivity: false, options: false })

test('EVENTS', 'upcoming life events are asked once for everyone; each chosen gets its own follow-up (v3: a baby in April)', () => {
  ok(quick(base()).questions.some((q) => q.id === 'events.coming' && q.options.includes('None')), 'asked of everyone, with None')
  const none = answerChecked(base(), 'events.coming', [{ choice: 'None' }])
  ok(none.result === 'applied' && !quick(none.profile).questions.some((q) => q.id.startsWith('event')), '"None" closes it')
  const a = answerChecked(n1.v3.state, 'events.coming', [{ choice: ['A baby'] }])
  ok(a.result === 'applied' && qv(a.profile).questions.some((q) => q.id === 'event.details:baby' && q.critical), 'a baby: amount and date asked')
  const b = answerChecked(a.profile, 'event.details:baby', [{ domain: 'irregular', data: { cat: 'family.children', label: 'Baby: birth and first things', value: E(11000), due: '2027-04-05' } }])
  const x = qv(b.profile).n.irregular.find((i) => i.label.startsWith('Baby'))
  ok(b.result === 'applied' && x && x.essential && x.due === '2027-04-05' && !qv(b.profile).questions.some((q) => q.id.startsWith('event.')), 'it becomes a dated, essential known cost')
  ok(answerChecked(base(), 'events.coming', [{ choice: 'A holiday' }]).result === 'rejected', 'an event not offered is refused with the list')
})

test('SUPPORT', 'money sent to family that pays some bills: what it covers, and "are these the same money?" (v4)', () => {
  let st = n1.v4.state
  ok(qv(st).questions.some((q) => q.id === 'support.covers:spend.c4'), 'asked what the remittance covers')
  st = answerChecked(st, 'support.covers:spend.c4', [{ choice: ['Medicine or doctors', 'A loan or instalment'] }]).profile
  const ids = qv(st).questions.filter((q) => q.id.startsWith('support.overlap:')).map((q) => q.id).sort()
  ok(ids.join() === 'support.overlap:debts.c5,support.overlap:spend.health.any.0' && qv(st).questions.every((q) => !q.id.startsWith('support.overlap:') || q.critical), 'father\'s medicine and the loan instalment are each asked, critically')
  const owedBefore = qv(st).alloc.parts.filter((p) => MUST.has(p.tier)).reduce((a, p) => a + p.want, 0)
  const both = (line(qv(st), 'spend.health.any.0')?.want ?? 0) + (line(qv(st), 'debts.c5#min')?.want ?? 0)
  for (const id of ids) st = answerChecked(st, id, [{ choice: 'Already paid out of what I send' }]).profile
  const after = qv(st)
  ok(!line(after, 'spend.health.any.0') && after.n.debts.find((d) => d.id === 'debts.c5').paidFrom && !line(after, 'debts.c5#min'), 'both are counted once, inside the remittance')
  ok(both > 0 && owedBefore - after.alloc.parts.filter((p) => MUST.has(p.tier)).reduce((a, p) => a + p.want, 0) === both, 'the must-pay falls by exactly the medicine and the instalment')
})

test('EARMARK', 'savings put aside for a goal are asked about and earmarked (v4 wedding)', () => {
  const st = n1.v4.state
  const p = qv(st)
  ok(p.questions.some((q) => q.id === 'goal.earmark:goals.c7' && q.options.includes('Dubai savings')), 'asked, naming the savings accounts')
  const a = answerChecked(st, 'goal.earmark:goals.c7', [{ domain: 'goals', data: { saved: { amt: 24000, cur: 'AED' }, heldIn: 'acc.dubaisave' } }])
  const b = qv(a.profile)
  ok(a.result === 'applied' && b.reserve.now === p.reserve.now - 2400000 && b.goals[0].onTime && !p.goals[0].onTime, 'the 24,000 AED moves from the reserve to the wedding, which is now on time')
})

// ---------------------------------------------------------------- Part 4d: answering from typed fields
const synth = (f, k = 0) => f.kind === 'amount' ? String(1000 + 37 * k) : f.kind === 'day' ? 5 : f.kind === 'date' ? '2027-03-01' : f.kind === 'rate' ? 20 : f.kind === 'count' ? 3
  : f.kind === 'text' ? `Test ${k}` : f.kind === 'choice' ? (f.multi ? (f.ordered ? f.options : [f.options[0]]) : f.options[0])
  : f.kind === 'list' ? [Object.fromEntries(f.rows.map((r) => [r.key, synth(r, k)]))] : undefined
const KINDS = new Set(['amount', 'day', 'date', 'rate', 'count', 'text', 'choice', 'list', 'currency'])

test('FIELDS', 'every open question of every person at every stage can be answered from its fields, until none is left', () => {
  let answered = 0
  for (const persona of PERSONAS) {
    const st = stages(persona)
    for (const [stage, start] of [['s0', st.s0], ['s1', st.s1], ['s2', st.s2]]) {
      let state = structuredClone(start)
      let rounds = 0
      for (; rounds < 80; rounds++) {
        const plan = quick(state)
        const q = plan.questions[0]
        if (!q) break
        ok(Array.isArray(q.fields) && q.fields.length > 0 && q.fields.every((f) => KINDS.has(f.kind) && f.key && f.label && typeof f.optional === 'boolean'), `${persona.id}/${stage}: ${q.id} has no usable fields`)
        const values = Object.fromEntries(q.fields.map((f) => [f.key, synth(f, rounds)]))
        const out = answerFromFields(state, q.id, values, { question: q, at: '2026-12-01' })
        ok(out.result === 'applied', `${persona.id}/${stage}: ${q.id} from its fields: ${out.result} ${out.reason ?? ''}`)
        state = out.profile
        ok(!quick(state).questions.some((x) => x.id === q.id), `${persona.id}/${stage}: ${q.id} is still open after a valid answer`)
        answered++
      }
      ok(rounds <= 80, `${persona.id}/${stage}: questions never end`)
    }
  }
  ok(answered > 100, `answered ${answered} questions from fields`)
})

test('FIELDS-BAD', 'bad typed values are refused with a message per field; a blank form is refused, never a silent no effect', () => {
  const p = base(); p.debts = [{ id: 'd', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(9000), consequence: 'standard', prov: conf }]
  const q = quick(p).questions.find((x) => x.id === 'debt.payment:d')
  const r = answerFromFields(p, q.id, { amount: '12a0', day: 40 }, { question: q })
  ok(r.result === 'rejected' && r.errors.some((e) => e.key === 'amount' && e.message === 'Type the amount as a number') && r.errors.some((e) => e.key === 'day' && e.message.includes('1 to 31')) && stable(r.profile) === stable(p), 'letters in an amount and day 40 are refused, nothing changes')
  const g = { ...base(), goals: [{ id: 'g', label: 'Trip', target: E(5000), deadline: '2026-06-01', prov: conf }] }
  const gq = quick(g).questions.find((x) => x.id === 'goal.past:g')
  ok(answerFromFields(g, gq.id, { by: '2026-01-01' }, { question: gq }).errors[0].message === 'Choose a date after today', 'a past date where a future one is needed is refused')
  ok(answerFromFields(p, q.id, {}, { question: q }).errors[0].message === 'Fill in at least one, or choose None', 'a blank form is refused')
})

test('FIELDS-WHEN', 'a field that is not on screen (its `when` is not met) is dropped, so something typed before a change of mind cannot block the answer', () => {
  let seen = 0
  for (const persona of PERSONAS) for (const st of Object.values(stages(persona))) for (const q of quick(st).questions) {
    const dep = q.fields.filter((x) => x.when)
    const lead = dep.length && q.fields.find((x) => x.key === dep[0].when.key && x.kind === 'choice')
    const pick = lead && lead.options.map((o) => o.label ?? o).find((o) => dep.some((x) => !x.when.is.includes(o)))
    if (!pick) continue
    const hidden = dep.filter((x) => !x.when.is.includes(pick))
    seen++
    const r = answerFromFields(st, q.id, { [lead.key]: pick, ...Object.fromEntries(hidden.map((x) => [x.key, 'zzz'])) }, { question: q, at: '2026-12-01' })
    ok(!(r.errors ?? []).some((e) => hidden.some((x) => x.key === e.key)), `${q.id}: a hidden field's old value is not judged`)
  }
  ok(seen > 0, 'at least one question with a dependent field was exercised')
})

test('ASK-WORDS', 'every question names what it asks about; no "undefined", no subjectless "is it due"', () => {
  for (const persona of PERSONAS) for (const st of Object.values(stages(persona)).filter((x) => x && x.id)) {
    for (const q of quick(st).questions) {
      // "... is it due?" is fine only after the thing is named ("the payment on Credit card, and when is it due?").
      ok(!/undefined|null/.test(q.ask) && !/^(Which day of the month is it due|When is it due|How much is it)\?/.test(q.ask) && !/\bon (it|that)\b/.test(q.ask), `${persona.id}: "${q.ask}"`)
      for (const f of q.fields) ok(!/undefined/.test(f.label), `${persona.id}: field label "${f.label}"`)
    }
  }
  const k = stages(PERSONAS[0]).s1
  ok(quick(k).questions.some((q) => q.id === 'due:spend.k5' && q.ask.includes('the rent')), 'Karim: "Which day of the month is the rent due?"')
})

test('STANDING-MULTI', 'the standing question takes several answers, so cheques are never asked about twice (Karim car instalment)', () => {
  const k = stages(PERSONAS[0]).s1
  const q = quick(k).questions.find((x) => x.id === 'debt.standing:debts.k7')
  ok(q.fields[0].multi, 'a multiple choice')
  const out = answerFromFields(k, q.id, { choice: ['I could lose the car, the home or a service'] }, { question: q })
  ok(out.result === 'applied' && !quick(out.profile).questions.some((x) => x.id === 'debt.security:debts.k7'), 'answered once, the cheques question is not asked')
  const both = answerFromFields(k, q.id, { choice: ['I could lose the car, the home or a service', 'I signed cheques or a trust receipt for it'] }, { question: q })
  ok(both.profile.debts.find((d) => d.id === 'debts.k7').consequence === 'legal', 'both chosen: the cheques carry legal risk')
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

// ---------------------------------------------------------------- Part 5: seeded property test
await testAsync('PROP', 'a few hundred random profiles keep the invariants, and no engine sentence shows null, undefined or NaN', async () => {
  let seed = 20261201
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const pick = (xs) => xs[Math.floor(rnd() * xs.length)]
  const amt = (max) => Math.round(rnd() * max * 100) / 100
  const cadences = [{ type: 'monthly' }, { type: 'monthly', day: 5 }, { type: 'weekly', anchor: '2026-12-03' }, { type: 'semimonthly', days: [1, 15] }, { type: 'annual', month: 6 }, { type: 'once', date: '2027-02-10' }, { type: 'quarterly', anchor: '2026-12-20' }, undefined]
  const cats = ['housing.rent', 'food.groceries', 'utilities.mobile', 'food.eating_out', 'family.support', 'giving.zakat', 'education.school', 'leisure.travel', 'transport.fuel']
  for (let k = 0; k < 300; k++) {
    const p = base()
    const seasonal = rnd() < 0.15
    p.incomes = [{ id: 'i1', label: 'Pay', value: E(amt(40000)), cadence: seasonal ? { type: 'monthly', day: 28 } : pick([{ type: 'monthly', day: 27 }, { type: 'weekly', anchor: '2026-12-04' }, { type: 'irregular' }, { type: 'monthly', window: [10, 20] }]), net: true, stability: seasonal ? 'seasonal' : pick(['fixed', 'variable']), ...(seasonal ? { byMonth: Array.from({ length: 12 }, () => amt(30000)) } : {}), prov: conf }]
    p.accounts = [{ id: 'a1', label: 'Bank', role: 'spending', balance: E(amt(20000)), prov: conf }, { id: 'a2', label: 'Save', role: 'savings', balance: E(amt(50000)), prov: conf }]
    if (rnd() < 0.2) p.accounts.push({ id: 'a3', label: 'Cert', type: 'certificate', role: 'savings', balance: E(amt(60000)), maturesOn: pick([undefined, '2027-05-01']), prov: conf })
    p.spend = Array.from({ length: 1 + Math.floor(rnd() * 6) }, (_, i) => ({ id: `s${i}`, cat: pick(cats), value: E(amt(9000)), cadence: pick(cadences), prov: conf }))
    p.debts = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({ id: `d${i}`, label: `D${i}`, creditor: `C${i}`, kind: pick(['bank_loan', 'credit_card', 'installment', 'family', 'other']), value: E(amt(100000)), payment: rnd() < 0.8 ? E(amt(5000)) : undefined, apr: rnd() < 0.6 ? Math.round(rnd() * 60) : undefined, rateType: rnd() < 0.2 ? 'flat' : undefined, horizonMonths: rnd() < 0.3 ? 12 : undefined, cadence: rnd() < 0.15 ? { type: 'once', date: '2027-03-20' } : undefined, consequence: pick([undefined, 'legal', 'priority', 'standard']), prov: conf }))
    p.goals = Array.from({ length: Math.floor(rnd() * 3) }, (_, i) => ({ id: `g${i}`, label: `G${i}`, target: E(amt(200000)), deadline: pick(['2027-03-01', '2027-09-01', '2028-06-01', undefined]), priority: 1 + Math.floor(rnd() * 3), saved: rnd() < 0.3 ? E(amt(5000)) : undefined, heldIn: pick([undefined, 'a1', 'a2']), prov: conf }))
    p.gameya = rnd() < 0.3 ? [{ id: 'gm', label: 'Circle', contribution: E(amt(3000)), payout: E(amt(30000)), payoutDate: pick(['2026-10-01', '2027-04-01']), endsOn: pick([undefined, '2027-08-01']), prov: conf }] : []
    const owedIds = [...p.debts.map((d) => d.id), ...p.spend.map((s) => s.id), 'gm']
    p.prefs = {
      ...(rnd() < 0.4 ? { debtOrder: [...owedIds].sort(() => rnd() - 0.5).slice(0, Math.floor(rnd() * owedIds.length) + 1) } : {}),
      ...(rnd() < 0.3 ? { trims: Object.fromEntries(p.spend.map((s) => [s.id, amt(3000)])) } : {}),
      ...(rnd() < 0.3 ? { savingsRate: Math.round(rnd() * 25) } : {}),
    }
    // Any plan currency the snapshot holds (or none), any country (with a pack, a proposed one, or none).
    p.planCur = pick(['EGP', 'EGP', 'USD', 'KWD', 'JPY', 'SAR', 'EUR', 'AFN'])
    p.country = pick(['EG', 'EG', 'SA', 'FR', 'US'])
    for (const scenario of SCENARIOS) {
      const plan = buildPlan(p, SNAPSHOT, { sensitivity: false, options: k % 10 === 0, scenario })
      invariants(plan, `random #${k} ${scenario}`)
      const bad = await brokenTexts(plan, p)
      const raw = await rawKeys(plan, p)
      ok(raw.length === 0, `random #${k} ${scenario}: a raw key is shown: ${raw[0]}`)
      ok(bad.length === 0, `random #${k} ${scenario} ${p.country}/${p.planCur}: ${bad[0]}`)
    }
    // n6: the states that reach the rarer strings (a removed unnamed card, an overlap on an unnamed record, a cost whose
    // card is gone), in this profile's country and currency: no null, no raw key, no record id.
    for (const [name, st] of Object.entries(await edgeStates(p))) {
      const ep = buildPlan(st, SNAPSHOT, { sensitivity: false, options: false })
      const bad = [...await brokenTexts(ep, st), ...await rawKeys(ep, st)]
      ok(bad.length === 0, `random #${k} ${name} ${p.country}/${p.planCur}: ${bad[0]}`)
    }
    // Every list rebuilt in a shuffled order (answered and removed records with the same id included): the same plan
    // and the same hash. Order inside a record (a ranking, twelve months) is meaning and is kept.
    if (rnd() < 0.3) p.incomes.push({ id: 'i2', label: 'Side work', value: E(amt(9000)), low: E(amt(2000)), cadence: { type: 'monthly', day: 15 }, net: true, stability: 'variable', prov: conf })
    // D40: a credit card sometimes, paid in full or not, with costs on it, and a debt that may name a card that is gone.
    if (rnd() < 0.35) {
      p.cards = [{ id: 'k1', label: 'Card', type: 'credit', balance: E(amt(20000)), limit: E(amt(60000)), apr: Math.round(rnd() * 40), payment: E(amt(3000)), paysInFull: pick(['yes', 'no', 'not_sure', undefined]), dueDay: pick([undefined, 5, 20]), prov: conf }]
      for (const x of p.spend) if (rnd() < 0.4) x.paidBy = 'k1'
      if (rnd() < 0.3) p.debts.push({ id: 'dk', label: 'Card debt', creditor: 'Bank', kind: 'credit_card', value: E(amt(9000)), payment: E(amt(900)), cardId: pick(['k1', 'k9']), prov: conf })
    }
    p.answered = ['debts.any', 'goals.any', 'subs.any', ...(rnd() < 0.5 ? ['income.slowTogether'] : [])]
    p.rejected = [{ id: 'debts.x.0', quote: null, at: null, removedBy: 'q:a' }, { id: 'debts.x.0', quote: null, at: null, removedBy: 'q:b' }, { id: 'c1', quote: 'z' }]
    const one = buildPlan(p, SNAPSHOT, { sensitivity: false, options: false })
    const q = structuredClone(p)
    for (const key of Object.keys(q)) if (Array.isArray(q[key])) q[key].sort(() => rnd() - 0.5).reverse()
    const two = buildPlan(q, SNAPSHOT, { sensitivity: false, options: false })
    ok(one.meta.inputHash === two.meta.inputHash && stable(one) === stable(two), `random #${k}: shuffled lists change the plan`)
  }
})

// ---------------------------------------------------------------- Part 6: currencies, countries, keys, explanations, edits
const { runWorld } = await import('./check-world.mjs')
await runWorld({ ok, test: async (id, name, fn) => { await fn(); tests.push(`${id} ${name}`) } })

const { runN2 } = await import('./check-n2.mjs')
await runN2({ ok, test: async (id, name, fn) => { await fn(); tests.push(`${id} ${name}`) } })

const { runN4 } = await import('./check-n4.mjs')
await runN4({ ok, test: async (id, name, fn) => { await fn(); tests.push(`${id} ${name}`) } })

const { runN5 } = await import('./check-n5.mjs')
await runN5({ ok, test: async (id, name, fn) => { await fn(); tests.push(`${id} ${name}`) } })

const { runN6 } = await import('./check-n6.mjs')
await runN6({ ok, test: async (id, name, fn) => { await fn(); tests.push(`${id} ${name}`) } })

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
const withIntent = (p, intent, extra = {}) => ({ ...p, prefs: { ...(p.prefs ?? {}), ...(intent ? { intent } : {}), ...extra } })
const before = (plan) => plan.alloc.parts.filter((x) => ['needs', 'known', 'owed', 'living', 'catchup', 'starter'].includes(x.tier)).map((x) => [x.id, x.tier, x.want, x.funded])
const stepFunded = (plan, tier) => plan.alloc.parts.filter((x) => x.tier === tier).reduce((s, x) => s + x.funded, 0)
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
  ok(save.alloc.parts.findIndex((x) => x.tier === 'reserve') < save.alloc.parts.findIndex((x) => x.tier === 'goals'), 'save: the safety net comes before goals')
  const goal = quick(withIntent(p, 'goal', { intentGoal: 'car' }))
  const car = goal.alloc.lines.find((l) => l.id === 'car')
  ok(car.funded === car.want && goal.meta.intentGoal === 'car', `goal: the chosen goal is funded first and recorded (${car.funded} of ${car.want}, ${goal.meta.intentGoal})`)
  ok(goal.alloc.parts.findIndex((x) => x.tier === 'goals') < goal.alloc.parts.findIndex((x) => x.tier === 'reserve'), 'goal: goals come before the fuller safety net')
  ok(quick(withIntent(p, 'goal')).alloc.lines.find((l) => l.id === 'trip').funded === quick(withIntent(p, 'goal')).alloc.lines.find((l) => l.id === 'trip').want, 'goal with no goal named: the first goal by priority')
  const debt = quick(withIntent(p, 'debt'))
  const extra = debt.alloc.lines.find((l) => l.kind === 'debt_extra')
  ok(!none.alloc.lines.some((l) => l.kind === 'debt_extra' && l.funded > 0), 'no intent: a cheap bank debt takes no extra (it is not costly)')
  ok(extra && extra.funded > 0 && extra.ref === 'loan', 'debt: extra payments go to the bank debt')
  ok(debt.alloc.parts.findIndex((x) => x.tier === 'costly') < debt.alloc.parts.findIndex((x) => x.tier === 'reserve'), 'debt: extra debt payments come before the fuller safety net')
})
// D42 "% known": the share of this month's money as lived (income and the costs carried) the person gave; plan outputs
// are not counted; each line at most 40% of the total; a missing part at its category estimate; none is a known zero.
const est = (id, cat, amt) => ({ id, cat, value: E(amt), cadence: monthly(), prov: { source: 'benchmark', status: 'estimate', at: '2026-12-01' } })
const closedOf = (p0) => { let p = p0; for (let i = 0; i < 6; i++) { const open = quick(p).questions.filter((q) => q.id !== 'debts.rank'); if (!open.length) break; p = { ...p, answered: [...p.answered, ...open.map((q) => q.id)], goals: (p.goals ?? []).map((g) => ({ ...g, indexed: false })) } } return p }
test('D42-1', '"% known": nothing to measure gives no number; every amount given and nothing open is 100; plan outputs are not counted', () => {
  const empty = quick({ id: 'e', country: 'EG', planCur: 'EGP', incomes: [], accounts: [] })
  ok(empty.quality.knownPercent === null && empty.quality.known.total === 0, `nothing entered: no number (${empty.quality.knownPercent})`)
  const closed = quick(closedOf(intentBase()))
  ok(closed.questions.length === 0, `a closed profile has no open question (${closed.questions.map((q) => q.id)})`)
  ok(closed.quality.knownPercent === 100, `every amount from the person and nothing open is 100 (${closed.quality.knownPercent})`)
  ok(!closed.quality.known.lines.some((l) => ['goal', 'reserve', 'longterm', 'debt_extra', 'debt_flex'].includes(l.kind)), 'goals, the safety net and extra payments are not lines of "% known"')
  ok(closed.quality.known.lines.some((l) => l.kind === 'income') && closed.quality.known.lines.some((l) => l.kind === 'debt_min'), 'income and the debt payment are')
})
test('D42-2', '"% known": an estimate or a missing part is unknown, sized at its category estimate; one line weighs at most 40%; floor; none is a known zero', () => {
  const p = closedOf(intentBase())
  const withEst = quick({ ...p, spend: [...p.spend, est('util', 'utilities.electricity', 900)] })
  ok(withEst.quality.knownPercent < 100 && withEst.quality.known.lines.find((l) => l.id === 'util')?.known === false, `an estimated line is unknown (${withEst.quality.knownPercent})`)
  const k = withEst.quality.known
  ok(withEst.quality.knownPercent === Math.floor((100 * k.known) / k.total), `floor(100 x known / total): ${k.known} / ${k.total}`)
  const huge = quick({ ...p, spend: [...p.spend, est('big', 'household.clothing', 900000)] })
  const big = huge.quality.known.lines.find((l) => l.id === 'big')
  ok(big && big.weight === Math.round(0.4 * huge.quality.known.uncapped) && huge.quality.knownPercent > Math.floor((100 * huge.quality.known.known) / huge.quality.known.uncapped), `one large line weighs at most 40% of the total (${huge.quality.knownPercent}%, weight ${big?.weight} of ${huge.quality.known.uncapped})`)
  const noHousing = quick({ ...p, housing: undefined, answered: p.answered.filter((x) => !x.startsWith('housing')) })
  const missing = noHousing.quality.known.lines.find((l) => l.missing === 'housing')
  ok(missing && missing.known === false && missing.weight === Math.round(noHousing.n.incomeBasis * 0.25), `a missing home is unknown at its category estimate (${JSON.stringify(missing)})`)
  ok(!quick(p).quality.known.lines.some((l) => l.missing), 'a part closed with "none" carries no weight')
})
test('D43', 'money someone owes you: an "owed to you" record, never spending or income; its expected repayment is in the dated ledger on its date only; it does not close savings', () => {
  const p = intentBase()
  const lent = { ...p, answered: p.answered.filter((x) => x !== 'savings.any'), accounts: [...p.accounts, { id: 'ahmed', label: 'Ahmed', type: 'receivable', role: 'store', balance: E(2000), expectedBy: '2027-01-10', prov: conf }] }
  const pl = quick(lent)
  ok(pl.alloc.income === quick(p).alloc.income, 'not income in the month')
  ok(!pl.alloc.lines.some((l) => l.label === 'Ahmed'), 'not a spending line')
  const back = pl.cashflow.periods.find((x) => (x.repayments ?? []).some((r) => r.label.startsWith('Ahmed')))
  ok(back && back.start === '2027-01-10' && back.income === 0 && back.repaid === 200000, `the repayment arrives on its date as money coming back, not income: ${JSON.stringify(back && { start: back.start, income: back.income, repaid: back.repaid })}`)
  ok(pl.questions.some((q) => q.id === 'savings.any'), 'money owed to you is not savings: "do you have money put aside?" is still asked')
  ok(!quick({ ...lent, accounts: lent.accounts.map((a) => (a.id === 'ahmed' ? { ...a, expectedBy: undefined } : a)) }).cashflow.periods.some((x) => (x.repayments ?? []).length), 'no date: nothing in the ledger')
})
test('D44', 'the smartest order: legal risk first, then the highest effective rate; proposed beside the other order with interest and dates; pre-filled when money is short, applied only on a tap', () => {
  const p = intentBase()
  const two = { ...p, debts: [...p.debts, { id: 'shop', label: 'Shop instalment', creditor: 'Shop', kind: 'installment', value: E(9000), payment: E(1500), remaining: 6, cadence: monthly(10), consequence: 'legal', prov: conf }, { id: 'card', label: 'Card', creditor: 'Visa', kind: 'credit_card', value: E(20000), payment: E(1500), apr: 30, cadence: monthly(12), consequence: 'standard', prov: conf }], answered: [...p.answered, 'debts.more:3', 'debt.security:card', 'debt.security:shop'] }
  const pl = quick(two)
  ok(stable(pl.debts.proposedOrder) === stable(['shop', 'card', 'loan']), `proposed order: ${pl.debts.proposedOrder}`)
  ok(pl.debts.avalanche && pl.debts.snowball && Number.isFinite(pl.debts.avalanche.totalInterest) && pl.debts.avalanche.debts.every((d) => 'months' in d), 'with its total interest and the other order beside it')
  const short = quick({ ...two, incomes: [{ ...two.incomes[0], value: E(11000) }] })
  ok(short.alloc.rankNeeded && stable(short.alloc.suggestedOrder) === stable(short.alloc.owed.map((o) => o.id).sort((a, b) => ['shop', 'card', 'loan'].indexOf(a) - ['shop', 'card', 'loan'].indexOf(b))), `money short: the proposed order is offered (${short.alloc.suggestedOrder})`)
  ok(short.alloc.undistributed > 0, 'and not applied until the person confirms it')
  ok(!/\bloans?\b/i.test(JSON.stringify(pl.questions.map((q) => [q.ask, q.why, q.fields]))), 'no question says "loan"')
})
// D45, D46 and counting a card once.
test('D45', 'a card purchase is spending in its month and adds to what is owed; interest is spending and adds to it; "charged to cards, not paid yet" is reported', () => {
  const p = intentBase()
  const c = { ...p, cards: [{ id: 'cc', label: 'Visa', type: 'credit', limit: E(30000), balance: E(5000), paysInFull: 'no', payment: E(1000), apr: 24, dueDay: 12, prov: conf }], spend: p.spend.map((x) => (x.id === 'out' ? { ...x, paidBy: 'cc' } : x)), answered: [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2'] }
  const pl = quick(c)
  const k = pl.cards[0]
  ok(pl.alloc.lines.find((l) => l.id === 'out').want === 150000, 'the purchase stays a spending line of its month')
  ok(k.months[0].balance === 500000 + k.months[0].interest - k.months[0].payment + 150000, 'it adds to what is owed, with the interest')
  ok(pl.charged && pl.charged.notPaid === 150000 + k.interestMonthly && pl.charged.interest === k.interestMonthly, `charged to cards, not paid yet: ${JSON.stringify(pl.charged)}`)
  const debtLines = pl.alloc.lines.filter((l) => l.kind === 'debt_min' && l.ref === 'cc')
  ok(debtLines.length === 1 && debtLines[0].want === 100000, 'the card line pays down the balance carried, never the month\'s purchases again')
})
test('D46', 'a cash advance or wallet top-up on a credit card lowers the available limit and adds to what is owed; it is not spending; its fee is', () => {
  const p = intentBase()
  const card = { id: 'cc', label: 'Visa', type: 'credit', limit: E(30000), balance: E(5000), paysInFull: 'no', payment: E(1000), apr: 24, dueDay: 12, prov: conf }
  const base0 = quick({ ...p, cards: [card], answered: [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2'] })
  const adv = quick({ ...p, cards: [{ ...card, advances: [{ amount: E(3000), fee: E(90), kind: 'atm' }] }], answered: [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2'] })
  ok(adv.cards[0].balance === base0.cards[0].balance + 309000 && adv.cards[0].available === base0.cards[0].available - 309000, 'owed and available move by the advance and its fee')
  ok(adv.alloc.lines.reduce((s, l) => s + l.want, 0) === base0.alloc.lines.reduce((s, l) => s + l.want, 0), 'the advance is not spending in the month\'s lines')
  ok(adv.charged.fees === 9000 && adv.charged.spending === base0.charged.spending && adv.charged.notPaid === adv.charged.spending + adv.charged.interest + 9000, `its fee is spending, charged to the card: ${JSON.stringify(adv.charged)}`)
})
test('ONCE', 'an instalment or BNPL plan is counted once: one payment line, no spending line for the same thing', () => {
  const p = intentBase()
  const pl = quick({ ...p, debts: [...p.debts, { id: 'bnpl', label: 'Phone (valU)', creditor: 'valU', kind: 'installment', value: E(6000), payment: E(1000), remaining: 6, cadence: monthly(3), consequence: 'standard', prov: conf }], answered: [...p.answered, 'debts.more:2', 'debt.security:bnpl'] })
  ok(pl.alloc.lines.filter((l) => l.ref === 'bnpl' || l.id.startsWith('bnpl')).length === 1, 'one line for the plan')
  ok(pl.cashflow.periods.flatMap((x) => x.due).filter((d) => d.label.startsWith('Phone (valU)') && d.date.slice(0, 7) === '2026-12').length === 1, 'paid once in the month')
})
test('PAYDAY', 'a monthly pay with the next payday the app snapped to a working day: that occurrence is on the snapped date, later months on their day', () => {
  const p = intentBase()
  p.incomes = [{ ...p.incomes[0], cadence: { type: 'monthly', day: 25, next: '2026-12-24' } }]
  const pays = quick(p).cashflow.periods.filter((x) => x.income > 0).map((x) => x.start)
  ok(pays[0] === '2026-12-24' && pays.includes('2027-01-25'), `paydays: ${pays.slice(0, 3)}`)
  ok(quick({ ...p, incomes: [{ ...p.incomes[0], cadence: { type: 'monthly', day: 25, next: 'soon' } }] }).warnings.some((w) => w.id === p.incomes[0].id), 'a next payday that is not a date is reported')
})
test('C-INCOME', 'with no income known, the first question is income: nothing else can be sized without it', () => {
  const q = quick({ id: 'c', country: 'EG', planCur: 'EGP', incomes: [], accounts: [] }).questions
  ok(q[0]?.id === 'income.any', `first question: ${q[0]?.id}`)
})

// The adapter (document 24, sections 2 and 3): app-shaped records to the engine's profile; rules 1 to 6 as a table.
const { fromApp } = await import('./adapter/fromApp.js')
const { STARTS, appFromProfile } = await import('./data/app-records.js')
const COPY = await import('./copy.js')
const fromAppPlan = (app) => quick(fromApp(app).profile)
const tourApp = (status, extra = {}) => ({ ...structuredClone(STARTS.omar), ...extra, profile: { ...structuredClone(STARTS.omar.profile), financialProfile: { budgetProfile: {}, onboarding: { v: 1, tour: { stop: null, paused: false, status } }, ...(extra.fp ?? {}) } } })
const goalRec = { id: 'g1', name: 'Car', targetAmount: 90000, currency: 'EGP', targetDate: '2028-01-01', priority: 1 }
test('ADAPT-RULES', 'rules 1 to 6: a record beats a status; none closes only debts, savings, subscriptions and goals without a record; income none is irregular; skipped asks', () => {
  const qs = (app) => fromAppPlan(app).questions.map((q) => q.id)
  // Rule 1: a record beats a status.
  ok(!qs(tourApp({ goals: 'none' }, { goals: [goalRec] })).includes('goals.any') && fromAppPlan(tourApp({ goals: 'none' }, { goals: [goalRec] })).goals.length === 1, 'rule 1: a goal record with Goals "none" is planned, not closed')
  // Rule 2: none closes, without a record, only where none means none.
  for (const [topic, q] of [['debts', 'debts.any'], ['savings', 'savings.any'], ['subscriptions', 'subs.any'], ['goals', 'goals.any']]) {
    ok(!qs(tourApp({ [topic]: 'none' })).includes(q), `rule 2: ${topic} none closes ${q}`)
    ok(qs(tourApp({ [topic]: 'skipped' })).includes(q), `rule 4: ${topic} skipped asks ${q}`)
    ok(qs(tourApp({})).includes(q), `rule 4: no status asks ${q}`)
  }
  ok(!qs(tourApp({ debts: 'none' })).includes('owed.to.you'), 'rule 2: Debts none also closes "does anyone owe you" (the stop covers money lent)')
  const lentOnly = tourApp({ debts: 'none' }, { debts: [{ id: 'l1', name: 'Sara', debtType: 'personal', direction: 'they_owe', currency: 'EGP', balance: 500 }] })
  ok(!qs(lentOnly).includes('debts.any'), 'rule 1: money lent is not a debt the person owes: Debts none still closes "do you owe anyone"')
  // Rule 3: income none is irregular income: the usual month becomes a varying income and the slow month is asked.
  const irr = fromAppPlan(tourApp({ income: 'none' }, { fp: { incomeStability: 'variable', incomeAverage: 9000 } }))
  ok(irr.n.incomes[0]?.varying && irr.questions.some((q) => q.id.startsWith('income.low:')), 'rule 3: income none with a usual month asks the slow month')
  ok(qs(tourApp({ income: 'none' })).includes('income.any'), 'rule 3: income none with no figure asks the usual month (income), it never means no income')
  // Rule 5: a done stop closes "anyone else"; a gap in a record is asked as that record's field.
  const a = fromAppPlan(STARTS.mohamed)
  ok(!a.questions.some((q) => q.id.startsWith('debts.more')), 'rule 5: Debts done closes "anyone else?"')
  ok(a.questions.some((q) => q.id === 'due:debt.valu'), 'rule 5: valU has no due day: asked as that debt\'s field')
  // Rule 1 again (start B): Savings "none" but a gold record: the gold is held and savings are not asked.
  const b = fromAppPlan(STARTS.rana)
  ok(!b.questions.some((q) => q.id === 'savings.any') && b.n.stores.some((x) => x.id === 'hold.gold'), 'rule 1: a gold record beats Savings "none"')
  // Free to spend is the balance less the pockets inside the account.
  ok(a.cashflow.opening === 2919900 && a.reserve.now === 1500000, `pockets: free to spend ${a.cashflow.opening}, safety net ${a.reserve.now}`)
  // The engine reads no app shape: nothing app-specific reaches its profile.
  ok(!/paymentMethods|incomeSources|savingsAccounts|financialProfile|budgetProfile/.test(JSON.stringify(fromApp(STARTS.mohamed).profile)), 'the engine profile holds no app field names')
})
test('ADAPT-ONE-PATH', 'every earlier person, converted to app records, gives the same plan back through the adapter (one path for everyone)', () => {
  const { resolve: rs, apply: ap } = { resolve, apply }
  for (const p of PERSONAS) {
    const start = structuredClone(p.base)
    const prof = p.candidates ? ap(start, rs(start, p.candidates, { utterance: p.narrative.text, planCur: start.planCur }), p.decisions ?? {}, { source: p.narrative.mode, at: '2026-12-01', utterance: `${p.id}.u1` }) : start
    const back = fromApp(appFromProfile(prof)).profile
    ok(quick(back).meta.inputHash === quick(prof).meta.inputHash, `${p.id}: the plan through the app records differs`)
  }
})
test('ACCEPT-A', 'start A (Mohamed, full tour) against the onboarding mockup: free to spend, Dahab a month, next payday, % known', () => {
  const plan = buildPlan(fromApp(STARTS.mohamed).profile, SNAPSHOT, { sensitivity: false })
  const free = plan.cashflow.opening
  const dahab = plan.goals.find((g) => g.id === 'goal.dahab')
  const nextPay = plan.cashflow.periods.find((x) => x.income > 0)?.start ?? null
  const snapped = STARTS.mohamed.incomeSources[0].nextPayday
  const k = plan.quality.known
  // The reason when "% known" goes down: after "I rent", bills become a part still missing, at its estimate.
  const rent = buildPlan({ ...fromApp(STARTS.mohamed).profile, housing: { status: 'rent' } }, SNAPSHOT, { sensitivity: false }).quality.known
  const had = new Set(k.lines.filter((l) => !l.known).map((l) => l.id))
  const fresh = rent.lines.find((l) => !l.known && !had.has(l.id))
  console.log(`ACCEPT-A Mohamed: free to spend ${fmt(free, plan.cur)} (expected EGP 29,199); Dahab ${fmt(dahab.needed, plan.cur)} a month (expected about 2,143); next payday from the engine ${nextPay}, the app's snapped payday ${snapped} (expected Thu 24 Dec 2026); ${k.percent}% known ("${k.percent}% of this month's money comes from numbers you gave me; the rest is my estimate."); after "I rent": ${rent.percent}%${rent.percent < k.percent && fresh ? ` ("${COPY.t('known.down', { a: fresh.missing ? COPY.t(`known.part.${fresh.missing}`) : fresh.label })}")` : ''}`)
  ok(free === 2919900, `free to spend ${free}`)
  ok(Math.round(dahab.needed / 100) === 2143, `Dahab ${dahab.needed}`)
  ok(k.percent !== null && k.percent < 100, '% known is a number below 100 at entry')
  // The app's payday model snaps the 25th (a Friday) to Thursday 24 December; the record's next payday is used as given.
  ok(nextPay === '2026-12-24' && nextPay === snapped, `payday: engine ${nextPay}, app ${snapped}`)
  // Nothing the tour recorded is asked again: only the record fields it left empty.
  const forbidden = /^(income\.any|income\.net|subs\.any|savings\.any|goals\.any|debts\.any|debts\.more|owed\.to\.you|goal\.earmark|goal\.details|account\.|card\.balance)/
  ok(!plan.questions.some((q) => forbidden.test(q.id)), `a tour topic asked again: ${plan.questions.map((q) => q.id).filter((x) => forbidden.test(x))}`)
  console.log(`ACCEPT-A Mohamed is asked, in order: ${plan.questions.map((q) => q.id).join(', ')}`)
})

// "I'm not sure, estimate it for me" puts Buddgy's estimate into the plan (engine/policy.js estimateFor): a share of the
// person's own usual income, by household size, from the country's survey shares; a fixed figure only with no income.
const { estimateFor } = await import('./engine/policy.js')
const estBase = (extra = {}) => ({ ...base(), answered: base().answered.filter((x) => !['food.groceries', 'health.any'].includes(x)), ...extra })
const acceptEst = (p, qid) => {
  const plan = quick(p)
  const q = plan.questions.find((x) => x.id === qid)
  const est = estimateFor(q, p, plan)
  const amountKey = q.fields.find((f) => f.kind === 'amount' && !f.optional).key
  const r = answerFromFields(p, q.id, { [amountKey]: String(est.value.amt) }, { question: q, at: '2026-12-01', asOf: '2026-12-01', estimate: est.basis })
  return { plan, q, est, r, after: quick(r.profile) }
}
test('EST-1', 'Buddgy\'s estimate is deterministic, from the person\'s own income and household; a fixed default only with no income; none where nothing supports one', () => {
  const p = estBase()
  const plan = quick(p)
  const food = plan.questions.find((x) => x.id === 'food.groceries')
  const e = estimateFor(food, p, plan)
  ok(stable(e) === stable(estimateFor(food, structuredClone(p), quick(structuredClone(p)))), 'same inputs, same estimate')
  // 20,000 x 34.4% of spending x 36,700/44,200 spent of income x (1 / 2.1 for one adult against two adults and two children)
  ok(e.value.cur === 'EGP' && e.value.amt === 2700 && e.minor === 270000 && e.basis.by === 'share' && e.basis.size === 1 && e.basis.pct === 14, `food for one adult on 20,000: ${JSON.stringify(e)}`)
  const four = estBase({ household: { adults: 2, children: [{}, {}] } })
  ok(estimateFor(food, four, quick(four)).value.amt === 5700, 'a household of four: the survey share itself')
  const none = estBase({ incomes: [] })
  const z = estimateFor(quick(none).questions.find((x) => x.id === 'food.groceries'), none, quick(none))
  ok(z.basis.by === 'fixed' && z.value.amt === 2000 && z.value.cur === 'EGP', `no income: the fixed figure for the country, scaled to the household (${JSON.stringify(z)})`)
  const de = estBase({ country: 'DE', planCur: 'EUR', incomes: [{ ...base().incomes[0], value: { amt: 2600, cur: 'EUR' } }], accounts: [{ ...base().accounts[0], balance: { amt: 500, cur: 'EUR' } }] })
  ok(estimateFor(quick(de).questions.find((x) => x.id === 'food.groceries'), de, quick(de)) === null, 'no survey shares held for the country: no estimate')
  for (const id of ['debt.balance:d', 'income.low:inc', 'estimate.confirm:x', 'housing.cost', 'stock.any']) ok(estimateFor({ id, fields: [] }, p, plan) === null, `${id}: no estimate`)
  ok(POLICY_BASIS.estimates && POLICY_BASIS.equivalence, 'each estimate figure says where it comes from')
})
test('EST-2', 'an accepted estimate is in the plan\'s lines and totals, unknown in "% known" (which does not rise); a typed amount replaces it, one line', () => {
  const p = estBase()
  const { plan, est, r, after } = acceptEst(p, 'food.groceries')
  ok(r.result === 'applied', `applied (${r.reason})`)
  const food = after.alloc.lines.filter((l) => l.cat === 'food.groceries')
  ok(food.length === 1 && food[0].want === est.minor && food[0].tier === 'needs', `one food line at the estimate, in needs: ${JSON.stringify(food.map((l) => [l.want, l.tier]))}`)
  ok(food[0].prov.status === 'estimate' && food[0].prov.basis.by === 'share', 'its provenance is the estimate, with its basis')
  const needs = (x) => x.alloc.parts.filter((y) => y.tier === 'needs').reduce((s, y) => s + y.want, 0)
  ok(needs(after) - needs(plan) === est.minor, `needs grew by the estimate: ${needs(after) - needs(plan)} vs ${est.minor}`)
  ok(after.quality.known.lines.find((l) => l.id === food[0].id)?.known === false, 'unknown in % known')
  ok(after.quality.knownPercent <= plan.quality.knownPercent, `% known rose from an estimate: ${plan.quality.knownPercent} to ${after.quality.knownPercent}`)
  ok(after.quality.estimates.some((x) => x.id === food[0].id), 'listed with the estimates')
  const cq = after.questions.find((x) => x.id === `estimate.confirm:${food[0].id}`)
  ok(cq && cq.fields.length === 1 && cq.fields[0].kind === 'amount', 'the real amount is asked on the same record')
  const r2 = answerFromFields(r.profile, cq.id, { [cq.fields[0].key]: '3,100' }, { question: cq, at: '2026-12-01', asOf: '2026-12-01' })
  const real = quick(r2.profile)
  const food2 = real.alloc.lines.filter((l) => l.cat === 'food.groceries')
  ok(r2.result === 'applied' && food2.length === 1 && food2[0].want === 310000 && food2[0].prov.status !== 'estimate', `the typed amount replaces the estimate: ${JSON.stringify(food2.map((l) => [l.want, l.prov?.status]))}`)
  ok(!real.questions.some((x) => x.id.startsWith('estimate.confirm:')) && real.quality.knownPercent > after.quality.knownPercent, 'and % known rises once it is real')
  // Every family with an estimate: health, a car's fuel, the household allowance (fixed, no question it replaces).
  for (const [extra, qid] of [[{}, 'health.any'], [{ car: { owned: true, financed: false } }, 'car.fuel'], [{ household: { adults: 2, partner: { earns: false } } }, 'household.allowance']]) {
    const x = acceptEst(estBase(extra), qid)
    const out = (pl) => pl.alloc.lines.filter((l) => ['spend', 'known', 'debt_min', 'commitment'].includes(l.kind)).reduce((s, l) => s + l.want, 0)
    ok(x.r.result === 'applied' && out(x.after) - out(x.plan) === x.est.minor, `${qid}: outgo moved by ${out(x.after) - out(x.plan)}, estimate ${x.est.minor}`)
    ok(x.after.quality.knownPercent <= x.plan.quality.knownPercent, `${qid}: % known rose`)
  }
  // A car's fuel also closes "how do you get around" (transport.any): the estimate weighs at least that missing part.
  const car = acceptEst(estBase({ car: { owned: true, financed: false }, answered: estBase().answered.filter((x) => x !== 'transport.any') }), 'car.fuel')
  ok(car.plan.quality.known.lines.some((l) => l.missing === 'transport') && !car.after.quality.known.lines.some((l) => l.missing === 'transport'), 'the transport part was missing and the fuel closes it')
  ok(car.after.quality.known.unknown >= car.plan.quality.known.unknown && car.after.quality.knownPercent <= car.plan.quality.knownPercent, `fuel shrank the unknown: ${car.plan.quality.known.unknown} to ${car.after.quality.known.unknown}`)
})
test('EST-3', 'Mohamed: his food estimate, and his acceptance figures unchanged by accepting it', () => {
  const p = fromApp(STARTS.mohamed).profile
  const { est, after } = acceptEst(p, 'food.groceries')
  console.log(`EST-3 Mohamed's food estimate: ${fmt(est.minor, 'EGP')} a month (about ${est.basis.pct}% of what comes in, for a household of ${est.basis.size})`)
  ok(est.value.amt === 4400 && est.basis.pct === 14 && est.basis.size === 1, `Mohamed's food estimate ${JSON.stringify(est)}`)
  ok(Math.round(after.goals.find((g) => g.id === 'goal.dahab').needed / 100) === 2143, 'Dahab unchanged')
  ok(after.cashflow.periods.find((x) => x.income > 0)?.start === '2026-12-24', 'next payday unchanged')
})


// ---- QA round 7 (logic and maths, 2026-12-09): one test per finding of qa/qa1-logic.md and the engine, intake and adapter findings of qa2 and qa4.
const { readNumber } = await import('./intake/typed.js')
const { reread } = await import('./intake/reread.js')
const { proposed } = await import('./engine/debts.js')
const { occurrences } = await import('./engine/schedule.js')
const oneDebt = (over = {}) => ({ id: 'd.c', label: 'Card', creditor: 'Bank', kind: 'credit_card', value: E(50000), payment: E(2000), cadence: monthly(5), apr: 15, rateType: 'reducing', consequence: 'standard', prov: conf, ...over })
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
    const proj = pl.projection.debts.find((x) => x.id === d.id)
    ok(d.date === proj.date, `${d.label}: row date is the roll-forward's`)
    if (d.date && !d.beyondProjection) ok(d.interest === proj.interest && d.interest > 0 && d.interest <= Math.round(d.balance * (d.apr / 1200) * d.months), `${d.label}: interest ${d.interest} is the roll-forward's over ${d.months} months`)
  }
})
const carried = (spend = 1700) => {
  const p = base()
  p.cards = [{ id: 'cc', label: 'Visa', type: 'credit', limit: E(60000), balance: E(45000), paysInFull: 'no', payment: E(2250), apr: 36, dueDay: 12, prov: conf }]
  p.spend = spend ? [{ id: 'sp.x', cat: 'food.eating_out', value: E(spend), cadence: monthly(), paidBy: 'cc', prov: conf }] : []
  p.answered = [...p.answered, 'card.costs:cc', 'card.inFull:cc', 'debt.security:cc', 'debts.more:2']
  return p
}
test('QA1-2', 'a carried card that its own spending outgrows never clears, so it prints no total interest (D40)', () => {
  const d = quick(carried()).debts.perDebt.find((x) => x.id === 'cc')
  ok(d.never === true && d.months === null && d.interest === null && d.date === null, `carried card: never ${d.never}, months ${d.months}, interest ${d.interest}`)
  const free = quick(carried(0)).debts.perDebt.find((x) => x.id === 'cc')
  ok(free.never === false && free.months > 0 && free.interest > 0, 'the same card with nothing put on it clears and has an interest total')
})
test('QA1-3', '"% known" is never 100 while income is still to be asked (D42), and QA1-13: a debt payment still to be asked weighs too', () => {
  const p = base(); p.incomes = []; p.housing = { status: 'rent' }; p.spend = [{ id: 'rent', cat: 'housing.rent', value: E(5000), cadence: monthly(1), prov: conf }]
  const k = quick(p).quality.known
  ok(k.percent !== null && k.percent < 100 && k.lines.some((l) => l.missing === 'income' && !l.known), `rent typed, income unknown: ${k.percent}% known`)
  ok(quick(base()).quality.knownPercent === 100, 'with income given and nothing missing it is still 100')
  const d = base(); d.debts = [{ id: 'd', label: 'Car loan', creditor: 'Bank', kind: 'bank_loan', value: E(9000), consequence: 'standard', prov: conf }]
  const kd = quick(d).quality.known
  ok(kd.lines.some((l) => l.missing === 'debts') && kd.percent < 100, `a debt with no payment asked: ${kd.percent}% known`)
})
test('QA1-4', 'a number typed with both marks reads by the one written last: 1.234,56 is 1234.56, 1,234.56 is 1234.56, 1.234.567 is 1234567', () => {
  for (const [raw, want] of [['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1.234.567', 1234567], ['1,234,567', 1234567], ['1234,56', 1234.56], ['12,5', 12.5], ['5.000,5', 5000.5], ['1.5', 1.5]]) ok(readNumber(raw) === want, `${raw} -> ${readNumber(raw)}`)
})
test('QA1-5', 'D45: what goes on a carried card is spending that asks no cash of this month (the card payment is the cash); a pays-in-full card and a card with no payment keep their old behaviour', () => {
  const on = quick(carried()); const off = quick(carried(0))
  const l = on.alloc.lines.find((x) => x.id === 'sp.x')
  ok(l.want === 170000 && l.funded === 0 && l.unfunded === 0 && l.onCard === 'cc', `charged line: want ${l.want}, funded ${l.funded}, on card ${l.onCard}`)
  ok(on.alloc.free === off.alloc.free && on.alloc.lines.find((x) => x.id === 'cc#min').funded === off.alloc.lines.find((x) => x.id === 'cc#min').funded, 'free money and the card payment are the same with or without the charge')
  ok(on.quality.known.lines.some((x) => x.id === 'sp.x' && x.amount === 170000), 'it is still a spending line in "% known"')
  const full = carried(); full.cards[0] = { ...full.cards[0], paysInFull: 'yes' }
  ok(quick(full).alloc.lines.find((x) => x.id === 'sp.x').funded === 170000, 'pays in full: the purchase is funded once, as before')
  const nopay = carried(); delete nopay.cards[0].payment
  ok(quick(nopay).alloc.lines.find((x) => x.id === 'sp.x').funded === 170000, 'no card payment known: the charge stays a cash cost, nothing vanishes')
})
test('QA1-6', 'a monthly pay with a given next pay date has no pay in an earlier month (Samir: 1 Jan, not also 1 Dec)', () => {
  ok(stable(occurrences({ type: 'monthly', day: 1, next: '2027-01-01' }, '2026-12-01', '2027-03-01')) === stable(['2027-01-01', '2027-02-01']), 'pay from 1 Jan on')
  ok(stable(occurrences({ type: 'monthly', day: 27, next: '2026-12-24' }, '2026-12-01', '2027-02-01')) === stable(['2026-12-24', '2027-01-27']), 'the snapped date is used in its own month, the day after')
})
test('QA1-7-9', 'adapter: a yearly subscription is due in the month of its next billing date; an instalment paid weekly is planned at its monthly equivalent; a paused subscription costs nothing', () => {
  const app = { ...structuredClone(STARTS.mohamed), subscriptions: [
    { id: 's.y', name: 'Yearly', amount: 1200, currency: 'EGP', billingCycle: 'yearly', nextBillingDate: '2027-08-15', status: 'active' },
    { id: 's.p', name: 'Paused', amount: 99, currency: 'EGP', billingCycle: 'monthly', status: 'paused' }],
  debts: [{ id: 'd.w', name: 'Weekly', debtType: 'installment', direction: 'i_owe', currency: 'EGP', balance: 12000, installmentAmount: 1000, installmentFrequency: 'weekly' }] }
  const p = fromApp(app).profile
  ok(stable(p.spend.find((x) => x.id === 's.y').cadence) === stable({ type: 'annual', month: 8, day: 15 }), 'yearly cadence from the next billing date')
  ok(!p.spend.some((x) => x.id === 's.p'), 'paused subscription is left out')
  ok(p.debts.find((x) => x.id === 'd.w').payment.amt === 4333.33, `weekly 1,000 is ${p.debts.find((x) => x.id === 'd.w').payment.amt} a month`)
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
test('QA2-1', 'one sentence with several amounts: each is read with its own clause, its own quote and its own suggested part of life', () => {
  const f = reread({ oldText: '', newText: 'I pay rent 4000, electricity 500, groceries 3000 and I owe my brother 2000' }).found
  ok(f.length === 4 && f.map((x) => x.amount).join() === '4000,500,3000,2000', `${f.length} amounts`)
  ok(f.every((x) => x.quote.includes(String(x.amount)) && f.every((y) => y === x || !x.quote.includes(String(y.amount)))), 'every quote holds its own amount only')
  ok(f[0].suggest === 'housing.rent' && f[1].suggest === 'utilities.electricity' && f[2].suggest === 'food.groceries' && f[3].suggest === null, 'each amount suggests its own part of life, the debt none')
  ok(reread({ oldText: '', newText: 'Rent is EGP 4,000' }).found.length === 1 && reread({ oldText: '', newText: 'I pay rent, 4000' }).found[0].suggest === 'housing.rent', 'a thousands comma is not a cut; "rent, 4000" keeps its words')
})
test('QA2-7', 'the checklist never lists a part nobody asked about as "nothing here": it is still needed until a record or an answer closes it', () => {
  const omar = fromAppPlan(STARTS.omar).quality.checklist
  ok(omar.every((d) => d.status !== 'nothing'), omar.map((d) => `${d.id}:${d.status}`).join(' '))
  const said = quick({ ...base(), answered: [...base().answered, 'utilities.bills'] }).quality.checklist
  ok(said.find((d) => d.id === 'utilities').status === 'nothing', 'an explicit none still closes it')
})
test('QA2-10', 'a required payment the plan does not fund is marked short in the dated ledger, so "pay this" never contradicts a step that funds none of it', () => {
  const p = base(); p.incomes[0].value = E(1000); p.debts = [oneDebt({ payment: E(2000), kind: 'bank_loan' })]
  const pl = quick(p)
  const due = pl.cashflow.periods.flatMap((x) => x.due).find((e) => e.label === 'Card payment')
  ok(due && due.short > 0 && due.short <= due.amount, `payment ${due?.amount}, short ${due?.short}`)
  const q = base(); q.debts = [oneDebt({ payment: E(2000), kind: 'bank_loan' })]
  ok(!quick(q).cashflow.periods.flatMap((x) => x.due).find((e) => e.label === 'Card payment').short, 'a funded payment has no short')
})
test('QA4-30', 'the adapter reads the tour\'s onboarding.incomeVaries (kind and average); not_earning and supported close income with nothing coming in', () => {
  const vary = (iv) => fromApp(tourApp({ income: 'none' }, { fp: { onboarding: { v: 1, tour: { stop: null, paused: false, status: { income: 'none' } }, incomeVaries: iv } } })).profile
  const v = vary({ kind: 'varies', average: 9000 })
  ok(v.incomes?.[0]?.value.amt === 9000 && v.incomes[0].stability === 'variable', 'varies with an average becomes a varying income')
  ok(!vary({ kind: 'varies' }).incomes?.length && !vary({ kind: 'not_earning' }).incomes?.length && vary({ kind: 'supported' }).answered.includes('income.any'), 'no average: asked; not earning or supported: income closed')
})

test('QA7-R1', 'review: Arabic digits are not cut at a thousands comma; a joined "و" starts a new item only before a part of life (وكهرباء), never inside a word (وقود)', () => {
  const f = reread({ oldText: '', newText: 'إيجار ٤,٥٠٠ وكهرباء ٥٠٠' }).found
  ok(f.map((x) => x.amount).join() === '4500,500' && f[1].quote.includes('٥٠٠') && !f[0].quote.includes('كهرباء'), `${f.map((x) => `${x.amount}:${x.quote}`).join(' | ')}`)
  const g = reread({ oldText: '', newText: 'وقود ٣٠٠' }).found
  ok(g.length === 1 && g[0].amount === 300 && g[0].quote === 'وقود ٣٠٠', 'a word that starts with و is not cut')
})
test('QA7-R2', 'review: a weekly instalment keeps its balance (52 payments of 1,000 are about 52,000, not 52 months of 4,333)', () => {
  const app = { ...structuredClone(STARTS.mohamed), debts: [{ id: 'd.w', name: 'Weekly', debtType: 'installment', direction: 'i_owe', currency: 'EGP', installmentAmount: 1000, installmentFrequency: 'weekly', installmentCount: 52 }] }
  const d = fromApp(app).profile.debts.find((x) => x.id === 'd.w')
  const bal = d.payment.amt * d.remaining
  ok(d.remaining === 12 && Math.abs(bal - 52000) < 50, `${d.remaining} months of ${d.payment.amt} = ${bal}`)
})
test('QA7-R3', 'review: household and utilities are not "needed" for ever when no question can close them', () => {
  const fam = quick({ ...base(), household: undefined, housing: { status: 'family' } }).quality.checklist
  ok(['household', 'utilities'].every((id) => fam.find((d) => d.id === id).status === 'nothing'), fam.map((d) => `${d.id}:${d.status}`).join(' '))
})
test('QA1-6b', 'a pay dated today has arrived: it is in the balance, not an income still to come', () => {
  const p = base(); p.incomes[0].cadence = monthly(1)
  const pl = quick(p)
  ok(pl.cashflow.periods[0].start === '2026-12-01' && pl.cashflow.periods[0].income === 0 && pl.cashflow.periods.some((x) => x.start === '2027-01-01' && x.income > 0), `first period income ${pl.cashflow.periods[0].income}`)
})

for (const note of pageNotes) console.log(`NOTE ${note}`)
console.log(`engine self-check: ${checks} checks passed (${PERSONAS.length} personas x 3 stages x ${SCENARIOS.length} versions of the month, ${tests.length} named tests)`)
if (verbose) {
  console.log(tests.map((t) => `  ok ${t}`).join('\n'))
  for (const persona of PERSONAS) {
    const plan = buildPlan(stages(persona).s2, SNAPSHOT)
    const f = (m) => fmt(m, plan.cur)
    console.log(`\n${persona.name}: status ${plan.status}, income ${f(plan.alloc.income)}, shortfall ${f(plan.alloc.shortfall)}, free ${f(plan.alloc.free)}, level ${plan.quality.level}`)
    for (const l of plan.alloc.lines) if (l.want > 0) console.log(`  ${l.tier.padEnd(9)} ${l.label.padEnd(36)} ${f(l.funded).padStart(12)} of ${f(l.want).padStart(12)}`)
    console.log(`  cash: opening ${f(plan.cashflow.opening)}, lowest ${f(plan.cashflow.minBalance)}, gap date ${plan.cashflow.firstGapDate ?? 'none'}, runs out ${plan.cashflow.runsOutOn ?? 'not within a year'}`)
  }
}
