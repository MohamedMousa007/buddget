// A question's answer form, drawn from its `fields` alone (PLAN_SHAPE.md): the page needs no knowledge of the
// question family. One labelled control per field; a list field is rows of sub-fields with the engine's suggestions.
import { esc, btn, tap, field } from '../ui.js'
import { ord, t, eng, dayY, engPlain, labelText, MONTHS_LONG } from '../copy.js'
import { pickerRow, tiles, iconFor, icon, segmented } from './kit.js'
import { CATS } from '../engine/catalog.js'

/** Up to this many options a single choice is tap chips; beyond it, the option sheet. */
export const CHIP_MAX = 6
/** A question that is one single choice and nothing else saves on the tap (no "Save my answer"). */
export const savesOnTap = (q) => q?.fields?.length === 1 && q.fields[0].kind === 'choice' && !q.fields[0].multi && q.fields[0].options.length <= CHIP_MAX
/** An option that is a spending category code (a card's costs) is shown by the category's name. */
const optLabel = (o) => (CATS[o] ? labelText(CATS[o].label) : engPlain(o))

/** The currency of one amount: the unit beside the amount, opening the currency sheet (CurrencyField). */
export const curPicker = (s, target, cur) => btn(t('cur.button', { cur }), 'pickOpen', { id: `cur|${target}` }, { cls: 'ghost tiny unit-b', label: t('cur.change_label', { cur }) })

const idOf = (q, key) => `q-${q.id}-${key}`.replace(/[^\w-]/g, '_')
const errOf = (err, id) => (err ? `<small class="err" id="${id}-err">${esc(err)}</small>` : '')

