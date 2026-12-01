// Renders every screen for every invented person at every step, in Node, and fails on a crash or a broken value.
//   node docs/product/financial-planner-discovery/simulation/smoke.mjs
import assert from 'node:assert/strict'
import { SCREENS, initialState, renderPhone, renderLab, renderNav, compute } from './view.js'
import { PERSONAS } from './data/personas.js'
import { SCENARIOS } from './engine/allocate.js'

let renders = 0
const check = (html, tag) => {
  renders++
  assert.ok(!/undefined|NaN|\[object Object\]|null/.test(html.replace(/data-id=""/g, '')), `${tag}: a broken value reached the page`)
}

for (const p of PERSONAS) {
  for (let k = 0; k <= p.answers.length; k++) {
    for (const told of [false, true]) {
      for (const scenario of SCENARIOS) {
        for (const [screen] of SCREENS) {
          const state = { ...initialState(p.id), told, k, scenario, screen }
          check(renderPhone(state), `${p.id} k=${k} told=${told} ${scenario} ${screen}`)
        }
      }
      const state = { ...initialState(p.id), told, k }
      for (const tab of ['engine', 'before', 'about']) check(renderLab({ ...state, tab }), `${p.id} lab ${tab}`)
      check(renderNav(state), `${p.id} nav`)
    }
  }
  // Every line opens its sheet; every card can be removed; edits recalculate.
  const full = initialState(p.id)
  for (const l of compute(full).plan.alloc.lines) check(renderPhone({ ...full, sheet: l.id }), `${p.id} sheet ${l.id}`)
  for (const c of p.candidates ?? []) {
    check(renderPhone({ ...full, decisions: { [c.id]: 'reject' } }), `${p.id} reject ${c.id}`)
    check(renderPhone({ ...full, screen: 'understood', decisions: { [c.id]: 'reject' } }), `${p.id} reject card ${c.id}`)
  }
  for (const income of [-40000, -2000, 2000, 20000]) check(renderPhone({ ...full, edits: { ...full.edits, income, strategy: 'snowball', horizon: 12 } }), `${p.id} income ${income}`)
}
console.log(`page smoke test: ${renders} renders, no crash and no broken value`)
