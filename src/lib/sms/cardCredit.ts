/**
 * Money credited to a credit card (D47): the server side of the ladder in `lib/cards/creditLadder.ts`.
 * Every outcome is a `debt_payments` row (lowers what is owed; above it is carried as an overpayment, never income),
 * reversed by the existing SMS undo through `sms_log_id`.
 */
import type { ServiceClient } from '@/lib/supabase/service'
import type { Database } from '@/lib/supabase/database.types'
import type { PostgrestError } from '@supabase/supabase-js'
import { classifyCardCredit, type CardCreditLabel } from '@/lib/cards/creditLadder'
import { activeLabel, answerRule, creditRuleKey, demoteRule, type CreditRule } from '@/lib/cards/creditRules'
import { effectiveSender } from './routingKey'
import { findRefundOriginal } from './refundMatch'
import {
  markExpensePartiallyRefunded, markExpenseRefunded, providerOf, resolveExactPaymentMethod, smsOccurredAt, type SmsRowData,
} from './createSmsExpense'

type Currency = Database['public']['Enums']['currency_code']
type Payment = Database['public']['Tables']['debt_payments']['Row']
type StoredLabel = 'card_credit' | 'cashback' | 'income' | 'person_repayment' | null

const PAIR_DAYS = 3
/** Debit categories that are money moving, never a purchase. */
const TRANSFER_LIKE = ['Transfer', 'Remittance', 'Instapay', 'CC Payoff']

/** A plain payment carries no label. A refund with no purchase to match can reduce no category, so it stays neutral. */
const stored = (l: CardCreditLabel): StoredLabel => (l === 'card_payment' ? null : l === 'refund' ? 'card_credit' : l)

const shift = (day: string, days: number) => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10)

async function cardOf(service: ServiceClient, row: SmsRowData): Promise<{ pmId: string; debtId: string } | null> {
  const pmId = await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))
  if (!pmId) return null
  const { data: debt } = await service
    .from('debts')
    .select('id, currency, is_gold')
    .eq('user_id', row.userId)
    .eq('linked_payment_method_id', pmId)
    .eq('debt_type', 'credit_card')
    .eq('status', 'active')
    .is('deleted_at', null)
    .limit(1)
    .maybeSingle()
  // Another currency or gold is never converted 1:1: the message keeps its existing path.
  if (!debt || debt.is_gold || (debt.currency && debt.currency !== row.currency)) return null
  return { pmId, debtId: debt.id }
}

async function isOwnAccount(service: ServiceClient, userId: string, pmId: string): Promise<boolean> {
  const { data } = await service.from('payment_methods').select('type, provisional').eq('id', pmId).eq('user_id', userId).is('deleted_at', null).maybeSingle()
  return !!data && data.type !== 'credit_card' && !data.provisional
}

/** A debit that names another account as its destination is a transfer there, not a payment of this card. */
const aimsElsewhere = (to: string | null | undefined, cardPmId: string) => !!to && to !== cardPmId

/** (a), debit first: an unlinked transfer of this amount out of the user's own account within 3 days. */
async function findPairedDebit(service: ServiceClient, row: SmsRowData, cardPmId: string) {
  const { data } = await service
    .from('expenses')
    .select('id, category, payment_method_id, to_payment_method_id')
    .eq('user_id', row.userId)
    .eq('amount', row.amount)
    .eq('currency', row.currency as Currency)
    .in('category', TRANSFER_LIKE as never)
    .is('linked_debt_payment_id', null)
    .is('deleted_at', null)
    .gte('expense_date', shift(row.day, -PAIR_DAYS))
    .lte('expense_date', shift(row.day, PAIR_DAYS))
    .limit(5)
  for (const e of data ?? []) {
    if (aimsElsewhere(e.to_payment_method_id, cardPmId)) continue
    if (e.payment_method_id && (await isOwnAccount(service, row.userId, e.payment_method_id))) return e
  }
  return null
}

/**
 * (a), a payment already booked on this card (the bank's own repayment message, with or without a funding account, or one
 * typed in the app): the card's message adds nothing. One that a card credit already paired is spoken for.
 */
