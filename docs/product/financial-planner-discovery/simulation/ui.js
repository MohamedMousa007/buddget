// The only place interactive elements are written. Every one names an action that reduce() handles, or it is a
// "not part of this demo" control: disabled, tagged, and with no action at all. A name reduce does not know throws.
import { HANDLED } from './state.js'
import { t } from './copy.js'

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

/** The data attributes that carry an action. Throws on an action reduce() does not handle. */
export function act(type, params = {}) {
  if (!HANDLED.has(type)) throw new Error(`ui: no handler for action "${type}"`)
  return ` data-act="${type}"${Object.entries(params).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}`
}

const aria = ({ pressed, current, label, controls, describedby } = {}) =>
  `${pressed !== undefined ? ` aria-pressed="${pressed ? 'true' : 'false'}"` : ''}${current ? ' aria-current="step"' : ''}${label ? ` aria-label="${esc(label)}"` : ''}${controls ? ` aria-expanded="${controls === 'open' ? 'true' : 'false'}"` : ''}${describedby ? ` aria-describedby="${esc(describedby)}"` : ''}`
/** Actions that open a sheet: their controls say so (aria-haspopup). */
const POPUP = new Set(['pickOpen', 'sheet', 'askOpen', 'close', 'qRecTile'])
const pop = (type) => (POPUP.has(type) ? ' aria-haspopup="dialog"' : '')

/** A button whose label is plain text. `cls`: primary, ghost, tiny, chip-btn. */
export const btn = (label, type, params = {}, o = {}) => `<button type="button" class="btn ${o.cls ?? ''}"${act(type, params)}${aria(o)}${pop(type)}>${esc(label)}</button>`

/** A button holding richer content (a row, a selectable card). The inner HTML is the caller's, already escaped. */
export const tap = (html, type, params = {}, o = {}) => `<button type="button" class="${o.cls ?? 'tap'}"${act(type, params)}${aria(o)}${pop(type)}>${html}</button>`

/** A choice chip: pressed when selected. Re-pressing a pressed chip may change nothing; that is allowed. */
export const choice = (label, type, params, on, o = {}) => btn(label, type, params, { ...o, cls: `pill ${on ? 'on' : ''} ${o.cls ?? ''}`, pressed: Boolean(on) })

/** A labelled text or number field (ui/input.tsx size "brand" under a ui/label.tsx label). The action fires on change
 * (not per keystroke), with the typed value. The hint and the error sit outside the label, tied to the input by
 * aria-describedby; the live region in app.js announces errors. */
export function field({ id, label, type, params = {}, value = '', mode = 'decimal', dir, hint, err, inputType = 'text', autocomplete = 'off', name }) {
  const hid = hint ? `${id}-hint` : '', eid = err ? `${id}-err` : ''
  const by = [hid, eid].filter(Boolean).join(' ')
  return `<div class="fld"><label class="fld-l" for="${esc(id)}">${esc(label)}</label><input class="input" id="${esc(id)}" type="${inputType}" inputmode="${mode}" autocomplete="${autocomplete}" value="${esc(value)}"${dir ? ` dir="${dir}"` : ''}${name ? ` aria-label="${esc(name)}"` : ''}${by ? ` aria-describedby="${esc(by)}"` : ''}${err ? ' aria-invalid="true"' : ''}${act(type, params)}>${hint ? `<small class="fld-h" id="${esc(hid)}">${esc(hint)}</small>` : ''}${err ? `<small class="err" id="${esc(eid)}">${esc(err)}</small>` : ''}</div>`
}

const described = (id, hint, err) => { const by = [hint && `${id}-hint`, err && `${id}-err`].filter(Boolean).join(' '); return `${by ? ` aria-describedby="${esc(by)}"` : ''}${err ? ' aria-invalid="true"' : ''}` }
const notes = (id, hint, err) => `${hint ? `<small class="fld-h" id="${esc(id)}-hint">${esc(hint)}</small>` : ''}${err ? `<small class="err" id="${esc(id)}-err">${esc(err)}</small>` : ''}`

