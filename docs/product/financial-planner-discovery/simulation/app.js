// Page glue only: turns clicks and changes into actions, hands them to reduce(), renders. No logic lives here.
import { renderPhone, renderLab, renderNav, announce } from './view.js'
import { initialState, reduce, actionFrom } from './state.js'
import { realize } from './kit/real.js'

// mockup.html is the app alone (state.mode 'app'): it opens on the person chooser. index.html is the reviewer lab.
const APP = Boolean(document.querySelector('[data-app]'))
let state = APP ? { ...initialState(), mode: 'app', screen: 'start' } : initialState()
let opener = null // the control that opened the sheet now open, to return focus to it
let lastQ = null // the question on screen, so only a new one slides in
const $ = (id) => document.getElementById(id)

/** A stable description of an element, so focus can return to the same control after a re-render. */
const keyOf = (d) => (d?.act ? JSON.stringify([d.act, d.id, d.to, d.key, d.n]) : null)

function render(prev) {
  const phone = $('phone')
  const moved = !prev || prev.screen !== state.screen || prev.pid !== state.pid
  const keep = phone.querySelector('.screen')?.scrollTop ?? 0
  const focusKey = keyOf(document.activeElement?.dataset)
  const focusIn = document.activeElement?.closest?.('#phone, #lab, #nav')?.id
  const hadSheet = Boolean(phone.querySelector('.sheet'))
  // The phone is painted with the app's own class strings (kit/real.js) over the hooks the screens write.
  phone.innerHTML = realize(renderPhone(state))
  // A new question slides in with its line and figure (CSS, only when motion is allowed), from the top, with focus on
  // its title; a re-render of the same question (a typed amount) neither animates nor moves.
  const qb = phone.querySelector('.q-body')
  const qk = qb ? qb.dataset.q ?? [...Object.keys(qb.dataset)].join() : null
  const qNew = Boolean(qb && prev && qk !== lastQ)
  if (qNew) phone.querySelector('.frame')?.classList.add('q-enter')
  lastQ = qk
  // The page's language and direction follow the interface language; the reviewer parts are pinned to English.
  document.documentElement.lang = state.lang
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.dataset.locale = state.lang // the app's Arabic font rules key on html[data-locale='ar']
  if (!APP) { $('lab').innerHTML = renderLab(state); $('nav').innerHTML = renderNav(state) }
  const scroller = phone.querySelector('.screen')
  if (scroller) scroller.scrollTop = moved || qNew ? 0 : keep
  if (state.theme === 'auto') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = state.theme
  // The app's dark tokens hang on a .dark class (globals.css); "auto" follows the system.
  document.documentElement.classList.toggle('dark', state.theme === 'dark' || (state.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches))
  // Any sheet, the cheer included, is found in the page: focus moves in on opening and returns on closing.
  const hasSheet = Boolean(phone.querySelector('.sheet'))
  const opened = hasSheet && (!hadSheet || prev?.sheet !== state.sheet)
  const closed = hadSheet && !hasSheet
  if (opened) opener = focusKey
  const target = opened ? phone.querySelector('.sheet [data-act]') : (moved || qNew) && prev ? phone.querySelector('h2') : focusKey && focusIn ? [...$(focusIn).querySelectorAll('[data-act]')].find((el) => keyOf(el.dataset) === focusKey) : null
  const back = closed && opener ? [...document.querySelectorAll('[data-act]')].find((el) => keyOf(el.dataset) === opener) : null
  if (closed) opener = null
  ;(back ?? target ?? (closed ? phone.querySelector('h2') : null))?.focus({ preventScroll: !moved && !opened && !qNew })
  // Keep the current step in view in the step list, without scrolling the page itself.
  if (moved && !APP) {
    const nav = $('nav')
    const on = nav.querySelector('[aria-current="step"]')
    if (on) nav.scrollLeft = on.offsetLeft - nav.clientWidth / 2 + on.clientWidth / 2
  }
}

// Replacing the page removes the focused field, and some browsers fire its blur (and so its change) in the middle of
// that: an action that arrives while a render is under way waits for it, so the page is never replaced twice at once.
let painting = false
const waiting = []
function dispatch(action) {
  if (painting) { waiting.push(action); return }
  const prev = state
  state = reduce(state, action)
  if (state === prev) return
  painting = true
  try { render(prev) } finally { painting = false }
  const say = announce(prev, state, action)
  if (say) { $('live').textContent = ''; requestAnimationFrame(() => { $('live').textContent = say }) }
  while (waiting.length) dispatch(waiting.shift())
}

