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
const POPUP = new Set(['pickOpen', 'sheet', 'askOpen', 'close'])
const pop = (type) => (POPUP.has(type) ? ' aria-haspopup="dialog"' : '')

/** A button whose label is plain text. `cls`: primary, ghost, tiny, chip-btn. */
export const btn = (label, type, params = {}, o = {}) => `<button type="button" class="btn ${o.cls ?? ''}"${act(type, params)}${aria(o)}${pop(type)}>${esc(label)}</button>`

/** A button holding richer content (a row, a selectable card). The inner HTML is the caller's, already escaped. */
export const tap = (html, type, params = {}, o = {}) => `<button type="button" class="${o.cls ?? 'tap'}"${act(type, params)}${aria(o)}${pop(type)}>${html}</button>`

/** A choice chip: pressed when selected. Re-pressing a pressed chip may change nothing; that is allowed. */
export const choice = (label, type, params, on, o = {}) => btn(label, type, params, { ...o, cls: `pill ${on ? 'on' : ''} ${o.cls ?? ''}`, pressed: Boolean(on) })

/** A switch row: role=switch carries the state for screen readers, and the words say it too. */
export const toggle = (label, on, type, params) => `<button type="button" class="switch" role="switch" aria-checked="${on ? 'true' : 'false'}"${act(type, params)}><span>${esc(label)}</span><span class="knob">${on ? t('ui.on') : t('ui.off')}</span></button>`

/** A labelled text or number field. The action fires on change (not per keystroke), with the typed value. The hint and
 * the error sit outside the label, tied to the input by aria-describedby; the live region in app.js announces errors. */
export function field({ id, label, type, params = {}, value = '', mode = 'decimal', dir, hint, err, inputType = 'text', autocomplete = 'off', name }) {
  const hid = hint ? `${id}-hint` : '', eid = err ? `${id}-err` : ''
  const by = [hid, eid].filter(Boolean).join(' ')
  return `<div class="fld"><label for="${esc(id)}">${esc(label)}</label><input id="${esc(id)}" type="${inputType}" inputmode="${mode}" autocomplete="${autocomplete}" value="${esc(value)}"${dir ? ` dir="${dir}"` : ''}${name ? ` aria-label="${esc(name)}"` : ''}${by ? ` aria-describedby="${esc(by)}"` : ''}${err ? ' aria-invalid="true"' : ''}${act(type, params)}>${hint ? `<small id="${esc(hid)}">${esc(hint)}</small>` : ''}${err ? `<small class="err" id="${esc(eid)}">${esc(err)}</small>` : ''}</div>`
}

/** A labelled text area: commits on change, like a field. */
export function area({ id, label, type, params = {}, value = '', dir, lang }) {
  return `<div class="fld"><label for="${esc(id)}">${esc(label)}</label><textarea id="${esc(id)}" rows="6"${dir ? ` dir="${dir}"` : ''}${lang ? ` lang="${esc(lang)}"` : ''}${act(type, params)}>${esc(value)}</textarea></div>`
}

/** A labelled select. `options` are [value, label] pairs. */
export function select({ id, label, type, params = {}, options, value }) {
  return `<div class="fld"><label for="${esc(id)}">${esc(label)}</label><select id="${esc(id)}"${act(type, params)}>${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`
}


export const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`

/** A row that can be dragged to a new place (the Reorder pattern of SplitSavingsSheet). app.js turns a drop into rankMove. */
export const dragRow = (html, id, index) => `<li class="card rank" draggable="true" data-drag="${esc(id)}" data-index="${index}">${html}</li>`
