import assert from 'node:assert/strict'
import { test as vtest } from 'vitest'
import type { Loose } from '../types'
import { imp } from './support/modules'
import { brokenTexts, rawKeys } from './support/texts'
const ok = (cond: Loose, msg?: Loose) => assert.ok(cond, msg)
const test = (id: string, name: string, fn: () => unknown) => { vtest(`${id} ${name}`, fn as () => Promise<void>) }



const E = (amt: Loose, cur: Loose = 'EGP'): Loose => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day?: Loose) => (day ? { type: 'monthly', day } : { type: 'monthly' })


  const { buildPlan, pricesUpdated } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const { PERSONAS, stages } = await imp('./data/personas.js')
  const money = await imp('./engine/money.js')
  const quick = (p: Loose, snap: Loose = SNAPSHOT, opts: Loose = {}) => buildPlan(p, snap, { sensitivity: false, options: false, ...opts })
  const person = (cur: Loose, country: Loose, extra: Loose = {}): Loose => ({
    id: 'w', country, planCur: cur, household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Salary', value: E(3000, cur), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(2500, cur), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', value: E(1200, cur), cadence: monthly(1), prov: conf }, { id: 'f', cat: 'food.groceries', value: E(500, cur), cadence: monthly(), prov: conf }],
    answered: ['debts.any', 'subs.any', 'savings.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'gameya.any', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any'],
    ...extra,
  })

  test('CUR-1', 'any plan currency the snapshot holds a rate for: Salma planned in dollars builds', async () => {
    const s = { ...stages(PERSONAS.find((p: Loose) => p.id === 'salma')).s2, planCur: 'USD' }
    const plan = buildPlan(s, SNAPSHOT)
    ok(plan.cur === 'USD' && plan.alloc.income > 0 && ['ok', 'timing_gap', 'needs_info', 'shortfall'].includes(plan.status), `status ${plan.status}`)
    const none = buildPlan({ ...s, planCur: 'AFN' }, SNAPSHOT, { sensitivity: false, options: false })
    ok(none.warnings.some((w: Loose) => w.code === 'no_conversion' && /AFN/.test(w.detail)) && none.status !== 'ok', 'a plan currency with no rate: the other currencies are excluded and reported')
  })

  test('RATES-HELD', 'every held rate has two sources within the guard band and a date; a currency outside the held set is excluded and reported, never converted', async () => {
    const { POLICY } = await imp('./engine/policy.js')
    const { REFUSED } = await imp('./data/held-rates.js')
    const held = Object.entries<Loose>(SNAPSHOT.fx)
    ok(held.length >= 141, `${held.length} rates held`)
    for (const [cur, r] of held) {
      ok(Array.isArray(r.sources) && r.sources.length >= 2 && r.sources.every((x: Loose) => x.date && x.value > 0), `${cur}: two dated sources`)
      const vs = r.sources.map((x: Loose) => x.value)
      ok((Math.max(...vs) - Math.min(...vs)) / ((Math.max(...vs) + Math.min(...vs)) / 2) <= POLICY.feed.agreeBand.fx, `${cur}: sources within the band`)
    }
    for (const cur of ['AFN', 'ILS', 'CLF', 'ANG']) ok(!SNAPSHOT.fx[cur] && REFUSED.some((x: Loose) => x.cur === cur), `${cur} is not held, with its reason`)
    const p = person('EGP', 'EG', { accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(2500), prov: conf }, { id: 'afn', label: 'Afghan cash', type: 'cash', role: 'spending', balance: E(10000, 'AFN'), prov: conf }] })
    const plan = quick(p)
    ok(plan.warnings.some((w: Loose) => w.code === 'no_conversion' && w.id === 'afn') && plan.n.opening === 250000, 'money in a currency that is not held is left out and reported, never converted')
    ok(money.decimalsOf('KWD') === 3 && money.decimalsOf('JPY') === 0 && money.decimalsOf('CLP') === 0, 'decimals from the ISO table in the research file')
  })

  test('DISPLAY', 'amounts display with the currency\'s own decimals when a unit is worth half a dollar or more; EGP keeps whole units', async () => {
    ok(money.fmt(2345, 'KWD') === 'KWD 2.345' && money.fmt(820, 'USD') === 'USD 8.20' && money.fmt(123456, 'EGP') === 'EGP 1,235' && money.fmt(1500, 'JPY') === 'JPY 1,500', `${money.fmt(2345, 'KWD')} ${money.fmt(820, 'USD')} ${money.fmt(123456, 'EGP')}`)
    const { explain, topicsFor } = await imp('./engine/explain.js')
    const p = person('KWD', 'KW', { spend: [{ id: 'r', cat: 'housing.rent', value: E(2600.345, 'KWD'), cadence: monthly(1), prov: conf }], incomes: [{ id: 'inc', label: 'Salary', value: E(2400.5, 'KWD'), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }] })
    const plan = buildPlan(p, SNAPSHOT, { sensitivity: false })
    const get = (o: Loose, path: Loose) => path.split('.').reduce((x: Loose, k: Loose) => (x == null ? undefined : x[k]), o)
    for (const t of topicsFor(plan)) for (const nm of explain(plan, p, t.id).numbers) {
      const m = /^KWD (-?[\d,]+(\.\d+)?)$/.exec(nm.text)
      if (m) ok(Math.abs(Number(m[1].replace(/,/g, '')) * 1000 - get(plan, nm.from)) <= 0.5, `${t.id}: ${nm.text} against ${get(plan, nm.from)}`)
    }
    ok(plan.alloc.shortfall === 199845, 'the plan itself keeps every fils')
  })

  test('OVERDRAFT', 'an overdraft: a balance below zero down to a stated limit; past it cash runs short; the overdrawn amount is shown as owed', async () => {
    const p = person('EUR', 'DE', { accounts: [{ id: 'giro', label: 'Girokonto', type: 'bank', role: 'spending', balance: E(-480, 'EUR'), overdraftLimit: E(2500, 'EUR'), prov: conf }] })
    const plan = quick(p)
    ok(!plan.warnings.some((w: Loose) => w.id === 'giro' && w.drops), 'a negative balance with a limit is accepted')
    const od = plan.debts.perDebt.find((d: Loose) => d.id === 'giro.overdraft')
    ok(od && od.balance === 48000 && od.kind === 'overdraft', 'the 480 overdrawn is shown as owed')
    ok(plan.cashflow.opening === -48000 && plan.cashflow.overdraftLimit === 250000 && plan.cashflow.firstGapDate === null && plan.cashflow.minBalance < 0, 'within the limit (480 overdrawn, rent and food before pay), cash does not run short')
    const tight = quick({ ...p, accounts: [{ ...p.accounts[0], overdraftLimit: E(500, 'EUR') }] })
    ok(tight.cashflow.firstGapDate !== null, 'past the limit, cash runs short')
    const nolimit = quick({ ...p, accounts: [{ ...p.accounts[0], overdraftLimit: undefined }] })
    ok(nolimit.questions.some((q: Loose) => q.id === 'account.overdraft:giro' && q.critical), 'without a limit, the limit is asked')
  })

  test('CARD-FIELDS', 'a card holds its balance, limit and rate, and the plan uses them', async () => {
    const p = person('EUR', 'DE', { cards: [{ id: 'cc', label: 'Credit card', type: 'credit', balance: E(2700, 'EUR'), limit: E(3000, 'EUR'), apr: 17.9, prov: conf }] })
    const plan = quick(p)
    const d = plan.n.debts.find((x: Loose) => x.id === 'cc')
    ok(d && d.balance === 270000 && d.limit.amt === 3000 && d.apr === 17.9 && d.fromCard, 'balance, limit and rate')
    const bare = quick({ ...p, cards: [{ id: 'cc', label: 'Credit card', type: 'credit', prov: conf }] })
    ok(bare.questions.some((q: Loose) => q.id === 'card.balance:cc'), 'a credit card with nothing known about it is asked about')
  })

  test('CUR-DEC', 'minor units by currency: three-decimal and zero-decimal currencies round-trip exactly', async () => {
    ok(money.decimalsOf('KWD') === 3 && money.decimalsOf('JPY') === 0 && money.decimalsOf('EGP') === 2, 'the table')
    ok(money.toMinor('12.345', 'KWD') === 12345 && money.toMinor('1500', 'JPY') === 1500 && money.toMinor('10.005', 'EGP') === 1001, 'toMinor')
    ok(money.fmt(12345, 'KWD') === 'KWD 12.345' && money.fmt(1500, 'JPY') === 'JPY 1,500', 'fmt uses the display digits')
    const parts = money.splitExact(12345, [1, 1, 1])
    ok(parts.reduce((a: Loose, b: Loose) => a + b, 0) === 12345, 'splitExact adds up exactly')
    const k = person('KWD', 'KW')
    const plan = quick(k, { ...SNAPSHOT, fx: {} })
    ok(plan.alloc.income === 3000000 && plan.alloc.lines.find((l: Loose) => l.id === 'r').want === 1200000, 'a KWD plan holds fils')
    const j = person('JPY', 'JP')
    ok(quick(j, { ...SNAPSHOT, fx: {} }).alloc.income === 3000, 'a JPY plan holds yen')
  })

  test('CUR-SAME', 'the same profile planned in two currencies: same status, same lines after conversion, within 2 minor units of the coarser per conversion', async () => {
    const mid = { ...SNAPSHOT, fx: { USD: { perUnit: 50, asOf: '2026-12-01', src: 'test' } } }
    const p = person('EGP', 'EG', { incomes: [{ id: 'inc', label: 'Salary', value: E(30000), cadence: monthly(27), net: true, stability: 'fixed', prov: conf }, { id: 'usd', label: 'Freelance', value: E(200, 'USD'), cadence: monthly(15), net: true, stability: 'fixed', prov: conf }] })
    const a = quick(p, mid)
    const b = quick({ ...p, planCur: 'USD' }, mid)
    ok(a.status === b.status, `status ${a.status} and ${b.status}`)
    for (const l of a.alloc.lines) {
      const o = b.alloc.lines.find((x: Loose) => x.id === l.id)
      ok(o && Math.abs(o.want * 50 - l.want) <= 2 * 50 && Math.abs(o.funded * 50 - l.funded) <= 2 * 50, `${l.id}: ${l.want} against ${o?.want} USD cents`)
    }
  })

  test('CUR-NORATE', 'a profile wholly in one currency uses no rate at all, and works with an empty rates table', async () => {
    for (const cur of ['EGP', 'USD', 'SAR']) {
      const plan = quick(person(cur, cur === 'SAR' ? 'SA' : 'EG'), { ...SNAPSHOT, fx: {}, gold: null })
      const via = JSON.stringify(plan.n).includes('"via"')
      ok(!via && !plan.warnings.some((w: Loose) => w.code === 'no_conversion') && plan.alloc.income === 300000, `${cur}: no conversion ran`)
    }
  })

  test('CUR-RESIDENTS', 'an Egyptian resident planning in USD and a Saudi resident planning in SAR both build with a sensible status', async () => {
    const eg = quick(person('USD', 'EG'))
    ok(eg.status === 'ok' || eg.status === 'needs_info', `EG/USD ${eg.status}`)
    const sa = quick(person('SAR', 'SA'))
    ok((sa.status === 'ok' || sa.status === 'needs_info') && sa.warnings.some((w: Loose) => w.code === 'not_held'), `SA/SAR ${sa.status}: inflation held since the second check; saving rates and gold reported as not held`)
  })

  test('KEYS', 'every user-facing string has a key and params; a key always renders the same English', async () => {
    const { render } = await imp('./engine/keys.js')
    const seen = new Map()
    const check = (s: Loose, where: Loose) => {
      ok(s && typeof s.key === 'string' && s.params && typeof s.text === 'string', `${where}: no key`)
      ok(render(s.template, s.params) === s.text, `${where}: "${s.text}" does not render from its key`)
      const was = seen.get(s.key)
      ok(was === undefined || was === s.template, `${where}: key ${s.key} has two English templates`)
      seen.set(s.key, s.template)
    }
    for (const p of PERSONAS) for (const st of [stages(p).s0, stages(p).s1, stages(p).s2]) {
      const plan = buildPlan(st, SNAPSHOT, { sensitivity: false })
      for (const q of plan.questions) { check(q.strings.ask, `${q.id} ask`); check(q.strings.why, `${q.id} why`); for (const f of q.fields) check(f.strings.label, `${q.id} ${f.key}`) }
      for (const w of plan.warnings) check(w.strings, `warning ${w.code}`)
    }
    const a = buildPlan(stages(PERSONAS[0]).s2, SNAPSHOT, { locale: 'ar' })
    const b = buildPlan(stages(PERSONAS[0]).s2, SNAPSHOT)
    ok(money.stable(a) === money.stable(b), 'the engine takes no locale: the plan is the same whatever language is asked for')
  })

  test('EXPLAIN', 'every topic explains, and every number in every paragraph is a figure in the plan', async () => {
    const { topicsFor, explain, matchTopic } = await imp('./engine/explain.js')
    const get = (o: Loose, path: Loose) => path.split('.').reduce((x: Loose, k: Loose) => (x == null ? undefined : x[k]), o)
    for (const p of PERSONAS) for (const st of [stages(p).s0, stages(p).s1, stages(p).s2]) {
      const plan = buildPlan(st, SNAPSHOT, { sensitivity: true })
      const topics = topicsFor(plan)
      ok(topics.length >= 4 && topics.every((x: Loose) => x.id && x.ask), `${p.id}: topics`)
      for (const x of topics) {
        const e = explain(plan, st, x.id)
        ok(e && e.title && e.paragraphs.length > 0, `${p.id} ${x.id}: no explanation`)
        const allowed = new Set(e.numbers.map((n: Loose) => n.text))
        for (const nm of e.numbers) ok(get(plan, nm.from) === nm.value, `${p.id} ${x.id}: ${nm.from} is not ${nm.value}`)
        for (const para of e.paragraphs) for (const tok of para.match(/\d[\d,.]*\d|\d/g) ?? []) ok(allowed.has(tok) || [...allowed].some((a: Loose) => a.includes(tok)), `${p.id} ${x.id}: "${tok}" is not a plan figure in "${para}"`)
      }
      ok(matchTopic(plan, 'qwerty zxcv') === null, 'unmatched text gives null')
      ok(matchTopic(plan, 'why is my safety net so big?') === 'reserve', 'matched text gives the topic')
    }
  })
