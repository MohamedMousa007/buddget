// Page glue for the simulation: holds the state, listens for clicks, re-renders. All logic is in view.js and the engine.
import { initialState, renderPhone, renderLab, renderNav, compute } from './view.js'

let state = initialState()
const $ = (id) => document.getElementById(id)

function render(keepScroll) {
  const phone = $('phone')
  const top = keepScroll ? phone.scrollTop : 0
  phone.innerHTML = renderPhone(state)
  phone.scrollTop = top
  $('lab').innerHTML = renderLab(state)
  $('nav').innerHTML = renderNav(state)
}

const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]')
  if (!t) return
  const { act, id, to, key, d } = t.dataset
  const edits = state.edits
  let keep = true
  if (act === 'go') { state = { ...state, screen: to, sheet: null }; keep = false }
  else if (act === 'persona') { state = { ...initialState(id), tab: state.tab }; keep = false }
  else if (act === 'told') { state = { ...state, told: true, screen: to, sheet: null }; keep = false }
  else if (act === 'reject') state = { ...state, decisions: { ...state.decisions, [id]: state.decisions[id] === 'reject' ? undefined : 'reject' } }
  else if (act === 'choose') state = { ...state, decisions: { ...state.decisions, [id]: { answer: key } } }
  else if (act === 'answer') state = { ...state, told: true, k: compute(state).k + 1 }
  else if (act === 'scenario') state = { ...state, scenario: id }
  else if (act === 'sheet') state = { ...state, sheet: id || null }
  else if (act === 'protect') state = { ...state, edits: { ...edits, protect: toggle(edits.protect, id) } }
  else if (act === 'income') state = { ...state, edits: { ...edits, income: edits.income + Number(d) } }
  else if (act === 'strategy') state = { ...state, edits: { ...edits, strategy: id } }
  else if (act === 'horizon') state = { ...state, edits: { ...edits, horizon: Number(id) } }
  else if (act === 'restart') { state = { ...initialState(state.pid), told: false, k: 0, screen: 'start', tab: state.tab }; keep = false }
  else if (act === 'finish') { state = { ...initialState(state.pid), tab: state.tab }; keep = false }
  else if (act === 'tab') state = { ...state, tab: id }
  else return
  render(keep)
})

render(false)
