import { beforeEach, describe, expect, it } from 'vitest'
import type { ServiceClient } from '@/lib/supabase/service'
import type { Expense, PaymentMethod } from '@/lib/store/types'
import { computeBalances } from '@/lib/accounts/balance'
import { DEFAULT_CASH_ID } from '@/lib/store/migrations/v17_uuid_remap'
import { bookHeldTopUp } from './heldTopUp'
import { createSmsTransaction } from './dispatch'
import type { SmsRowData } from './createSmsExpense'
import { topUpFrom } from './smsFlags'
import { systemCashId } from '@/lib/accounts/systemCash'

/**
 * Owner round 3e: a held "money loaded" message answered "Where did the money come from?". Each answer is checked by
 * its ledger effect through computeBalances, the walk every balance and net worth reads, on the rows the server wrote.
 */

type Row = Record<string, unknown>

/** In-memory PostgREST stand-in: filters really filter, updates really update, so a wrong query shape fails here. */
function fakeDb(tables: Record<string, Row[]>) {
  let seq = 0
  const from = (table: string) => {
    const rows = (tables[table] ??= [])
    const filters: ((r: Row) => boolean)[] = []
    let op: { kind: 'select' } | { kind: 'update'; patch: Row } | { kind: 'insert'; values: Row | Row[] } = { kind: 'select' }
    let limit: number | undefined
    const run = (): Row[] => {
      if (op.kind === 'insert') {
        const out = (Array.isArray(op.values) ? op.values : [op.values]).map((v) => ({ id: `${table}-${++seq}`, ...v }))
        rows.push(...out)
        return out
      }
      const hit = rows.filter((r) => filters.every((f) => f(r)))
      if (op.kind === 'update') for (const r of hit) Object.assign(r, op.patch)
      return limit ? hit.slice(0, limit) : hit
    }
    const val = (r: Row, c: string) => r[c] ?? null
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: (c: string, v: unknown) => { filters.push((r) => val(r, c) === v); return chain },
      neq: (c: string, v: unknown) => { filters.push((r) => val(r, c) !== v); return chain },
      is: (c: string, v: unknown) => { filters.push((r) => val(r, c) === v); return chain },
      in: (c: string, vs: unknown[]) => { filters.push((r) => vs.includes(val(r, c))); return chain },
      gte: (c: string, v: number | string) => { filters.push((r) => (val(r, c) as number | string) >= v); return chain },
      lte: (c: string, v: number | string) => { filters.push((r) => (val(r, c) as number | string) <= v); return chain },
      not: () => chain, or: () => chain, ilike: () => chain, order: () => chain,
      limit: (n: number) => { limit = n; return chain },
      update: (patch: Row) => { op = { kind: 'update', patch }; return chain },
      insert: (values: Row | Row[]) => { op = { kind: 'insert', values }; return chain },
      upsert: () => chain,
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      single: async () => { const d = run()[0]; return { data: d ?? null, error: d ? null : { message: 'no row' } } },
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(res, rej),
    }
    return chain
  }
  // sms_try_pair: the nearest unpaired leg of a matching kind and amount, held top-ups included (migration 0370).
  const rpc = async (name: string, p: Row) => {
    if (name !== 'sms_try_pair') return { data: null, error: null }
    const logs = tables.sms_parse_log ?? []
    const self = logs.find((l) => l.id === p.p_log_id)
    const hit = logs.find((l) => l.id !== p.p_log_id && !l.paired_log_id && (p.p_match_kinds as string[]).includes(l.kind as string)
      && l.amount === p.p_amount && (!l.awaiting_confirmation || l.failure_code === 'top_up_source'))
    if (!hit) return { data: [], error: null }
    hit.paired_log_id = p.p_log_id
    if (self) self.paired_log_id = hit.id
    return { data: [{ sibling_id: hit.id, sibling_kind: hit.kind, sibling_expense_id: hit.expense_id ?? null, sibling_income_id: hit.income_id ?? null, sibling_status: hit.status ?? 'logged' }], error: null }
  }
  return { from, rpc } as unknown as ServiceClient
}

const OPEN = '2026-11-01T00:00:00.000Z'
const AT = '2026-11-20T10:00:00.000Z'
const method = (over: Partial<PaymentMethod> & { id: string }): PaymentMethod =>
  ({ name: over.id, type: 'bank_account', currency: 'EGP', isDefault: false, openingBalance: 10_000, openingAt: OPEN, ...over }) as PaymentMethod
