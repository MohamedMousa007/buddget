import type { ServiceClient } from '@/lib/supabase/service'
import type { Database } from '@/lib/supabase/database.types'
import type { PaymentMethodType } from '@/lib/store/types'
import { holdsBalance } from '@/lib/accounts/kinds'
import { systemCashId } from '@/lib/accounts/systemCash'
import { cashAccountFor, resolveCreditAccount, resolveExactPaymentMethod, smsOccurredAt, type SmsRowData } from './createSmsExpense'
import { TOP_UP_FROM_PREFIX, topUpFrom } from './smsFlags'

/** The user's answer to "Where did the money come from?" for a held wallet or prepaid-card credit. */
export type TopUpAnswer =
  | { source: 'account'; paymentMethodId: string; accountAmount?: number; fundingExpenseId?: string }
  /** `cashOnHand`: what an untracked Cash holds now, asked once; it becomes Cash's opening balance on the server. */
  | { source: 'cash'; cashOnHand?: number; cashCurrency?: string }
  | { source: 'outside' }
  | { source: 'income' }

export interface HeldTopUpResult {
  expenseId: string | null
  /** The answer completed a transfer the funding account had already posted: nothing new was written. */
  linked: boolean
  error: string | null
}

const fail = (error: string): HeldTopUpResult => ({ expenseId: null, linked: false, error })

/**
 * Books a held top-up (failure_code top_up_source) as the user answered, as ONE non-spend Top up into the card:
 *  - account: from that account (net worth unchanged). When the account's own debit already posted as a Transfer with
 *    no destination, that row is completed instead, so the money never leaves the account twice.
 *  - cash: from Cash (the `topup_from:cash` entry makes the balance walk count the Cash leg of this SMS row).
 *  - outside: no source, so only the card moves: money enters tracking, never income (I-8). A late bank debit turns
 *    it into a transfer (fillTopUpSource).
 * "It was income" is not handled here: the confirm route books it through the classifier as before.
 */
export async function bookHeldTopUp(
  service: ServiceClient,
  row: SmsRowData & { logId: string },
  answer: Exclude<TopUpAnswer, { source: 'income' }>,
): Promise<HeldTopUpResult> {
  const card = await resolveCreditAccount(service, row)
  if (!card) return fail('no_card')

  let source: string | null = null
  if (answer.source === 'account') {
    const { data: pm } = await service.from('payment_methods').select('id, type, closed_at')
      .eq('id', answer.paymentMethodId).eq('user_id', row.userId).is('deleted_at', null).maybeSingle()
    if (!pm || pm.closed_at || pm.id === card || !holdsBalance(pm.type as PaymentMethodType)) return fail('bad_source')
    source = pm.id
    if (answer.fundingExpenseId && (await linkFundingTransfer(service, row, answer.fundingExpenseId, pm.id, card))) {
      return { expenseId: null, linked: true, error: null }
    }
  } else if (answer.source === 'cash') {
    source = await cashCountedFrom(service, row, answer)
    if (!source) return fail('no_cash')
  }

  const booked = answer.source === 'account' && answer.accountAmount != null && Number.isFinite(answer.accountAmount) && answer.accountAmount > 0
    ? answer.accountAmount
    : null
  const { data, error } = await service.from('expenses').insert({
    user_id: row.userId,
    expense_date: row.day,
    occurred_at: smsOccurredAt(row),
    description: row.cleanTitle ?? row.merchant ?? 'Top up',
    category: 'Top up',
    amount: row.amount,
    currency: row.currency as Database['public']['Enums']['currency_code'],
    payment_method_id: source,
    to_payment_method_id: card,
    account_amount: booked,
    sms_log_id: row.logId,
    sms_flags: [topUpFrom(answer.source)],
  }).select('id').single()
  if (error || !data) return fail('insert_failed')
  return { expenseId: data.id, linked: false, error: null }
}

/**
 * The Cash the load came out of. When the user said how much cash is on hand now, an untracked Cash takes it as its
 * opening balance here, in the same request, and a Cash the phone has not synced yet is created under the system id
 * every device uses. The opening instant is now, after the load, so the balance walk never takes the leg twice.
 */
async function cashCountedFrom(service: ServiceClient, row: SmsRowData, answer: Extract<TopUpAnswer, { source: 'cash' }>): Promise<string | null> {
  const existing = await cashAccountFor(service, row.userId)
  const onHand = answer.cashOnHand
  if (onHand == null || !Number.isFinite(onHand) || onHand < 0) return existing
  const opening = { opening_balance: onHand, opening_at: new Date().toISOString() }
  if (existing) {
    await service.from('payment_methods').update(opening).eq('id', existing).eq('user_id', row.userId).is('opening_balance', null)
    return existing
  }
  const { data, error } = await service.from('payment_methods').insert({
    id: systemCashId(row.userId), user_id: row.userId, name: 'Cash', type: 'cash', is_default: false, color: '#C9C9D4',
    currency: (answer.cashCurrency ?? row.currency) as Database['public']['Enums']['currency_code'], ...opening,
  }).select('id').single()
  return error || !data ? null : data.id
}

/**
 * The funding account's own debit, already posted as a Transfer or Top up with no destination and the same amount:
 * the answer gives it its destination and pairs the two messages, as a pairing in time would have. Only an empty
 * destination is filled. False when that row is not (or no longer) such a row; the caller then posts its own.
 */
async function linkFundingTransfer(service: ServiceClient, row: SmsRowData & { logId: string }, expenseId: string, source: string, card: string): Promise<boolean> {
  const { data: e } = await service.from('expenses')
    .update({ to_payment_method_id: card, category: 'Top up' })
    .eq('id', expenseId).eq('user_id', row.userId).eq('payment_method_id', source).eq('amount', row.amount)
    .is('to_payment_method_id', null).is('deleted_at', null).in('category', ['Transfer', 'Top up'])
    .select('id, sms_log_id').maybeSingle()
  if (!e) return false
  if (e.sms_log_id) {
    await service.from('sms_parse_log').update({ paired_log_id: row.logId }).eq('id', e.sms_log_id).is('paired_log_id', null)
    await service.from('sms_parse_log').update({ paired_log_id: e.sms_log_id }).eq('id', row.logId)
  }
  return true
}

/**
 * A bank debit that pairs with a top-up answered "Somewhere else" names where the money really came from: the row
 * gains that account as its source and becomes a transfer. Never a second credit to the card; only an empty source
 * is filled.
 */
export async function fillTopUpSource(service: ServiceClient, row: SmsRowData, siblingExpenseId: string): Promise<void> {
  const { data } = await service.from('expenses').select('payment_method_id, to_payment_method_id, sms_flags').eq('id', siblingExpenseId).maybeSingle()
  if (!data || data.payment_method_id || !data.sms_flags?.includes(topUpFrom('outside'))) return
  const account = await resolveExactPaymentMethod(service, row.userId, row.last4)
  if (!account || account === data.to_payment_method_id) return
  const flags = [...data.sms_flags.filter((f) => !f.startsWith(TOP_UP_FROM_PREFIX)), topUpFrom('account')]
  await service.from('expenses').update({ payment_method_id: account, sms_flags: flags }).eq('id', siblingExpenseId).is('payment_method_id', null)
}
