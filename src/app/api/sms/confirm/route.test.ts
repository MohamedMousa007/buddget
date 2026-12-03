import { beforeEach, describe, expect, it, vi } from 'vitest'

type Rec = { table: string; values: Record<string, unknown> }
const h = vi.hoisted(() => ({
  user: vi.fn(),
  create: vi.fn(),
  claimRow: null as Record<string, unknown> | null,
  updates: [] as { table: string; values: Record<string, unknown> }[],
  failTable: null as string | null,
  rpc: vi.fn(),
  gate: vi.fn(),
  filters: [] as [string, unknown][],
  undoneMidBooking: false,
  book: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/server/clientGate', () => ({ gateOutdatedClient: async () => null }))
vi.mock('@/lib/auth/resolveApiUser', () => ({ resolveApiUserId: h.user, resolveActiveApiUserId: h.user }))
vi.mock('@/lib/server/userTimeZone', () => ({ getUserTimeZone: async () => 'Africa/Cairo' }))
vi.mock('@/lib/sms/deviceGate', () => ({ smsDeviceGate: h.gate }))
vi.mock('@/lib/sms/dispatch', () => ({ createSmsTransaction: h.create }))
vi.mock('@/lib/sms/heldTopUp', () => ({ bookHeldTopUp: h.book }))
vi.mock('@/lib/supabase/service', () => ({
  createServiceRoleClient: () => ({
    rpc: h.rpc,
    from: (table: string) => ({
      update: (values: Record<string, unknown>) => {
        const rec: Rec = { table, values }
        h.updates.push(rec)
        const q = {
          eq: (col: string, val: unknown) => { h.filters.push([col, val]); return q },
          neq: (col: string, val: unknown) => { h.filters.push([`neq:${col}`, val]); return q },
          select: () => ({
            maybeSingle: async () => ({ data: h.claimRow }),
            then: (r: (v: unknown) => void) => r({ data: h.undoneMidBooking ? [] : [{ id: LOG_ID }], error: null }),
          }),
          then: (r: (v: unknown) => void) => r({ error: h.failTable === table ? { message: 'boom' } : null }),
        }
        return q
      },
    }),
  }),
}))

import { POST } from './route'

const LOG_ID = '11111111-1111-4111-8111-111111111111'
const post = (body: unknown) =>
  POST(new Request('http://x/api/sms/confirm', { method: 'POST', body: JSON.stringify(body) }))
const pending = (extra: Record<string, unknown> = {}) => ({
  id: LOG_ID, kind: 'purchase', amount: 50, currency: 'EGP', received_at: '2026-10-01T10:00:00Z',
  expense_id: null, income_id: null, raw_body: 'x', sender: 'CIB', bank_name: null, ...extra,
})
const logUpdates = () => h.updates.filter((u) => u.table === 'sms_parse_log').map((u) => u.values)

describe('POST /api/sms/confirm', () => {
  beforeEach(() => {
    h.user.mockReset().mockResolvedValue('u1')
    h.create.mockReset().mockResolvedValue({ expenseId: 'e1', incomeId: null, debtPaymentId: null, outcome: 'posted' })
    h.gate.mockReset().mockResolvedValue(null)
    h.rpc.mockReset().mockResolvedValue({ error: null })
    h.updates.length = 0
    h.filters.length = 0
    h.failTable = null
    h.undoneMidBooking = false
    h.claimRow = pending()
    h.book.mockReset().mockResolvedValue({ expenseId: 'e9', linked: false, error: null })
  })

  it('refuses an undone message with 409 and books nothing', async () => {
    h.claimRow = pending({ status: 'undone' })
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(409)
    expect(h.create).not.toHaveBeenCalled()
  })

  it('an undo that lands while the booking is in flight is not overwritten: the log stays undone and the new row goes with it', async () => {
    h.undoneMidBooking = true
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(409)
    expect((await res.json()).reason).toBe('undone')
    expect(h.filters).toContainEqual(['neq:status', 'undone'])
    expect(h.rpc).toHaveBeenCalledWith('sms_discard_after_confirm', { p_user_id: 'u1', p_log_id: LOG_ID })
    expect(h.updates.some((u) => u.table === 'expenses')).toBe(false)
  })

  it('falls back to retiring the new row itself when the full reversal fails', async () => {
    h.undoneMidBooking = true
    h.rpc.mockResolvedValueOnce({ error: { message: 'boom' } })
    expect((await post({ logId: LOG_ID })).status).toBe(409)
    expect(h.updates).toContainEqual({ table: 'expenses', values: { deleted_at: expect.any(String) } })
  })

  it('releases the claim when posting throws', async () => {
    h.create.mockRejectedValueOnce(new Error('boom'))
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(500)
    expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'add_failed', failure_code: 'confirm_exception' })
  })

  it('fails loudly instead of degrading when a kind that needs the text has none left', async () => {
    h.claimRow = pending({ kind: 'income', raw_body: null })
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(410)
    expect((await res.json()).reason).toBe('raw_purged')
    expect(h.create).not.toHaveBeenCalled()
  })

  it('still confirms a purchase whose text is gone (it needs nothing from it)', async () => {
    h.claimRow = pending({ raw_body: null })
    expect((await post({ logId: LOG_ID })).status).toBe(200)
  })

  it('a card repayment confirmed with the card the user picked passes that card to the booking', async () => {
    h.claimRow = pending({ kind: 'cc_payoff' })
    expect((await post({ logId: LOG_ID, cardDebtId: 'd2' })).status).toBe(200)
    expect(h.create.mock.calls[0][2]).toMatchObject({ userConfirmed: true, cardDebtId: 'd2' })
  })

  it('a confirm without a picked card passes none', async () => {
    h.claimRow = pending({ kind: 'cc_payoff' })
    await post({ logId: LOG_ID })
    expect(h.create.mock.calls[0][2].cardDebtId).toBeUndefined()
  })

  it('refuses a removed phone before claiming anything', async () => {
    h.gate.mockResolvedValueOnce(new Response('{}', { status: 403 }))
    const res = await POST(new Request('http://x/api/sms/confirm', { method: 'POST', headers: { authorization: 'Bearer a.b.c', 'x-buddget-device-id': 'dev1' }, body: JSON.stringify({ logId: LOG_ID }) }))
    expect(res.status).toBe(403)
    expect(h.gate).toHaveBeenCalledWith(expect.anything(), { userId: 'u1', deviceId: 'dev1', viaJwt: true })
    expect(h.updates).toHaveLength(0)
  })

  it('claims the row first and posts once', async () => {
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(200)
    expect(logUpdates()[0]).toEqual({ awaiting_confirmation: false, user_confirmed_at: expect.any(String) })
    expect(h.create).toHaveBeenCalledTimes(1)
  })

  it('claiming by hash skips a duplicate-flagged twin', async () => {
    await post({ hash: 'abc123' })
    expect(h.filters).toContainEqual(['sms_hash', 'abc123'])
    expect(h.filters).toContainEqual(['is_duplicate', false])
  })

  it('does not post when the claim lost the race', async () => {
    h.claimRow = null
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(404)
    expect(h.create).not.toHaveBeenCalled()
  })

  it('releases the claim when the insert fails', async () => {
    h.create.mockResolvedValue({ expenseId: null, incomeId: null, debtPaymentId: null, error: 'x' })
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(500)
    expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'add_failed', failure_code: 'insert_failed' })
  })

  it('releases the claim and refuses a row with no amount or currency', async () => {
    h.claimRow = pending({ amount: null })
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(422)
    expect(h.create).not.toHaveBeenCalled()
    expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'add_failed', failure_code: 'invalid_row' })
  })

  it.each([0, -5, 5_000_000_000])('refuses to book a held row whose amount is %s and keeps it held', async (amount) => {
    h.claimRow = pending({ amount, failure_code: 'implausible_amount' })
    const res = await post({ logId: LOG_ID })
    expect(res.status).toBe(422)
    expect(h.create).not.toHaveBeenCalled()
    expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'add_failed', failure_code: 'invalid_row' })
  })

  it('rejects a currency outside the enum', async () => {
    expect((await post({ logId: LOG_ID, currency: 'XYZ' })).status).toBe(400)
    expect(h.updates).toHaveLength(0)
  })

  it('does not report ok when the currency update fails', async () => {
    h.claimRow = pending({ expense_id: 'e1' })
    h.failTable = 'expenses'
    const res = await post({ logId: LOG_ID, currency: 'USD' })
    expect(res.status).toBe(500)
    expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'add_failed', failure_code: 'currency_update_failed' })
    expect(logUpdates()).not.toContainEqual(expect.objectContaining({ status: 'confirmed' }))
  })

  it('confirms a provisional currency in place', async () => {
    h.claimRow = pending({ expense_id: 'e1' })
    const res = await post({ logId: LOG_ID, currency: 'USD' })
    expect(await res.json()).toMatchObject({ ok: true, currencyConfirmed: true, currency: 'USD' })
    expect(h.create).not.toHaveBeenCalled()
  })

  it('I5/I6 (N19): a held row confirmed books on the stored day with both flags, its device and counterparty facts, and kind source code even when the log says model', async () => {
    h.claimRow = pending({
      booked_day: '2026-09-28', sms_flags: ['date_unsure', 'possible_duplicate', 'bogus'], kind_source: 'model',
      device_id: 'dev1', counterparty_hash: 'hash1', counterparty_is_self: true,
    })
    await post({ logId: LOG_ID })
    expect(h.create.mock.calls[0][1]).toMatchObject({
      day: '2026-09-28', smsFlags: ['possible_duplicate', 'date_unsure'], deviceId: 'dev1', counterpartyHash: 'hash1', counterpartyIsSelf: true, kindSource: 'code',
    })
  })

  it('I6: a stored day far from the capture day takes the server arrival time as occurred_at; a near one does not', async () => {
    h.claimRow = pending({ booked_day: '2026-10-01' })
    await post({ logId: LOG_ID })
    expect(h.create.mock.calls[0][1].occurredAtIso).toBeUndefined()
    h.create.mockClear()
    h.claimRow = pending({ booked_day: '2026-11-14', received_at: '2023-10-01T10:00:00Z' })
    await post({ logId: LOG_ID })
    expect(Date.now() - Date.parse(h.create.mock.calls[0][1].occurredAtIso)).toBeLessThan(60_000)
  })

  it('a row with none of the stored facts books as before: capture day, no flags, kind source code', async () => {
    await post({ logId: LOG_ID })
    expect(h.create.mock.calls[0][1]).toMatchObject({ day: '2026-10-01', kindSource: 'code', smsFlags: undefined })
  })

  it('N19(d): a currency confirmation only touches money this message owns, so a matched refund leaves the purchase alone', async () => {
    h.claimRow = pending({ expense_id: 'purchase1' })
    await post({ logId: LOG_ID, currency: 'USD' })
    expect(h.filters).toContainEqual(['sms_log_id', LOG_ID])
  })

  describe('a held top-up answered "Where did the money come from?"', () => {
    const topUpRow = () => pending({ kind: 'instant_transfer_in', raw_body: null, failure_code: null, account_last4: '1234', bank_name: 'Banque Misr' })

    it('claims only a held top-up and clears its hold in the same write, so a late debit cannot also post it', async () => {
      h.claimRow = topUpRow()
      const res = await post({ logId: LOG_ID, topUp: { source: 'outside' } })
      expect(res.status).toBe(200)
      expect(logUpdates()[0]).toEqual({ awaiting_confirmation: false, user_confirmed_at: expect.any(String), failure_code: null })
      expect(h.filters).toContainEqual(['failure_code', 'top_up_source'])
      expect(h.book).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ logId: LOG_ID, amount: 50, last4: '1234' }), { source: 'outside' })
      expect(h.create).not.toHaveBeenCalled()
    })

    it('links the posted Top up to the message and keeps its kind pairable', async () => {
      h.claimRow = topUpRow()
      await post({ logId: LOG_ID, topUp: { source: 'account', paymentMethodId: 'acc-1', accountAmount: 30 } })
      expect(h.book.mock.calls[0][2]).toEqual({ source: 'account', paymentMethodId: 'acc-1', accountAmount: 30 })
      expect(logUpdates().at(-1)).toMatchObject({ status: 'tapped', failure_code: null, kind: 'instant_transfer_in', expense_id: 'e9', income_id: null, category: 'Top up' })
    })

    it('a completed funding transfer posts nothing new and still succeeds', async () => {
      h.claimRow = topUpRow()
      h.book.mockResolvedValue({ expenseId: null, linked: true, error: null })
      expect((await post({ logId: LOG_ID, topUp: { source: 'account', paymentMethodId: 'acc-1', fundingExpenseId: 'e1' } })).status).toBe(200)
    })

    it('"It was income" books through the classifier as a confirmed credit', async () => {
      h.claimRow = pending({ kind: 'instant_transfer_in', raw_body: 'EGP 1,500 loaded', failure_code: null })
      h.create.mockResolvedValue({ expenseId: null, incomeId: 'i1', debtPaymentId: null, outcome: 'income' })
      const res = await post({ logId: LOG_ID, topUp: { source: 'income' } })
      expect(res.status).toBe(200)
      expect(h.book).not.toHaveBeenCalled()
      expect(h.create).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ userConfirmed: true }))
      expect(await res.json()).toMatchObject({ ok: true, incomeId: 'i1', isIncome: true })
    })

    it('a refused source goes back to waiting for its answer, never into the rescue list', async () => {
      h.claimRow = topUpRow()
      h.book.mockResolvedValue({ expenseId: null, linked: false, error: 'bad_source' })
      const res = await post({ logId: LOG_ID, topUp: { source: 'account', paymentMethodId: 'card-itself' } })
      expect(res.status).toBe(422)
      expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'logged', failure_code: 'top_up_source' })
    })

    it('a confirm with no answer (older held sheet, push action) never books a held top-up as income', async () => {
      h.claimRow = pending({ kind: 'instant_transfer_in', raw_body: 'EGP 1,500 loaded', failure_code: 'top_up_source' })
      const res = await post({ logId: LOG_ID })
      expect(res.status).toBe(409)
      expect((await res.json()).reason).toBe('needs_source')
      expect(h.create).not.toHaveBeenCalled()
      expect(h.book).not.toHaveBeenCalled()
      expect(logUpdates()).toContainEqual({ awaiting_confirmation: true, user_confirmed_at: null, status: 'logged', failure_code: 'top_up_source' })
    })

    it('passes what is on hand for an untracked Cash to the booking', async () => {
      h.claimRow = topUpRow()
      await post({ logId: LOG_ID, topUp: { source: 'cash', cashOnHand: 700, cashCurrency: 'EGP' } })
      expect(h.book.mock.calls[0][2]).toEqual({ source: 'cash', cashOnHand: 700, cashCurrency: 'EGP' })
    })

    it('rejects a malformed answer before claiming', async () => {
      const res = await post({ logId: LOG_ID, topUp: { source: 'account' } })
      expect(res.status).toBe(400)
      expect(h.updates).toHaveLength(0)
    })
  })
})