const methods: PaymentMethod[] = [
  method({ id: 'cib', name: 'CIB Current', last4: '5521' }),
  method({ id: 'usd', name: 'CIB Dollar', currency: 'USD', openingBalance: 1_000 }),
  method({ id: 'card', name: 'Banque Misr Prepaid ••1234', type: 'prepaid_card', last4: '1234', openingBalance: 0 }),
  method({ id: 'cash', name: 'Cash', type: 'cash', openingBalance: 2_000 }),
  method({ id: 'shut', name: 'Old', closedAt: '2026-11-02T00:00:00.000Z' }),
]
const dbMethods = (): Row[] => methods.map((m) => ({ id: m.id, user_id: 'u1', name: m.name, type: m.type, last4: m.last4 ?? null, closed_at: m.closedAt ?? null, created_at: m.id === 'cash' ? '2026-01-01' : '2026-02-01' }))

let tables: Record<string, Row[]>
let db: ServiceClient
beforeEach(() => {
  tables = {
    payment_methods: dbMethods(),
    expenses: [],
    income_events: [],
    sms_parse_log: [{ id: 'held', kind: 'instant_transfer_in', amount: 1_500, currency: 'EGP', awaiting_confirmation: false, failure_code: null, paired_log_id: null, received_at: AT, status: 'logged' }],
  }
  db = fakeDb(tables)
})

const held: SmsRowData & { logId: string } = {
  userId: 'u1', amount: 1_500, currency: 'EGP', day: '2026-11-20', kind: 'instant_transfer_in', cleanTitle: 'Card load', merchantNormalized: null,
  merchant: null, bankName: 'Banque Misr', categoryHint: null, source: 'sms', rawBody: 'EGP 1,500 loaded on your prepaid card **1234',
  last4: '1234', receivedAtIso: AT, logId: 'held',
}

const toExpense = (r: Row): Expense => ({
  id: r.id, amount: r.amount, currency: r.currency, category: r.category, date: r.expense_date, occurredAt: r.occurred_at,
  paymentMethodId: r.payment_method_id ?? undefined, toPaymentMethodId: r.to_payment_method_id ?? undefined,
  accountAmount: r.account_amount ?? undefined, smsLogId: r.sms_log_id ?? undefined, smsFlags: r.sms_flags ?? undefined,
  description: r.description,
}) as Expense
const live = () => tables.expenses.filter((e) => !e.deleted_at)
const balances = (pms = methods) => {
  const b = computeBalances({
    paymentMethods: pms, expenses: live().map(toExpense), incomeEvents: [], debtPayments: [], debts: [], savingsTransactions: [], savingsAccounts: [], adjustments: [],
    convert: (a, from, to) => (from === to ? a : from === 'EGP' && to === 'USD' ? a / 50 : a * 50),
  }, Math.max(Date.parse('2026-11-28T00:00:00.000Z'), Date.now() + 3_600_000))
  return (id: string) => b.get(id)?.balance
}
const netWorthEgp = (bal: (id: string) => number | undefined) => ['cib', 'card', 'cash'].reduce((s, id) => s + (bal(id) ?? 0), 0) + (bal('usd') ?? 0) * 50

