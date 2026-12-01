// A question's answer form, drawn from its `fields` alone (PLAN_SHAPE.md): the page needs no knowledge of the
// question family. One labelled control per field; a list field is rows of sub-fields with the engine's suggestions.
import { esc, btn, choice, field, select } from '../ui.js'
import { ord, t, eng } from '../copy.js'
import { PLAN_CURRENCIES, OTHER_CURRENCIES, curName } from '../places.js'

const CUR_OPTIONS = [...PLAN_CURRENCIES.map((k) => [k, curName(k)]), ...OTHER_CURRENCIES.map((k) => [k, t('cur.no_rate', { name: curName(k) })])]
/** The currency of one amount, shown as a small button that opens the list of every currency. */
export function curPicker(s, target, cur) {
  const key = `cur:${target}`
  const open = s.open === key
  return `${btn(t('cur.button', { cur }), 'open', { id: key }, { cls: 'ghost tiny', controls: open ? 'open' : 'shut' })}${open ? select({ id: `f-${key}`.replace(/[^\w-]/g, '_'), label: t('cur.pick'), type: 'curPick', params: { id: target }, value: cur, options: CUR_OPTIONS }) : ''}`
}

const idOf = (q, key) => `q-${q.id}-${key}`.replace(/[^\w-]/g, '_')

function control(q, f, key, value, errs, s, form) {
  const err = errs.filter((e) => e.key === key || e.key === f.key && !String(key).includes('.')).map((e) => e.message).join(' ') || null
  const label = `${eng(f.strings?.label, f.label)}${f.optional ? t('fields.if_you_know_it') : ''}`
  const params = { id: q.id, key }
  if (f.kind === 'amount' || f.kind === 'count' || f.kind === 'rate') {
    const top = String(key).split('.')[0]
    const cur = form?.[`${top}@cur`] ?? f.cur
    const unit = f.kind === 'amount' ? ` (${cur})` : f.kind === 'rate' ? ` (${t('field.rate_unit')})` : ''
    return `${field({ id: idOf(q, key), label: `${label}${unit}`, type: 'fSet', params, value: value ?? '', mode: f.kind === 'count' ? 'numeric' : 'decimal', hint: f.help, err })}${f.kind === 'amount' && !String(key).includes('.') && s ? curPicker(s, `q|${q.id}|${f.key}`, cur) : ''}`
  }
  if (f.kind === 'day') return `${select({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', options: [['', t('fields.choose_a_day')], ...Array.from({ length: 31 }, (_, d) => [d + 1, `${t('fields.the_a', { a: ord(d + 1) })}`])] })}${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}`
  if (f.kind === 'date') return field({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', inputType: 'date', mode: 'numeric', hint: f.help, err })
  if (f.kind === 'text') return field({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', mode: 'text', hint: f.help, err })
  if (f.kind === 'choice') {
    const on = (o) => (Array.isArray(value) ? value.includes(o) : value === o)
    return `<div class="fld"><span>${esc(label)}${f.multi ? t('fields.choose_all_that_apply') : ''}</span><div class="pick">${f.options.map((o, n) => choice(o, 'fPick', { ...params, n }, on(o))).join('')}</div>${f.help ? `<small>${esc(f.help)}</small>` : ''}${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}</div>`
  }
  return ''
}

/** The whole form for one question, with the person's typed values and the engine's messages kept in place. */
export function questionForm(q, form = {}, errs = [], s = null) {
  const shown = (f, vals) => !f.when || f.when.is.includes(vals?.[f.when.key])
  const parts = q.fields.filter((f) => shown(f, form)).map((f) => {
    if (f.kind !== 'list') return control(q, f, f.key, form[f.key], errs, s, form)
    const rows = form[f.key] ?? []
    const nameKey = f.rows.find((r) => r.kind === 'text')?.key
    const taken = new Set(rows.map((r) => r[nameKey]))
    const rowKeys = new Set(rows.flatMap((_, i) => f.rows.map((r) => `${f.key}.${i}.${r.key}`)))
    const err = errs.filter((e) => String(e.key).split('.')[0] === f.key && !rowKeys.has(e.key)).map((e) => e.message).join(' ')
    return `<div class="fld"><span>${esc(f.label)}</span>
      ${rows.map((row, i) => `<div class="card rowcard">${f.rows.filter((r) => shown(r, row)).map((r) => control(q, r, `${f.key}.${i}.${r.key}`, row[r.key], errs)).join('')}${btn(t('fields.remove_this_one'), 'fRowDel', { id: q.id, key: f.key, n: i }, { cls: 'ghost tiny' })}</div>`).join('')}
      ${(f.suggest ?? []).some((x) => !taken.has(x)) ? `<div class="pick">${(f.suggest ?? []).map((x, n) => (taken.has(x) ? '' : btn(`+ ${x}`, 'fRowAdd', { id: q.id, key: f.key, n }, { cls: 'pill' }))).join('')}</div>` : ''}
      ${s && f.rows.some((r) => r.kind === 'amount') ? curPicker(s, `q|${q.id}|${f.key}`, form[`${f.key}@cur`] ?? f.rows.find((r) => r.kind === 'amount').cur) : ''}
      ${btn(rows.length ? t('fields.add_another') : t('fields.add_one'), 'fRowAdd', { id: q.id, key: f.key }, { cls: 'ghost tiny' })}
      ${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}</div>`
  })
  const loose = errs.filter((e) => !e.key || !q.fields.some((f) => String(e.key).split('.')[0] === f.key))
  return `${parts.join('')}${loose.length ? `<small class="err" role="alert">${esc(loose.map((e) => e.message).join(' '))}</small>` : ''}`
}