function control(q, f, key, value, errs, s, form, single, single1 = false) {
  const err = errs.filter((e) => e.key === key || e.key === f.key && !String(key).includes('.')).map((e) => engPlain(e.message)).join(' ') || null
  const label = `${eng(f.strings?.label, f.label)}${f.optional ? t('fields.if_you_know_it') : ''}`
  const params = { id: q.id, key }
  const target = `q|${q.id}|${key}`
  if (f.kind === 'amount') {
    const top = String(key).split('.')[0]
    const cur = form?.[`${top}@cur`] ?? f.cur
    // AmountHero for a question whose answer is one amount; AmountField rows everywhere else.
    if (single) return `<div class="amount-hero">${field({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', mode: 'decimal', hint: f.help ? engPlain(f.help) : undefined, err })}${s ? curPicker(s, `q|${q.id}|${f.key}`, cur) : `<span class="unit">${esc(cur)}</span>`}</div>`
    return `<div class="amount-field">${field({ id: idOf(q, key), label: `${label} (${cur})`, type: 'fSet', params, value: value ?? '', mode: 'decimal', hint: f.help ? engPlain(f.help) : undefined, err })}${s && !String(key).includes('.') ? curPicker(s, `q|${q.id}|${f.key}`, cur) : ''}</div>`
  }
  if (f.kind === 'rate') return field({ id: idOf(q, key), label: `${label} (${t('field.rate_unit')})`, type: 'fSet', params, value: value ?? '', mode: 'decimal', hint: f.help ? engPlain(f.help) : undefined, err })
  if (f.kind === 'count' && f.key === 'month') return `${pickerRow(label, value ? MONTHS_LONG[Number(value) - 1] ?? String(value) : t('fields.choose_a_month'), `month|${target}`, { icon: 'calendar', describedby: err && `${idOf(q, key)}-err` })}${errOf(err, idOf(q, key))}`
  if (f.kind === 'count') return `${pickerRow(label, value === undefined || value === '' ? t('fields.choose_a_number') : String(value), `number|${target}`, { describedby: err && `${idOf(q, key)}-err` })}${errOf(err, idOf(q, key))}`
  if (f.kind === 'day') return `${pickerRow(label, value ? t('fields.the_a', { a: ord(Number(value)) }) : t('fields.choose_a_day'), `day|${target}`, { describedby: [f.help && `${idOf(q, key)}-hint`, err && `${idOf(q, key)}-err`].filter(Boolean).join(' ') })}${f.help ? `<small class="fine" id="${idOf(q, key)}-hint">${esc(engPlain(f.help))}</small>` : ''}${errOf(err, idOf(q, key))}`
  if (f.kind === 'date') return `${pickerRow(label, value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? dayY(value) : t('fields.choose_a_date'), `date|${target}`, { icon: 'calendar', describedby: err && `${idOf(q, key)}-err` })}${errOf(err, idOf(q, key))}`
  if (f.kind === 'text') return field({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', mode: 'text', hint: f.help ? engPlain(f.help) : undefined, err })
  if (f.kind === 'choice') {
    const on = (o) => (Array.isArray(value) ? value.includes(o) : value === o)
    const head = `<span id="${idOf(q, key)}-label"${single1 ? ' class="sr-only"' : ''}>${esc(label)}${f.multi ? t('fields.choose_all_that_apply') : ''}</span>`
    // Document 25: answers are tiles (SelectableCard, ticks for several); a short choice inside a row or beside other
    // fields is a SegmentedControl; the OptionSheet only beyond six.
    const short = !f.multi && f.options.length <= 4 && f.options.every((o) => optLabel(o).length <= 14) && (String(key).includes('.') || !single1)
    const ctl = short ? segmented(label, f.options.map((o, n) => [n, optLabel(o)]), f.options.findIndex(on), 'fPick', (n) => ({ ...params, n }))
      : f.multi || f.options.length <= CHIP_MAX ? tiles(f.options.map((o) => ({ label: optLabel(o), raw: o, icon: iconFor(o) })), (o) => on(o.raw), 'fPick', (o, n) => ({ ...params, n }))
      : pickerRow(label, value ? optLabel(value) : t('fields.choose_one'), `opt|${target}`)
    return `<div class="fld" role="group" aria-labelledby="${idOf(q, key)}-label"${[f.help && `${idOf(q, key)}-hint`, err && `${idOf(q, key)}-err`].filter(Boolean).length ? ` aria-describedby="${[f.help && `${idOf(q, key)}-hint`, err && `${idOf(q, key)}-err`].filter(Boolean).join(' ')}"` : ''}>${head}${ctl}${f.help ? `<small id="${idOf(q, key)}-hint">${esc(engPlain(f.help))}</small>` : ''}${errOf(err, idOf(q, key))}</div>`
  }
  return ''
}

/** The whole form for one question, with the person's typed values and the engine's messages kept in place. */
export function questionForm(q, form = {}, errs = [], s = null) {
  const shown = (f, vals) => !f.when || f.when.is.includes(vals?.[f.when.key])
  const single = q.fields.filter((f) => f.kind === 'amount' && !f.optional).length === 1 && !q.fields.some((f) => f.kind === 'list')
  const single1 = savesOnTap(q)
  const parts = q.fields.filter((f) => shown(f, form)).map((f) => {
    if (f.kind !== 'list') return control(q, f, f.key, form[f.key], errs, s, form, single, single1)
    const rows = form[f.key] ?? []
    const nameKey = f.rows.find((r) => r.kind === 'text')?.key
    const taken = new Set(rows.map((r) => r[nameKey]))
    const rowKeys = new Set(rows.flatMap((_, i) => f.rows.map((r) => `${f.key}.${i}.${r.key}`)))
    const err = errs.filter((e) => String(e.key).split('.')[0] === f.key && !rowKeys.has(e.key)).map((e) => engPlain(e.message)).join(' ')
    return `<div class="fld"><span${q.fields.length === 1 ? ' class="sr-only"' : ''}>${esc(eng(f.strings?.label, f.label))}</span>
      ${rows.map((row, i) => `<div class="card rowcard"><div class="row-del">${tap(icon('close', 18), 'fRowDel', { id: q.id, key: f.key, n: i }, { cls: 'icon-tap', label: t('fields.remove_this_one') })}</div>${f.rows.filter((r) => shown(r, row)).map((r) => control(q, r, `${f.key}.${i}.${r.key}`, row[r.key], errs, s, form, false)).join('')}</div>`).join('')}
      ${s && rows.length && f.rows.some((r) => r.kind === 'amount') ? curPicker(s, `q|${q.id}|${f.key}`, form[`${f.key}@cur`] ?? f.rows.find((r) => r.kind === 'amount').cur) : ''}
      ${(f.suggest ?? []).some((x) => !taken.has(x)) || !rows.length ? `<div class="tiles">${(f.suggest ?? []).map((x, n) => (taken.has(x) ? '' : tap(`${icon(iconFor(x), 22)}<span>${esc(engPlain(x))}</span>`, 'fRowAdd', { id: q.id, key: f.key, n }, { cls: 'tile' }))).join('')}${rows.length ? '' : tap(`${icon('plus', 22)}<span>${esc(t('rec.tile.blank'))}</span>`, 'fRowAdd', { id: q.id, key: f.key }, { cls: 'tile' })}</div>` : ''}
      ${rows.length ? btn(t('fields.add_another'), 'fRowAdd', { id: q.id, key: f.key }, { cls: 'quiet' }) : ''}
      ${err ? `<small class="err">${esc(err)}</small>` : ''}</div>`
  })
  const loose = errs.filter((e) => !e.key || !q.fields.some((f) => String(e.key).split('.')[0] === f.key))
  return `${parts.join('')}${loose.length ? `<small class="err">${esc(loose.map((e) => engPlain(e.message)).join(' '))}</small>` : ''}`
}