describe('held top-up answers: ledger effect', () => {
  it('My account: one non-spend Top up, account down, card up, net worth unchanged', async () => {
    const before = netWorthEgp(balances())
    const res = await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: 'cib' })
    expect(res).toMatchObject({ linked: false, error: null })
    expect(live()).toHaveLength(1)
    expect(live()[0]).toMatchObject({ category: 'Top up', payment_method_id: 'cib', to_payment_method_id: 'card', sms_log_id: 'held' })
    const bal = balances()
    expect(bal('cib')).toBe(8_500)
    expect(bal('card')).toBe(1_500)
    expect(netWorthEgp(bal)).toBe(before)
    expect(tables.income_events).toHaveLength(0)
  })

  it('My account in another currency: the source leg is the booked converted amount', async () => {
    await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: 'usd', accountAmount: 30 })
    const bal = balances()
    expect(live()[0].account_amount).toBe(30)
    expect(bal('usd')).toBe(970)
    expect(bal('card')).toBe(1_500)
  })

  it('My account whose own debit already posted as a Transfer: that row is completed, the money leaves once', async () => {
    tables.expenses.push({ id: 'debit', user_id: 'u1', category: 'Transfer', amount: 1_500, currency: 'EGP', expense_date: '2026-11-20', occurred_at: '2026-11-20T09:58:00.000Z', payment_method_id: 'cib', to_payment_method_id: null, sms_log_id: 'debit-log', deleted_at: null })
    tables.sms_parse_log.push({ id: 'debit-log', kind: 'own_transfer', amount: 1_500, paired_log_id: null })
    const res = await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: 'cib', fundingExpenseId: 'debit' })
    expect(res).toMatchObject({ linked: true, expenseId: null })
    expect(live()).toHaveLength(1)
    expect(live()[0]).toMatchObject({ id: 'debit', category: 'Top up', to_payment_method_id: 'card' })
    expect(tables.sms_parse_log.find((l) => l.id === 'held')?.paired_log_id).toBe('debit-log')
    expect(tables.sms_parse_log.find((l) => l.id === 'debit-log')?.paired_log_id).toBe('held')
    const bal = balances()
    expect(bal('cib')).toBe(8_500)
    expect(bal('card')).toBe(1_500)
  })

  it('a funding row from another account is not taken: a new transfer is posted instead', async () => {
    tables.expenses.push({ id: 'debit', user_id: 'u1', category: 'Transfer', amount: 1_500, currency: 'EGP', payment_method_id: 'usd', to_payment_method_id: null, deleted_at: null })
    const res = await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: 'cib', fundingExpenseId: 'debit' })
    expect(res.linked).toBe(false)
    expect(tables.expenses.find((e) => e.id === 'debit')?.to_payment_method_id).toBeNull()
  })

  it.each([['the card itself', 'card'], ['a closed account', 'shut'], ['an unknown account', 'nope']])('refuses %s as the source and writes nothing', async (_l, id) => {
    const res = await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: id })
    expect(res.error).toBe('bad_source')
    expect(tables.expenses).toHaveLength(0)
  })

  it("refuses another user's account", async () => {
    tables.payment_methods.push({ id: 'theirs', user_id: 'u2', name: 'X', type: 'bank_account' })
    expect((await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: 'theirs' })).error).toBe('bad_source')
  })

  it('Cash: cash down, card up, net worth unchanged', async () => {
    const before = netWorthEgp(balances())
    await bookHeldTopUp(db, held, { source: 'cash' })
    expect(live()[0]).toMatchObject({ payment_method_id: 'cash', to_payment_method_id: 'card', sms_flags: [topUpFrom('cash')] })
    const bal = balances()
    expect(bal('cash')).toBe(500)
    expect(bal('card')).toBe(1_500)
    expect(netWorthEgp(bal)).toBe(before)
  })

  it('Cash not tracked and not synced yet: the server creates the system Cash with what is on hand, and the load is not taken again', async () => {
    tables.payment_methods = tables.payment_methods.filter((m) => m.id !== 'cash')
    db = fakeDb(tables)
    const res = await bookHeldTopUp(db, held, { source: 'cash', cashOnHand: 700, cashCurrency: 'EGP' })
    expect(res.error).toBeNull()
    const cash = tables.payment_methods.find((m) => m.type === 'cash')!
    expect(cash).toMatchObject({ id: systemCashId('u1'), user_id: 'u1', opening_balance: 700 })
    expect(live()[0]).toMatchObject({ payment_method_id: cash.id, to_payment_method_id: 'card' })
    // The opening instant is after the load, so the walk does not take the 1,500 out of the 700 a second time.
    const withCash = [...methods.filter((m) => m.id !== 'cash'), method({ id: cash.id as string, type: 'cash', openingBalance: 700, openingAt: cash.opening_at as string })]
    const bal = balances(withCash)
    expect(bal(cash.id as string)).toBe(700)
    expect(bal('card')).toBe(1_500)
  })

  it('Cash row synced but untracked: it takes the opening balance; a tracked Cash keeps its own', async () => {
    tables.payment_methods.find((m) => m.id === 'cash')!.opening_balance = null
    await bookHeldTopUp(db, held, { source: 'cash', cashOnHand: 700 })
    expect(tables.payment_methods.find((m) => m.id === 'cash')?.opening_balance).toBe(700)
    tables.payment_methods.find((m) => m.id === 'cash')!.opening_balance = 2_000
    tables.sms_parse_log[0].id = 'held-2'
    await bookHeldTopUp(db, { ...held, logId: 'held-2' }, { source: 'cash', cashOnHand: 5 })
    expect(tables.payment_methods.find((m) => m.id === 'cash')?.opening_balance).toBe(2_000)
  })

  it('Cash with no Cash at all and no amount on hand: refused, nothing written', async () => {
    tables.payment_methods = tables.payment_methods.filter((m) => m.id !== 'cash')
    db = fakeDb(tables)
    expect((await bookHeldTopUp(db, held, { source: 'cash' })).error).toBe('no_cash')
    expect(tables.expenses).toHaveLength(0)
  })

  it('Cash on the legacy Cash id still moves Cash: the answer outranks "an unplaced SMS never drains Cash"', () => {
    const legacy = [...methods.filter((m) => m.id !== 'cash'), method({ id: DEFAULT_CASH_ID, type: 'cash', openingBalance: 2_000 })]
    tables.expenses.push({ id: 'x', amount: 1_500, currency: 'EGP', category: 'Top up', expense_date: '2026-11-20', occurred_at: AT, payment_method_id: DEFAULT_CASH_ID, to_payment_method_id: 'card', sms_log_id: 'held', sms_flags: [topUpFrom('cash')] })
    expect(balances(legacy)(DEFAULT_CASH_ID)).toBe(500)
    tables.expenses[0].sms_flags = null
    expect(balances(legacy)(DEFAULT_CASH_ID)).toBe(2_000)
  })

  it('Somewhere else: only the card moves; net worth rises by the load and nothing is income', async () => {
    const before = netWorthEgp(balances())
    await bookHeldTopUp(db, held, { source: 'outside' })
    expect(live()[0]).toMatchObject({ category: 'Top up', payment_method_id: null, to_payment_method_id: 'card', sms_flags: [topUpFrom('outside')] })
    const bal = balances()
    expect(bal('cib')).toBe(10_000)
    expect(bal('card')).toBe(1_500)
    expect(netWorthEgp(bal)).toBe(before + 1_500)
    expect(tables.income_events).toHaveLength(0)
  })
})