async function findBookedPayment(service: ServiceClient, row: SmsRowData, debtId: string): Promise<boolean> {
  const { data } = await service
    .from('debt_payments')
    .select('id')
    .eq('user_id', row.userId)
    .eq('debt_id', debtId)
    .eq('amount', row.amount)
    .is('credit_label', null)
    .is('credit_key', null)
    .is('credit_pair_category', null)
    .is('deleted_at', null)
    .gte('payment_date', shift(row.day, -PAIR_DAYS))
    .lte('payment_date', shift(row.day, PAIR_DAYS))
    .limit(1)
  // ponytail: nothing marks the payment as matched, so a second identical card message would also be absorbed.
  return !!data?.length
}

async function linkDebit(service: ServiceClient, userId: string, expense: { id: string; category: string }, debtId: string, paymentId: string) {
  // The previous category is kept so the 0380 trigger can put it back if the payment is undone.
  await service.from('debt_payments').update({ credit_pair_category: expense.category }).eq('id', paymentId).eq('user_id', userId)
  await service
    .from('expenses')
    .update({ category: 'CC Payoff', is_debt_payment: true, linked_debt_id: debtId, linked_debt_payment_id: paymentId })
    .eq('id', expense.id)
    .eq('user_id', userId)
}

/** The income event that goes with an 'income' label; no account, because the money is already counted on the card debt. */
async function syncIncome(service: ServiceClient, p: Pick<Payment, 'user_id' | 'sms_log_id' | 'amount' | 'currency' | 'payment_date' | 'occurred_at'>, wanted: boolean) {
  if (!p.sms_log_id) return
  const { data: prior } = await service.from('income_events').select('id, deleted_at').eq('user_id', p.user_id).eq('sms_log_id', p.sms_log_id).limit(1).maybeSingle()
  if (!wanted) {
    // The retraction marker keeps the 0273 delete trigger from discarding the whole message.
    if (prior && !prior.deleted_at) {
      await service.from('income_events').update({ deleted_at: new Date().toISOString(), retracted_by_sms_log_id: p.sms_log_id }).eq('id', prior.id)
    }
    return
  }
  if (prior) {
    if (prior.deleted_at) await service.from('income_events').update({ deleted_at: null, retracted_by_sms_log_id: null }).eq('id', prior.id)
    return
  }
  await service.from('income_events').insert({
    user_id: p.user_id, sms_log_id: p.sms_log_id, name: 'Card credit', amount: p.amount, currency: p.currency, source_type: 'other',
    received_date: p.payment_date, occurred_at: p.occurred_at, status: 'confirmed', payment_method_id: null,
  })
}

async function readRule(service: ServiceClient, userId: string, cardPmId: string, key: string): Promise<CreditRule | null> {
  const { data } = await service
    .from('card_credit_rules')
    .select('label, answers, evidence, template_version, created_at, demoted_at')
    .eq('user_id', userId)
    .eq('card_payment_method_id', cardPmId)
    .eq('key', key)
    .maybeSingle()
  return data
    ? { label: data.label as CardCreditLabel, answers: data.answers, evidence: data.evidence ?? [], createdAt: data.created_at, demotedAt: data.demoted_at, templateVersion: data.template_version }
    : null
}

