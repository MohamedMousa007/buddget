// Fixes after the targeted run (n6). Each test is synthetic: a general rule.
// Run by check.mjs; on its own, `node check-n6.mjs` runs all and lists failures (used to show each failing first).
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const E = (amt, cur = 'EGP') => ({ amt, cur })
const conf = { source: 'question', status: 'confirmed', at: '2026-12-01' }
const monthly = (day) => (day ? { type: 'monthly', day } : { type: 'monthly' })
const imp = (p) => import(new URL(p, import.meta.url))
const DONE = ['subs.any', 'irregular.any', 'goals.any', 'lifestyle', 'support.family', 'food.groceries', 'transport.any', 'personal.any', 'bills.other', 'health.any', 'events.coming', 'owed.to.you', 'savings.any', 'debts.any', 'gameya.any', 'stock.any', 'utilities.bills', 'debts.more:no']
const RAW_KEY = /\b[a-z]+\.[a-z_]+[a-z]\b|\b[a-z]+_[a-z_]+\b/

/** Every option of every open card applies cleanly: its category exists, the record it names exists, its fields are known. */
export async function cardsResolve(profile, ok, tag) {
  const { CATS } = await imp('./engine/catalog.js')
  const { FIELDS, answerChecked } = await imp('./intake/answers.js')
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const drops = (p) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false }).warnings.filter((w) => w.drops).map((w) => `${w.id}:${w.code}`)
  const before = new Set(drops(profile))
  for (const card of profile.pending ?? []) {
    for (const o of card.options) {
      const dom = o.domain ?? card.domain
      const recs = [o.data, o.fill?.data].filter(Boolean)
      ok(recs.every((d) => d.cat === undefined || CATS[d.cat]), `${tag}: card ${card.id} "${o.label}" names a missing category`)
      ok([o.targetId && [dom, o.targetId], o.replaces && [o.replaces.domain, o.replaces.id], o.fill && [o.fill.domain, o.fill.id], o.payments && [o.payments.domain, o.payments.id], o.adjust && [o.adjust.domain, o.adjust.id]].filter(Boolean).every(([d, id]) => (profile[d] ?? []).some((r) => r.id === id)), `${tag}: card ${card.id} "${o.label}" names a missing record`)
      ok(!o.data || !FIELDS[dom] || Object.keys(o.data).every((k) => FIELDS[dom].includes(k)), `${tag}: card ${card.id} "${o.label}" carries an unknown field`)
      const out = answerChecked(profile, `card:${card.id}`, [{ choice: o.key, ...(o.data?.mg !== undefined || JSON.stringify(o.data ?? {}).includes('"mg"') ? { karat: '21 karat' } : {}) }])
      if (out.result !== 'applied') continue
      const fresh = drops(out.profile).filter((x) => !before.has(x))
      ok(fresh.length === 0, `${tag}: card ${card.id} "${o.label}" leaves money out: ${fresh.join(', ')}`)
    }
  }
}

/** Every option label, question text and sentence shown to a person, that reads as a raw key. */
export async function rawKeys(plan, profile) {
  const { topicsFor, explain } = await imp('./engine/explain.js')
  const bad = []
  // A cited source (a web address or a file name) is a citation, not a key.
  const cited = (s) => s.replace(/\S*\/\S*/g, ' ').replace(/[\w.-]+\.(md|com|org|net|json|js|mjs|gov|io|eg|sa)\b/g, ' ')
  const see = (where, s) => { if (typeof s === 'string' && RAW_KEY.test(cited(s))) bad.push(`${where}: ${s}`) }
  for (const q of plan.questions) { see(`${q.id} ask`, q.ask); see(`${q.id} why`, q.why); for (const o of q.options ?? []) see(`${q.id} option`, o) }
  for (const c of profile.pending ?? []) for (const o of c.options) see(`card ${c.id} option`, o.label)
  for (const w of plan.warnings) { see(`warning ${w.code}`, w.what); see(`warning ${w.code}`, w.detail) }
  for (const s of [plan.verdict.lean?.text, plan.verdict.livingText?.text, plan.cashflow.note?.text, plan.cashflow.closeGap?.text, ...(plan.cards ?? []).flatMap((c) => [c.modeText?.text, c.growthText?.text, c.limitText?.text])]) see('sentence', s)
  for (const t of topicsFor(plan)) { see(`topic ${t.id}`, t.ask); for (const p of explain(plan, profile, t.id)?.paragraphs ?? []) see(`explain ${t.id}`, p) }
  return bad
}


/** States that reach the rarer engine strings: a removed unnamed card with costs on it, a support overlap on an unnamed
 * record, and a cost whose card is gone. Built from any profile, in its own country and currency. */
export async function edgeStates(base) {
  const A = await imp('./intake/answers.js')
  const cur = base.planCur
  const money = (amt) => ({ amt, cur })
  const withCard = { ...base, cards: [{ id: 'cards.k7', type: 'credit', balance: money(900), payment: money(100), paysInFull: 'no' }], spend: [...(base.spend ?? []), { id: 'spend.food0', cat: 'food.groceries', value: money(400), cadence: { type: 'monthly' }, paidBy: 'cards.k7' }] }
  const removed = A.answerChecked(withCard, 'card.due:cards.k7', [{ domain: 'cards', remove: true }]).profile
  const overlap = { ...base, spend: [...(base.spend ?? []), { id: 'spend.rent0', cat: 'housing.rent', value: money(700), cadence: { type: 'monthly', day: 1 } }, { id: 'spend.send0', cat: 'family.support', value: money(500), cadence: { type: 'monthly' }, covers: ['rent'] }] }
  const gone = { ...base, spend: [...(base.spend ?? []), { id: 'spend.ins0', cat: 'transport.car_insurance', value: money(300), cadence: { type: 'monthly' }, paidBy: 'cards.gone' }] }
  return { removed, overlap, gone }
}