describe('a late bank debit after "Somewhere else"', () => {
  const debit: SmsRowData = {
    userId: 'u1', amount: 1_500, currency: 'EGP', day: '2026-11-20', kind: 'instant_transfer_out', cleanTitle: null, merchantNormalized: null,
    merchant: null, bankName: 'CIB', categoryHint: null, source: 'sms', rawBody: 'EGP 1,500 transferred from your account **5521',
    last4: '5521', counterpartyLast4: null, receivedAtIso: '2026-11-20T10:03:00.000Z', logId: 'debit-log',
  }

  it('turns it into a transfer from that account: never a second credit to the card', async () => {
    const answered = await bookHeldTopUp(db, held, { source: 'outside' })
    Object.assign(tables.sms_parse_log[0], { expense_id: answered.expenseId, status: 'tapped' })
    tables.sms_parse_log.push({ id: 'debit-log', kind: 'own_transfer', amount: 1_500, paired_log_id: null })

    const res = await createSmsTransaction(db, { ...debit, kind: 'own_transfer' }, { exchangeRates: {} })
    expect(res.outcome).toBe('transfer_paired')
    expect(res.expenseId).toBeNull()
    expect(live()).toHaveLength(1)
    expect(live()[0]).toMatchObject({ payment_method_id: 'cib', to_payment_method_id: 'card', sms_flags: [topUpFrom('account')] })
    const bal = balances()
    expect(bal('cib')).toBe(8_500)
    expect(bal('card')).toBe(1_500)
    expect(tables.income_events).toHaveLength(0)
  })

  it('leaves an account answer alone: the source the user named is kept', async () => {
    const answered = await bookHeldTopUp(db, held, { source: 'account', paymentMethodId: 'usd', accountAmount: 30 })
    Object.assign(tables.sms_parse_log[0], { expense_id: answered.expenseId, status: 'tapped' })
    tables.sms_parse_log.push({ id: 'debit-log', kind: 'own_transfer', amount: 1_500, paired_log_id: null })
    await createSmsTransaction(db, { ...debit, kind: 'own_transfer' }, { exchangeRates: {} })
    expect(live()).toHaveLength(1)
    expect(live()[0].payment_method_id).toBe('usd')
  })
})