/** AmountHero (ui/AmountHero.tsx): the big centred amount, its input named by aria-label (the app shows no label), the
 * currency unit after it (`unit`, a control or plain text) and the line under it. In the app the digits sit in a
 * <label>; here a <div>, because a control inside a label is refused by the page's accessibility checks. */
export function amountHero({ id, label, type, params = {}, value = '', unit = '', line = '', hint, err, top = '' }) {
  return `<div class="amount-hero">${top}<div class="ah-row" dir="ltr"><div class="ah-label"><span class="ah-box"><span class="ah-mirror" aria-hidden="true" data-mirror="1">${esc(value || '0')}</span><input class="ah-input" data-ah="1" id="${esc(id)}" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(value)}" aria-label="${esc(label)}"${described(id, hint, err)}${act(type, params)}></span></div>${unit}</div>${line ? `<p class="ah-line">${esc(line)}</p>` : ''}${notes(id, hint, err)}</div>`
}

/** AmountField (ui/AmountField.tsx, the glass look the builder uses): a 52 px box, the amount in the mono face and the
 * currency after it. The box is inline style, as in the app. */
export function amountField({ id, label, type, params = {}, value = '', unit = '', hint, err }) {
  return `<div class="amount-field"><label class="fld-l" for="${esc(id)}">${esc(label)}</label><div dir="ltr" style="display:flex;align-items:center;gap:8px;width:100%;height:52px;background:var(--color-brand-elevated);border:1px solid var(--color-brand-border);border-radius:14px;padding:0 14px"><input class="af-input" id="${esc(id)}" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(value)}" style="font-family:var(--font-mono);font-weight:700;font-size:24px;letter-spacing:-0.02em;color:var(--color-brand-text-primary)"${described(id, hint, err)}${act(type, params)}>${unit}</div>${notes(id, hint, err)}</div>`
}

/** InputRow / TextRow (accounts AddAccountSheet, debts SheetParts): a PickerRow-shaped row with its input at the end. */
export function inputRow({ id, label, type, params = {}, value = '', placeholder = '', mode = 'text', amount = false, err }) {
  return `<div class="in-row"><label class="in-row-l" for="${esc(id)}">${esc(label)}</label><input class="in-row-v${amount ? ' amt' : ''}" id="${esc(id)}" type="text" inputmode="${mode}" autocomplete="off" dir="auto" placeholder="${esc(placeholder)}" value="${esc(value)}"${described(id, null, err)}${act(type, params)}></div>${notes(id, null, err)}`
}

/** HeroNameField (ui/HeroNameField.tsx): the centred name under a record's tile, dashed until typed, with the pencil. */
export function nameField({ id, label, type, params = {}, value = '', placeholder = '', pencil = '', err }) {
  return `<div class="hn-label"><input class="hn-input" id="${esc(id)}" type="text" dir="auto" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(value)}" aria-label="${esc(label)}"${described(id, null, err)}${act(type, params)}>${pencil}</div>${notes(id, null, err)}`
}

/** CurrencyList's search: an Input (size brand) with the Search icon at its start and the label as the placeholder. */
export function searchField({ id, label, type, value = '', icon = '' }) {
  return `<div class="cur-search"><span class="cur-search-i" aria-hidden="true">${icon}</span><input class="input ps-10" id="${esc(id)}" type="search" inputmode="search" autocomplete="off" placeholder="${esc(label)}" aria-label="${esc(label)}" value="${esc(value)}"${act(type)}></div>`
}

/** A labelled text area: commits on change, like a field. */
export function area({ id, label, type, params = {}, value = '', dir, lang, placeholder }) {
  return `<div class="fld"><label class="fld-l" for="${esc(id)}">${esc(label)}</label><textarea class="textarea" id="${esc(id)}" rows="6"${placeholder ? ` placeholder="${esc(placeholder)}"` : ''}${dir ? ` dir="${dir}"` : ''}${lang ? ` lang="${esc(lang)}"` : ''}${act(type, params)}>${esc(value)}</textarea></div>`
}

export const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`

/** A row that can be dragged to a new place (the Reorder pattern of SplitSavingsSheet). app.js turns a drop into rankMove. */
export const dragRow = (html, id, index) => `<li class="card rank" draggable="true" data-drag="${esc(id)}" data-index="${index}">${html}</li>`
