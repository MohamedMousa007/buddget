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

const aria = ({ pressed, current, label, controls } = {}) =>
  `${pressed !== undefined ? ` aria-pressed="${pressed ? 'true' : 'false'}"` : ''}${current ? ' aria-current="step"' : ''}${label ? ` aria-label="${esc(label)}"` : ''}${controls ? ` aria-expanded="${controls === 'open' ? 'true' : 'false'}"` : ''}`

/** A button whose label is plain text. `cls`: primary, ghost, tiny, chip-btn. */
export const btn = (label, type, params = {}, o = {}) => `<button type="button" class="btn ${o.cls ?? ''}"${act(type, params)}${aria(o)}>${esc(label)}</button>`

/** A button holding richer content (a row, a selectable card). The inner HTML is the caller's, already escaped. */
export const tap = (html, type, params = {}, o = {}) => `<button type="button" class="${o.cls ?? 'tap'}"${act(type, params)}${aria(o)}>${html}</button>`

/** A choice chip: pressed when selected. Re-pressing a pressed chip may change nothing; that is allowed. */
export const choice = (label, type, params, on, o = {}) => btn(label, type, params, { ...o, cls: `pill ${on ? 'on' : ''} ${o.cls ?? ''}`, pressed: Boolean(on) })

/** A switch row: role=switch carries the state for screen readers, and the words say it too. */
export const toggle = (label, on, type, params) => `<button type="button" class="switch" role="switch" aria-checked="${on ? 'true' : 'false'}"${act(type, params)}><span>${esc(label)}</span><span class="knob">${on ? t('ui.on') : t('ui.off')}</span></button>`

/** A labelled text or number field. The action fires on change (not per keystroke), with the typed value. */
export function field({ id, label, type, params = {}, value = '', mode = 'decimal', dir, hint, err, inputType = 'text' }) {
  return `<label class="fld" for="${esc(id)}"><span>${esc(label)}</span><input id="${esc(id)}" type="${inputType}" inputmode="${mode}" autocomplete="off" value="${esc(value)}"${dir ? ` dir="${dir}"` : ''}${err ? ' aria-invalid="true"' : ''}${act(type, params)}>${hint ? `<small>${esc(hint)}</small>` : ''}${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}</label>`
}

/** A labelled text area: commits on change, like a field. */
export function area({ id, label, type, params = {}, value = '', dir, lang }) {
  return `<label class="fld" for="${esc(id)}"><span>${esc(label)}</span><textarea id="${esc(id)}" rows="6"${dir ? ` dir="${dir}"` : ''}${lang ? ` lang="${esc(lang)}"` : ''}${act(type, params)}>${esc(value)}</textarea></label>`
}

/** A labelled select. `options` are [value, label] pairs. */
export function select({ id, label, type, params = {}, options, value }) {
  return `<label class="fld" for="${esc(id)}"><span>${esc(label)}</span><select id="${esc(id)}"${act(type, params)}>${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`
}


export const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`

/** A row that can be dragged to a new place (the Reorder pattern of SplitSavingsSheet). app.js turns a drop into rankMove. */
export const dragRow = (html, id, index) => `<div class="card rank" draggable="true" data-drag="${esc(id)}" data-index="${index}">${html}</div>`
