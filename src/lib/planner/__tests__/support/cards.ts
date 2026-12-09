// check-n6 helpers that need intake: every option of every open card resolves, and the states that reach the rarer
// engine strings.
import { imp } from './modules'
import type { Loose } from '../../types'

/** Every option of every open card applies cleanly: its category exists, the record it names exists, its fields are known. */
export async function cardsResolve(profile: Loose, ok: Loose, tag: Loose) {
  const { CATS } = await imp('./engine/catalog.js')
  const { FIELDS, answerChecked } = await imp('./intake/answers.js')
  const { buildPlan } = await imp('./engine/plan.js')
  const { SNAPSHOT } = await imp('./data/snapshot.js')
  const drops = (p: Loose) => buildPlan(p, SNAPSHOT, { sensitivity: false, options: false }).warnings.filter((w: Loose) => w.drops).map((w: Loose) => `${w.id}:${w.code}`)
  const before = new Set(drops(profile))
  for (const card of profile.pending ?? []) {
    for (const o of card.options) {
      const dom = o.domain ?? card.domain
      const recs = [o.data, o.fill?.data].filter(Boolean)
      ok(recs.every((d) => d.cat === undefined || CATS[d.cat]), `${tag}: card ${card.id} "${o.label}" names a missing category`)
      ok([o.targetId && [dom, o.targetId], o.replaces && [o.replaces.domain, o.replaces.id], o.fill && [o.fill.domain, o.fill.id], o.payments && [o.payments.domain, o.payments.id], o.adjust && [o.adjust.domain, o.adjust.id]].filter(Boolean).every(([d, id]) => (profile[d] ?? []).some((r: Loose) => r.id === id)), `${tag}: card ${card.id} "${o.label}" names a missing record`)
      ok(!o.data || !FIELDS[dom] || Object.keys(o.data).every((k) => FIELDS[dom].includes(k)), `${tag}: card ${card.id} "${o.label}" carries an unknown field`)
      const out = answerChecked(profile, `card:${card.id}`, [{ choice: o.key, ...(o.data?.mg !== undefined || JSON.stringify(o.data ?? {}).includes('"mg"') ? { karat: '21 karat' } : {}) }])
      if (out.result !== 'applied') continue
      const fresh = drops(out.profile).filter((x: Loose) => !before.has(x))
      ok(fresh.length === 0, `${tag}: card ${card.id} "${o.label}" leaves money out: ${fresh.join(', ')}`)
    }
  }
}

/** States that reach the rarer engine strings: a removed unnamed card with costs on it, a support overlap on an unnamed
 * record, and a cost whose card is gone. Built from any profile, in its own country and currency. */
export async function edgeStates(base: Loose) {
  const A = await imp('./intake/answers.js')
  const cur = base.planCur
  const money = (amt: Loose) => ({ amt, cur })
  const withCard = { ...base, cards: [{ id: 'cards.k7', type: 'credit', balance: money(900), payment: money(100), paysInFull: 'no' }], spend: [...(base.spend ?? []), { id: 'spend.food0', cat: 'food.groceries', value: money(400), cadence: { type: 'monthly' }, paidBy: 'cards.k7' }] }
  const removed = A.answerChecked(withCard, 'card.due:cards.k7', [{ domain: 'cards', remove: true }]).profile
  const overlap = { ...base, spend: [...(base.spend ?? []), { id: 'spend.rent0', cat: 'housing.rent', value: money(700), cadence: { type: 'monthly', day: 1 } }, { id: 'spend.send0', cat: 'family.support', value: money(500), cadence: { type: 'monthly' }, covers: ['rent'] }] }
  const gone = { ...base, spend: [...(base.spend ?? []), { id: 'spend.ins0', cat: 'transport.car_insurance', value: money(300), cadence: { type: 'monthly' }, paidBy: 'cards.gone' }] }
  return { removed, overlap, gone }
}