// Tapping a button while a field has focus fires the field's change first. That re-render replaces the button before
// the click lands, so the tap would be lost: the button pressed is remembered and dispatched right after the change.
let pressed = null
let skipClick = null
document.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('button[data-act]')
  skipClick = null // a browser that drops the click on a replaced button must not swallow the next tap
  pressed = t && !t.disabled ? { data: { ...t.dataset }, at: Date.now() } : null
})
document.addEventListener('change', (e) => {
  const t = e.target.closest('input[data-act], select[data-act], textarea[data-act]')
  if (!t) return
  dispatch(actionFrom(t.dataset, t.value))
  if (pressed && Date.now() - pressed.at < 1000) {
    const p = pressed
    pressed = null
    skipClick = keyOf(p.data)
    dispatch(actionFrom(p.data))
  }
})
document.addEventListener('click', (e) => {
  const t = e.target.closest('button[data-act]')
  const key = keyOf(t?.dataset)
  if (skipClick) { const skip = skipClick === key; skipClick = null; if (skip) return }
  pressed = null
  if (t && !t.disabled) dispatch(actionFrom(t.dataset))
})
// AmountHero sizes its input to a hidden copy of the digits: keep the copy in step while typing (the screen re-renders
// only on change).
document.addEventListener('input', (e) => {
  const i = e.target.closest?.('[data-ah]')
  const m = i?.parentElement?.querySelector('[data-mirror]')
  if (m) m.textContent = i.value || '0'
})
document.addEventListener('keydown', (e) => {
  // Enter in a question's field saves it and continues: the field commits first (blur fires its change), then the
  // question's own Continue is pressed. Only where a question screen has one.
  const cont = () => [...document.querySelectorAll('#phone .dock [data-act]')].find((b) => b.dataset.act === 'fSave')
  if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT' && e.target.dataset.act && cont()) {
    e.preventDefault()
    e.target.blur()
    cont()?.click()
    return
  }
  if (e.key !== 'Escape') return
  if (state.sheet) dispatch({ type: 'sheetClose' })
  else if ($('phone').querySelector('.sheet.cheer')) dispatch({ type: 'cheer' })
})
// Touch and pen: the grip drags with pointer events (HTML drag and drop does not fire on touch). Same result: rankMove.
let pdrag = null
document.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest?.('.grip')
  const row = grip?.closest('[data-drag]')
  if (!row || e.pointerType === 'mouse') return
  pdrag = { id: row.dataset.drag, to: row.dataset.index }
  grip.setPointerCapture?.(e.pointerId)
  e.preventDefault()
})
document.addEventListener('pointermove', (e) => {
  if (!pdrag) return
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drag]')
  document.querySelectorAll('[data-drag].drop-here').forEach((x) => x.classList.remove('drop-here'))
  if (over) { pdrag.to = over.dataset.index; over.classList.add('drop-here') }
})
document.addEventListener('pointerup', () => {
  if (!pdrag) return
  const d = pdrag
  pdrag = null
  dispatch({ type: 'rankMove', id: d.id, n: d.to })
})
document.addEventListener('pointercancel', () => { pdrag = null })
// Drag to reorder what is owed: a drop becomes rankMove; Move up and Move down do the same from the keyboard.
let dragging = null
document.addEventListener('dragstart', (e) => { const r = e.target.closest?.('[data-drag]'); dragging = r ? r.dataset.drag : null; if (r) e.dataTransfer.effectAllowed = 'move' })
document.addEventListener('dragover', (e) => { if (dragging && e.target.closest?.('[data-drag]')) e.preventDefault() })
document.addEventListener('drop', (e) => {
  const r = e.target.closest?.('[data-drag]')
  if (!dragging || !r) return
  e.preventDefault()
  dispatch({ type: 'rankMove', id: dragging, n: r.dataset.index })
  dragging = null
})

// The frame is a real phone size (413 by 872 with its bezel). When the window cannot hold it, the whole frame is scaled
// down in proportion; it is never given another shape. Only on a touch phone is the frame gone (see styles.css).
const DEVICE = { w: 413, h: 872 }
function fitDevice() {
  const d = document.querySelector('.device')
  if (!d) return
  const app = Boolean(document.querySelector('.app-shell'))
  const narrow = app ? innerWidth <= 520 : innerWidth <= 900
  const framed = !(narrow && matchMedia('(pointer: coarse)').matches) // only a real touch phone goes frameless
  d.style.zoom = framed ? String(Math.min(1, (innerHeight - 24) / DEVICE.h, (innerWidth - 24) / DEVICE.w).toFixed(3)) : ''
}
addEventListener('resize', fitDevice)
fitDevice()

render(null)
