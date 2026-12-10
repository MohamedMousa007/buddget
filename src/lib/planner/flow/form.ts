// A question's typed form (document 25, "per question type"): values held as strings, the way the controls hold them,
// and read into the values the engine checks (planner/engine/fields.ts). Ported from simulation/state.js.
import type { Loose } from '../types'

/** One question's form: a field's value, or for a list field its rows (each a map of sub-field values). */
export type FormValues = Record<string, string | string[] | Record<string, string | string[]>[]>

/** A field by key; a field inside a list row is "list.row.sub". */
export function fieldAt(q: Loose | null | undefined, key: string): Loose | undefined {
  const [k, , sub] = String(key).split('.')
  const f = q?.fields?.find((x: Loose) => x.key === k)
  return sub === undefined ? f : f?.rows?.find((r: Loose) => r.key === sub)
}

type Cell = string | string[] | undefined
/** Reads one value of a form; a row value lives in the list's array of row objects ("list.2.sub"). */
export function getVal(form: FormValues, key: string): Cell {
  const [k, i, sub] = String(key).split('.')
  if (sub === undefined) return form[k] as Cell
  return (form[k] as Record<string, Cell>[] | undefined)?.[Number(i)]?.[sub]
}

/** Writes one value; a row value lays down the row it belongs to. */
export function setVal(form: FormValues, key: string, v: string | string[]): FormValues {
  const [k, i, sub] = String(key).split('.')
  if (sub === undefined) return { ...form, [k]: v }
  const rows = [...((form[k] as Record<string, string | string[]>[] | undefined) ?? [])]
  while (rows.length < Number(i)) rows.push({})
  rows[Number(i)] = { ...(rows[Number(i)] ?? {}), [sub]: v }
  return { ...form, [k]: rows }
}

/** A "none" option of a multiple choice excludes the others. */
export const isNoneOption = (label: string) => /^none/i.test(String(label))

/** Picks one option of a choice field: the option itself, or toggled in a multiple choice. */
export function pickOption(f: Loose, current: Cell, label: string): string | string[] {
  if (!f.multi) return label
  const list = Array.isArray(current) ? current : []
  if (list.includes(label)) return list.filter((x) => x !== label)
  return isNoneOption(label) ? [label] : [...list.filter((x) => !isNoneOption(x)), label]
}

/** The typed values as the engine reads them: days and counts as numbers when they are whole digits. */
export function valuesFor(q: Loose, form: FormValues): Record<string, unknown> {
  const num = (f: Loose, v: unknown) => (['day', 'count'].includes(f.kind) && /^\d+$/.test(String(v ?? '').trim()) ? Number(v) : v)
  const out: Record<string, unknown> = {}
  for (const f of q.fields ?? []) {
    const v = form[f.key]
    if (v === undefined || v === '') continue
    out[f.key] = f.kind === 'list'
      ? (v as Record<string, unknown>[]).map((row) => Object.fromEntries(Object.entries(row).filter(([, x]) => x !== '' && x !== undefined).map(([rk, x]) => [rk, num(f.rows.find((r: Loose) => r.key === rk) ?? {}, x)])))
      : num(f, v)
  }
  return out
}

/** The typed form of an answer already given, so Change opens on it (strings, as a form holds them). */
export function formOf(values: Record<string, unknown> | undefined): FormValues | null {
  if (!values) return null
  const str = (v: unknown): string | string[] | Record<string, string | string[]>[] =>
    Array.isArray(v) ? v.map((r) => (r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).map(([k, x]) => [k, String(x)])) : String(r))) as never : String(v)
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, str(v)]))
}

/** Rows of a list field, with a suggested name filled in. */
export function addRow(form: FormValues, q: Loose, key: string, suggestion?: string): FormValues {
  const f = q?.fields?.find((x: Loose) => x.key === key)
  if (f?.kind !== 'list') return form
  const nameKey = f.rows.find((r: Loose) => r.kind === 'text')?.key
  return { ...form, [key]: [...((form[key] as Record<string, string>[] | undefined) ?? []), suggestion && nameKey ? { [nameKey]: suggestion } : {}] }
}

export function removeRow(form: FormValues, key: string, n: number): FormValues {
  const rows = (form[key] as Record<string, string | string[]>[] | undefined) ?? []
  return n >= 0 && n < rows.length ? { ...form, [key]: rows.filter((_, i) => i !== n) } : form
}