async function writeRule(service: ServiceClient, userId: string, cardPmId: string, key: string, r: CreditRule) {
  await service.from('card_credit_rules').upsert({
    user_id: userId, card_payment_method_id: cardPmId, key, label: r.label, answers: r.answers, evidence: r.evidence,
    template_version: r.templateVersion, created_at: r.createdAt, demoted_at: r.demotedAt, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,card_payment_method_id,key' })
}

export interface CardCreditBooking {
  /** `transfer_paired`: the other message already booked this money; nothing is written and no row is claimed. */
  outcome: 'debt_payment' | 'refund_matched' | 'transfer_paired'
  debtPaymentId: string | null
  expenseId: string | null
  category: string | null
  error: PostgrestError | null
}

const booked = (over: Partial<CardCreditBooking>): CardCreditBooking => ({ outcome: 'debt_payment', debtPaymentId: null, expenseId: null, category: null, error: null, ...over })

/** Null: not a same-currency credit on one of the user's credit cards, so the caller's own path applies. */
export async function bookCardCredit(service: ServiceClient, row: SmsRowData, rates?: Record<string, number>): Promise<CardCreditBooking | null> {
  const card = await cardOf(service, row)
  if (!card) return null
  if (row.logId) {
    const { data: prior } = await service.from('debt_payments').select('id').eq('user_id', row.userId).eq('sms_log_id', row.logId).is('deleted_at', null).limit(1).maybeSingle()
    if (prior) return booked({ debtPaymentId: prior.id })
  }

  const debit = await findPairedDebit(service, row, card.pmId)
  if (!debit) {
    if (await findBookedPayment(service, row, card.debtId)) return booked({ outcome: 'transfer_paired' })
    // (b) A refund of a purchase on this card: the purchase is stamped, which lowers owed and its category.
    const original = row.merchant ? await findRefundOriginal(service, row, rates) : null
    if (original) {
      const { error, stamped } = original.refundedAmount == null
        ? await markExpenseRefunded(service, original.id, 'refunded', row.day, row.logId)
        : await markExpensePartiallyRefunded(service, original.id, original.refundedAmount, row.logId)
      if (error || stamped) return booked({ outcome: 'refund_matched', expenseId: original.id, category: original.category, error })
    }
  }

  const key = creditRuleKey({
    senderKey: effectiveSender(row.sender, row.rawBody, row.bankName),
    body: row.rawBody, merchant: row.merchant, counterpartyHash: row.counterpartyHash ?? null, amount: row.amount,
  })
  const decision = classifyCardCredit({
    pairedDebit: !!debit,
    refundMatch: false,
    rule: activeLabel(await readRule(service, row.userId, card.pmId, key)),
    body: row.rawBody,
    knownSender: !!(row.sender?.trim() || row.bankName?.trim() || row.providerKey),
  })
  const auto = decision.rung === 'learnt'
  const payment = {
    user_id: row.userId, debt_id: card.debtId, sms_log_id: row.logId ?? null,
    amount: row.amount, currency: row.currency as Currency, payment_date: row.day, occurred_at: smsOccurredAt(row),
    amount_in_debt_unit: row.amount, original_amount: row.amount, original_currency: row.currency as Currency,
    payment_method_id: debit?.payment_method_id ?? null,
    credit_label: stored(decision.label),
    credit_key: debit ? null : key,
    credit_auto: auto,
    credit_answered_at: decision.ask ? null : new Date().toISOString(),
  }
  const { data: made, error } = await service.from('debt_payments').insert(payment).select('id').single()
  if (error || !made) return booked({ error })
  if (debit) await linkDebit(service, row.userId, debit, card.debtId, made.id)
  if (payment.credit_label === 'income') await syncIncome(service, payment, true)
  // The debit's row belongs to its own message, so this one claims only the payment.
  return booked({ debtPaymentId: made.id, category: debit ? 'CC Payoff' : null })
}

/** (a), credit first: the debit that just booked is the bank side of a card credit still waiting for its question. */
export async function pairCardCreditWithDebit(service: ServiceClient, row: SmsRowData, expenseId: string): Promise<void> {
  const { data: e } = await service
    .from('expenses')
    .select('id, category, payment_method_id, to_payment_method_id, linked_debt_payment_id, linked_debt_id')
    .eq('id', expenseId).eq('user_id', row.userId).is('deleted_at', null).maybeSingle()
  if (!e || !TRANSFER_LIKE.includes(e.category)) return
  let q = service
    .from('debt_payments')
    .select('id, debt_id')
    .eq('user_id', row.userId)
    .eq('amount', row.amount)
    .eq('currency', row.currency as Currency)
    .eq('credit_label', 'card_credit')
    .is('credit_answered_at', null)
    .is('deleted_at', null)
    .gte('payment_date', shift(row.day, -PAIR_DAYS))
    .lte('payment_date', shift(row.day, PAIR_DAYS))
  if (e.linked_debt_id) q = q.eq('debt_id', e.linked_debt_id)
  const { data } = await q.limit(1)
  const credit = data?.[0]
  if (!credit) return
  if (e.linked_debt_payment_id) {
    // The bank's repayment message already booked the payment: the waiting credit is the same money.
    // ponytail: undoing that repayment message does not bring the credit back; link the two logs if it ever matters.
    await service.from('debt_payments').update({ deleted_at: new Date().toISOString() }).eq('id', credit.id).eq('user_id', row.userId)
    return
  }
  if (!e.payment_method_id || !(await isOwnAccount(service, row.userId, e.payment_method_id))) return
  const { data: debt } = await service.from('debts').select('linked_payment_method_id').eq('id', credit.debt_id).eq('user_id', row.userId).maybeSingle()
  if (!debt?.linked_payment_method_id || aimsElsewhere(e.to_payment_method_id, debt.linked_payment_method_id)) return
  await service
    .from('debt_payments')
    .update({ credit_label: null, credit_key: null, payment_method_id: e.payment_method_id, credit_answered_at: new Date().toISOString() })
    .eq('id', credit.id).eq('user_id', row.userId)
  await linkDebit(service, row.userId, e, credit.debt_id, credit.id)
}

async function relabel(service: ServiceClient, p: Payment, label: CardCreditLabel, auto: boolean) {
  const next = stored(label)
  await service
    .from('debt_payments')
    .update({ credit_label: next, credit_auto: auto, credit_answered_at: new Date().toISOString() })
    .eq('id', p.id).eq('user_id', p.user_id)
  await syncIncome(service, p, next === 'income')
}

export type CardCreditAnswer = { ok: true; earlierAuto: string[] } | { ok: false; reason: 'not_found' }

/**
 * The user's answer to the question, or their one-tap change of a learnt row. A change of an automatic row demotes the
 * rule; the other rows it classified are only listed (`earlierAuto`) until the user confirms with `applyToEarlier`.
 */
export async function answerCardCredit(
  service: ServiceClient,
  userId: string,
  paymentId: string,
  label: CardCreditLabel,
  opts: { applyToEarlier?: boolean } = {},
): Promise<CardCreditAnswer> {
  const { data: p } = await service.from('debt_payments').select('*').eq('id', paymentId).eq('user_id', userId).is('deleted_at', null).maybeSingle()
  if (!p?.credit_key) return { ok: false, reason: 'not_found' }
  const { data: debt } = await service.from('debts').select('linked_payment_method_id').eq('id', p.debt_id).eq('user_id', userId).maybeSingle()
  const cardPmId = debt?.linked_payment_method_id
  if (!cardPmId) return { ok: false, reason: 'not_found' }

  const rule = await readRule(service, userId, cardPmId, p.credit_key)
  const now = new Date().toISOString()
  const changesAuto = p.credit_auto && p.credit_label !== stored(label)
  // The confirmation of a change (`applyToEarlier`) is not a second answer, and the same row never counts twice.
  let next: CreditRule | null = null
  if (changesAuto) {
    if (rule) await writeRule(service, userId, cardPmId, p.credit_key, demoteRule(rule, now))
  } else if (!opts.applyToEarlier && !(rule?.label === label && rule.evidence.includes(p.id))) {
    next = answerRule(rule, label, p.id, now)
    await writeRule(service, userId, cardPmId, p.credit_key, next)
  }
  await relabel(service, p, label, false)

  const { data: others } = await service
    .from('debt_payments').select('*')
    .eq('user_id', userId).eq('debt_id', p.debt_id).eq('credit_key', p.credit_key)
    .neq('id', p.id).is('deleted_at', null).limit(200)
  const rows = (others ?? []) as Payment[]
  // The answer just made the rule active: the rows of this key still waiting are no longer worth a question.
  if (activeLabel(next)) for (const o of rows.filter((o) => !o.credit_answered_at)) await relabel(service, o, label, true)
  const earlier = rows.filter((o) => o.credit_auto && !!o.credit_answered_at && o.credit_label !== stored(label))
  if (opts.applyToEarlier) for (const o of earlier) await relabel(service, o, label, false)
  return { ok: true, earlierAuto: opts.applyToEarlier ? [] : earlier.map((o) => o.id) }
}
