// A question's answer form, drawn from its `fields` alone (PLAN_SHAPE.md): the page needs no knowledge of the
// question family. One labelled control per field; a list field is rows of sub-fields with the engine's suggestions.
import { esc, btn, choice, field, select } from '../ui.js'
import { ord } from '../copy.js'

const idOf = (q, key) => `q-${q.id}-${key}`.replace(/[^\w-]/g, '_')

function control(q, f, key, value, errs) {
  const err = errs.filter((e) => e.key === key || e.key === f.key && !String(key).includes('.')).map((e) => e.message).join(' ') || null
  const label = `${f.label}${f.optional ? ' (if you know it)' : ''}`
  const params = { id: q.id, key }
  if (f.kind === 'amount' || f.kind === 'count' || f.kind === 'rate') {
    const unit = f.kind === 'amount' ? ` (${f.cur ?? 'EGP'})` : f.kind === 'rate' ? ' (% a year)' : ''
    return field({ id: idOf(q, key), label: `${label}${unit}`, type: 'fSet', params, value: value ?? '', mode: f.kind === 'count' ? 'numeric' : 'decimal', hint: f.help, err })
  }
  if (f.kind === 'day') return `${select({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', options: [['', 'Choose a day'], ...Array.from({ length: 31 }, (_, d) => [d + 1, `The ${ord(d + 1)}`])] })}${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}`
  if (f.kind === 'date') return field({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', inputType: 'date', mode: 'numeric', hint: f.help, err })
  if (f.kind === 'text') return field({ id: idOf(q, key), label, type: 'fSet', params, value: value ?? '', mode: 'text', hint: f.help, err })
  if (f.kind === 'choice') {
    const on = (o) => (Array.isArray(value) ? value.includes(o) : value === o)
    return `<div class="fld"><span>${esc(label)}${f.multi ? ' (choose all that apply)' : ''}</span><div class="pick">${f.options.map((o, n) => choice(o, 'fPick', { ...params, n }, on(o))).join('')}</div>${f.help ? `<small>${esc(f.help)}</small>` : ''}${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}</div>`
  }
  return ''
}

/** The whole form for one question, with the person's typed values and the engine's messages kept in place. */
export function questionForm(q, form = {}, errs = []) {
  const shown = (f, vals) => !f.when || f.when.is.includes(vals?.[f.when.key])
  const parts = q.fields.filter((f) => shown(f, form)).map((f) => {
    if (f.kind !== 'list') return control(q, f, f.key, form[f.key], errs)
    const rows = form[f.key] ?? []
    const nameKey = f.rows.find((r) => r.kind === 'text')?.key
    const taken = new Set(rows.map((r) => r[nameKey]))
    const rowKeys = new Set(rows.flatMap((_, i) => f.rows.map((r) => `${f.key}.${i}.${r.key}`)))
    const err = errs.filter((e) => String(e.key).split('.')[0] === f.key && !rowKeys.has(e.key)).map((e) => e.message).join(' ')
    return `<div class="fld"><span>${esc(f.label)}</span>
      ${rows.map((row, i) => `<div class="card rowcard">${f.rows.filter((r) => shown(r, row)).map((r) => control(q, r, `${f.key}.${i}.${r.key}`, row[r.key], errs)).join('')}${btn('Remove this one', 'fRowDel', { id: q.id, key: f.key, n: i }, { cls: 'ghost tiny' })}</div>`).join('')}
      ${(f.suggest ?? []).some((x) => !taken.has(x)) ? `<div class="pick">${(f.suggest ?? []).map((x, n) => (taken.has(x) ? '' : btn(`+ ${x}`, 'fRowAdd', { id: q.id, key: f.key, n }, { cls: 'pill' }))).join('')}</div>` : ''}
      ${btn(rows.length ? 'Add another' : 'Add one', 'fRowAdd', { id: q.id, key: f.key }, { cls: 'ghost tiny' })}
      ${err ? `<small class="err" role="alert">${esc(err)}</small>` : ''}</div>`
  })
  const loose = errs.filter((e) => !e.key || !q.fields.some((f) => String(e.key).split('.')[0] === f.key))
  return `${parts.join('')}${loose.length ? `<small class="err" role="alert">${esc(loose.map((e) => e.message).join(' '))}</small>` : ''}`
}
