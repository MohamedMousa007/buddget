import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceClient } from '@/lib/supabase/service'
import type { SmsRowData } from './createSmsExpense'

const resolved = vi.hoisted(() => ({ account: 'qnb' as string | null }))
vi.mock('./createSmsExpense', () => ({
  providerOf: () => ({}),
  resolveExactPaymentMethod: async () => resolved.account,
}))

import { adoptManualTransfer, pickAdoptable } from './manualTransferMatch'

/**
 * ui-1210 T-2: a credit SMS adopts the one manual Transfer it matches exactly. The fake below evaluates the filters the
 * module sends (eq / is / in / gte / lte), so a dropped filter fails a test here.
 */
type Row = Record<string, unknown>
interface Db { expenses: Row[]; payment_methods: Row[] }

function fakeService(db: Db): ServiceClient {
  const from = (table: keyof Db) => {
    const preds: ((r: Row) => boolean)[] = []
    let patch: Row | null = null
    const q = {
      select: () => q,
      update: (p: Row) => { patch = p; return q },
      eq: (c: string, v: unknown) => { preds.push((r) => r[c] === v); return q },
      is: (c: string, v: unknown) => { preds.push((r) => (r[c] ?? null) === v); return q },
      in: (c: string, vs: unknown[]) => { preds.push((r) => vs.includes(r[c])); return q },
      gte: (c: string, v: string) => { preds.push((r) => String(r[c]) >= v); return q },
      lte: (c: string, v: string) => { preds.push((r) => String(r[c]) <= v); return q },
      limit: () => q,
      rows: () => {
        const hit = db[table].filter((r) => preds.every((p) => p(r)))
        if (patch) for (const r of hit) Object.assign(r, patch)
        return hit
      },
      maybeSingle: async () => ({ data: q.rows()[0] ?? null, error: null }),
      then: (res: (v: unknown) => unknown) => res({ data: q.rows(), error: null }),
    }
    return q
  }
  return { from } as unknown as ServiceClient
}

const transfer = (over: Row = {}): Row => ({
  id: 'manual-1', user_id: 'u1', deleted_at: null, sms_log_id: null, matched_sms_log_id: null, category: 'Transfer',
  payment_method_id: 'cib', to_payment_method_id: 'qnb', amount: 5000, currency: 'EGP', expense_date: '2026-12-08', ...over,
})
const sms = (over: Partial<SmsRowData> = {}): SmsRowData =>
  ({ userId: 'u1', logId: 'log-1', kind: 'instant_transfer_in', amount: 5000, currency: 'EGP', day: '2026-12-09', last4: '5124', ...over }) as SmsRowData

let db: Db
beforeEach(() => {
  resolved.account = 'qnb'
  db = { expenses: [transfer()], payment_methods: [{ id: 'qnb', user_id: 'u1', parent_id: null }, { id: 'qnb-debit', user_id: 'u1', parent_id: 'qnb' }] }
})

describe('pickAdoptable', () => {
  it('takes the row this message already claimed, else only a single open one', () => {
    expect(pickAdoptable([{ id: 'a', matched_sms_log_id: null }], 'l')).toEqual({ id: 'a', claimed: false })
    expect(pickAdoptable([{ id: 'a', matched_sms_log_id: null }, { id: 'b', matched_sms_log_id: 'l' }], 'l')).toEqual({ id: 'b', claimed: true })
    expect(pickAdoptable([{ id: 'a', matched_sms_log_id: null }, { id: 'b', matched_sms_log_id: null }], 'l')).toBeNull()
    expect(pickAdoptable([], 'l')).toBeNull()
  })
})

describe('adoptManualTransfer', () => {
  it('a credit into the destination adopts the open manual Transfer and links it without stamping sms_log_id', async () => {
    expect(await adoptManualTransfer(fakeService(db), sms())).toBe('manual-1')
    expect(db.expenses[0]).toMatchObject({ matched_sms_log_id: 'log-1', sms_log_id: null, deleted_at: null })
  })

  it('a retried message finds its own row; a second message cannot take it', async () => {
    const svc = fakeService(db)
    expect(await adoptManualTransfer(svc, sms())).toBe('manual-1')
    expect(await adoptManualTransfer(fakeService(db), sms())).toBe('manual-1')
    expect(await adoptManualTransfer(fakeService(db), sms({ logId: 'log-2' }))).toBeNull()
    expect(db.expenses[0].matched_sms_log_id).toBe('log-1')
  })

  it('two open candidates are ambiguous: nothing is adopted or claimed', async () => {
    db.expenses.push(transfer({ id: 'manual-2', expense_date: '2026-12-07' }))
    expect(await adoptManualTransfer(fakeService(db), sms())).toBeNull()
    expect(db.expenses.every((e) => e.matched_sms_log_id === null)).toBe(true)
  })

  it('a credit to an account resolved through its debit card matches a Transfer into the parent account', async () => {
    resolved.account = 'qnb-debit'
    expect(await adoptManualTransfer(fakeService(db), sms())).toBe('manual-1')
  })

  it.each([
    ['another amount', sms({ amount: 4999 })],
    ['another currency', sms({ currency: 'USD' })],
    ['a guessed currency', sms({ currencyProvisional: true })],
    ['a message 4 days after the transfer', sms({ day: '2026-12-12' })],
    ['a message 2 days before the transfer', sms({ day: '2026-12-06' })],
    ['no log id', sms({ logId: undefined })],
  ])('books as before for %s', async (_label, row) => {
    expect(await adoptManualTransfer(fakeService(db), row)).toBeNull()
    expect(db.expenses[0].matched_sms_log_id).toBeNull()
  })

  it.each([
    ['a row booked from an SMS', { sms_log_id: 'other-log' }],
    ['a deleted row', { deleted_at: '2026-12-09T00:00:00Z' }],
    ['a row that is not a Transfer', { category: 'Food' }],
    ['a Transfer into another account', { to_payment_method_id: 'cib' }],
  ])('never adopts %s', async (_label, over) => {
    db.expenses = [transfer(over)]
    expect(await adoptManualTransfer(fakeService(db), sms())).toBeNull()
  })

  it('a message whose account does not resolve to exactly one registered account books as before', async () => {
    resolved.account = null
    expect(await adoptManualTransfer(fakeService(db), sms())).toBeNull()
  })
})