export async function runN6(t) {
  const { ok, test } = t
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const R = await imp('./intake/resolve.js')
  const A = await imp('./intake/answers.js')
  const quick = (p, opts = {}) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false, ...opts })
  const person = (extra = {}) => ({
    id: 'n', country: 'EG', planCur: 'EGP', household: { adults: 1 }, housing: { status: 'rent' }, car: { owned: false },
    incomes: [{ id: 'inc', label: 'Pay', value: E(30000), cadence: monthly(25), net: true, stability: 'fixed', prov: conf }],
    accounts: [{ id: 'acc', label: 'Bank', type: 'bank', role: 'spending', balance: E(20000), prov: conf }],
    spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }],
    answered: [...DONE],
    ...extra,
  })

  await test('N6-1', 'another payment of a yearly cost held as spending keeps its category; every option of every card resolves before it is offered', async () => {
    const p = person({ spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'spend.c5', cat: 'education.school', label: 'School fees', value: E(45000), cadence: { type: 'annual', month: 9 }, prov: conf }] })
    const [c] = R.resolve(p, [{ id: 'c6', domain: 'irregular', data: { cat: 'education.school', label: 'School second term', value: E(24000), due: '2027-01-15' }, quote: 'the second term is 24,000 due on January 15th', certainty: 'explicit' }], { utterance: 'the second term is 24,000 due on January 15th' })
    const held = R.apply(p, [c], {}, {})
    const out = A.answerChecked(held, 'card:c6', [{ choice: 'Another payment of "School fees": one cost paid more than once a year' }])
    ok(out.result === 'applied' && !quick(out.profile).warnings.some((w) => w.drops), `${out.result} ${quick(out.profile).warnings.map((w) => w.detail).join('; ')}`)
    await cardsResolve(held, ok, 'n6 school')
  })

  await test('N6-2', 'no option label, question text or sentence shows a raw category key', async () => {
    const p = person({ spend: [{ id: 'r', cat: 'housing.rent', value: E(8000), cadence: monthly(1), prov: conf }, { id: 'ins', cat: 'transport.car_insurance', value: E(3000), cadence: monthly(), prov: conf }], cards: [{ id: 'k', label: 'Card', type: 'credit', balance: E(1000), prov: conf }], answered: DONE })
    const [c] = R.resolve(p, [{ id: 'c1', domain: 'spend', data: { cat: 'transport.car_insurance', value: E(3500), cadence: monthly() }, quote: 'car insurance is 3,500 a month', certainty: 'explicit' }], { utterance: 'car insurance is 3,500 a month' })
    const st = R.apply(p, [c], {}, {})
    const bad = await rawKeys(quick(st), st)
    ok(bad.length === 0, bad.join(' | '))
  })

  await test('N6-3', 'the headline says when everyday spending as lived does not fit, and `fits` answers one question', async () => {
    const p = person({ spend: [{ id: 'r', cat: 'housing.rent', label: 'Rent', value: E(20000), cadence: monthly(1), prov: conf }, { id: 'out', cat: 'food.eating_out', label: 'Eating out', value: E(12000), cadence: monthly(), prov: conf }] })
    const plan = quick(p)
    const v = plan.verdict
    ok(plan.status !== 'shortfall' && v.covered === true && v.livingShort > 0 && v.fits === false, JSON.stringify({ s: plan.status, c: v.covered, l: v.livingShort, f: v.fits }))
    ok(v.livingText?.text === `What you must pay is covered. Your everyday spending as you live now is ${(await imp('./engine/money.js')).fmt(v.livingShort, 'EGP')} more than what is left.` && v.livingText.strings?.key, JSON.stringify(v.livingText))
    const fine = quick(person())
    ok(fine.verdict.livingShort === 0 && fine.verdict.fits === true && !fine.verdict.livingText, 'fits when it does')
    const { readingOf } = await imp('./replay.mjs')
    ok(readingOf(plan).verdict === 'short', 'the comparison reads it as short')
  })

  await test('N6-4', 'the removed-card question, the support-overlap question and the missing-card warning name things, never null, an id or a key', async () => {
    const { brokenTexts } = await imp('./check-n2.mjs')
    const st = await edgeStates(person())
    const q = quick(st.removed).questions.find((x) => x.id === 'card:removed.cards.k7')
    ok(q && q.ask === 'What should happen to what this card carries?', JSON.stringify(q?.ask))
    const named = await edgeStates(person())
    const o = quick(st.overlap).questions.find((x) => x.id === 'support.overlap:spend.rent0')
    ok(o && /^Rent is listed, and Family support pays/.test(o.ask), JSON.stringify(o?.ask))
    const w = quick(st.gone).warnings.find((x) => x.code === 'card_missing')
    ok(w && w.what === '"Car insurance"', JSON.stringify(w))
    for (const [k, p] of Object.entries(named)) {
      const plan = quick(p)
      const bad = [...await brokenTexts(plan, p), ...await rawKeys(plan, p)]
      ok(bad.length === 0, `${k}: ${bad.join(' | ')}`)
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let checks = 0
  const failed = []
  const passed = []
  await runN6({
    ok: (c, m) => { checks++; assert.ok(c, m) },
    test: async (id, name, fn) => { try { await fn(); passed.push(id) } catch (e) { failed.push(`${id}: ${e.message.split('\n')[0]}`) } },
  })
  console.log(`n6 checks: ${checks}; passed ${passed.join(', ') || 'none'}`)
  for (const f of failed) console.log(`FAILED ${f}`)
  if (failed.length) process.exitCode = 1
}
