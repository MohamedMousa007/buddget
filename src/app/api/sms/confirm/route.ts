/**
 * POST /api/sms/confirm
 *
 * Promotes a sms_parse_log row (awaiting_confirmation = true) to an expense or income.
 * Called when the user confirms an item in the dashboard HeldMessagesSheet or
 * taps a `sms_confirm` FCM push notification.
 *
 * Auth: Supabase session cookie (web) or Bearer JWT (native via apiFetchAuth).
 */
import { gateOutdatedClient } from '@/lib/server/clientGate'
import { NextResponse } from 'next/server'
import { dayDiffersFromCapture, isPlausibleAmount, smsLocalDay } from '@/lib/sms/ingestGuards'
import { getUserTimeZone } from '@/lib/server/userTimeZone'
import { z } from 'zod'
import { smsDeviceGate } from '@/lib/sms/deviceGate'
import { DEVICE_ID_HEADER } from '@/lib/auth/deviceIdConstants'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { Constants } from '@/lib/supabase/database.types'
import { resolveActiveApiUserId } from '@/lib/auth/resolveApiUser'
import type { SmsExpenseKind } from '@/lib/sms/createSmsExpense'
import { createSmsTransaction } from '@/lib/sms/dispatch'
import { isIncomeKind } from '@/lib/sms/createSmsExpense'
import { DEFAULT_MARKET_RATES } from '@/lib/store/defaultFinanceData'
import { effectiveSender } from '@/lib/sms/routingKey'
import { SMS_FLAGS } from '@/lib/sms/smsFlags'
import type { Currency } from '@/lib/store/types'
import { TOP_UP_SOURCE_HOLD } from '@/lib/sms/pairing'
import { bookHeldTopUp } from '@/lib/sms/heldTopUp'

const idSchema = z.string().min(1).max(64)
/** The answer to "Where did the money come from?" on a held top-up (failure_code top_up_source). */
const topUpSchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('account'), paymentMethodId: idSchema, accountAmount: z.number().positive().finite().optional(), fundingExpenseId: idSchema.optional() }),
  z.object({ source: z.literal('cash'), cashOnHand: z.number().nonnegative().finite().optional(), cashCurrency: z.enum(Constants.public.Enums.currency_code).optional() }),
  z.object({ source: z.literal('outside') }),
  z.object({ source: z.literal('income') }),
])

const bodySchema = z
  .object({
    logId: z.string().uuid().optional(),
    hash: z.string().min(1).optional(),
    // Optional currency confirmation/correction for `currency_provisional` rows.
    currency: z.enum(Constants.public.Enums.currency_code).optional(),
    topUp: topUpSchema.optional(),
    // The card a confirmed card repayment pays, picked by the user; checked against their active card debts when booked.
    cardDebtId: idSchema.optional(),
  })
  .refine((d) => !!d.logId || !!d.hash, { message: 'Provide logId or hash' })

const ROW_COLUMNS =
  'id, status, kind, clean_title, merchant_normalized, merchant, bank_name, amount, currency, category, raw_sms_summary, source, raw_body, received_at, account_last4, counterparty_last4, sender, expense_id, income_id, failure_code, matched_template_id, reference_hash, booked_day, sms_flags, device_id, counterparty_hash, counterparty_is_self'

export async function POST(request: Request) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return outdated
  const userId = await resolveActiveApiUserId(request)
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const service = createServiceRoleClient()
  const blocked = await smsDeviceGate(service, {
    userId,
    deviceId: request.headers.get(DEVICE_ID_HEADER)?.trim() || null,
    viaJwt: (request.headers.get('authorization') ?? '').startsWith('Bearer '),
  })
  if (blocked) return blocked

  let json: unknown
  try { json = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Provide logId or hash' }, { status: 400 })
  }

  // Claim the row atomically: only one concurrent confirm (push tap + sheet, double tap) gets it.
  // An answered top-up claims only a held top-up, and clears its hold in the same write: a bank debit landing while
  // this books must not still read it as an unanswered hold and post the transfer a second time.
  const topUp = parsed.data.topUp ?? null
  let claim = service
    .from('sms_parse_log')
    .update({ awaiting_confirmation: false, user_confirmed_at: new Date().toISOString(), ...(topUp ? { failure_code: null } : {}) })
    .eq('user_id', userId)
    .eq('awaiting_confirmation', true)
    .eq('parsed_ok', true)
  if (topUp) claim = claim.eq('failure_code', TOP_UP_SOURCE_HOLD)

  claim = parsed.data.logId
    ? claim.eq('id', parsed.data.logId)
    : claim.eq('sms_hash', parsed.data.hash as string).eq('is_duplicate', false)

  const { data: row } = await claim.select(ROW_COLUMNS).maybeSingle()

  if (!row) {
    return NextResponse.json({ ok: false, reason: 'not_found' }, { status: 404 })
  }

  // An undone message is never booked again, whatever its other columns say.
  if (row.status === 'undone') {
    return NextResponse.json({ ok: false, reason: 'undone' }, { status: 409 })
  }

  const release = (failure: { status: string; failure_code: string }) =>
    service.from('sms_parse_log').update({ awaiting_confirmation: true, user_confirmed_at: null, ...failure }).eq('id', row.id)
  const fail = async (reason: string, status: number) => {
    // A top-up that could not be booked goes back to waiting for its answer, never into the rescue list.
    await release(topUp ? { status: 'logged', failure_code: TOP_UP_SOURCE_HOLD } : { status: 'add_failed', failure_code: reason })
    return NextResponse.json({ ok: false, reason }, { status })
  }

  // A held top-up is never income by default: a confirm without an answer (an older build's held sheet, a push
  // action) puts it back as it was and says the answer is needed.
  if (!topUp && row.failure_code === TOP_UP_SOURCE_HOLD) {
    await release({ status: 'logged', failure_code: TOP_UP_SOURCE_HOLD })
    return NextResponse.json({ ok: false, reason: 'needs_source' }, { status: 409 })
  }

  /** The top-up answer as the classifier's result shape, so the booking below links and finalises it the same way. */
  const bookAnswer = async (smsRow: Parameters<typeof createSmsTransaction>[1], answer: Parameters<typeof bookHeldTopUp>[2]) => {
    const res = await bookHeldTopUp(service, { ...smsRow, logId: row.id }, answer)
    return {
      expenseId: res.expenseId, incomeId: null, debtPaymentId: null, error: res.error,
      outcome: res.linked ? ('transfer_paired' as const) : ('expense' as const), category: 'Top up' as string | null, kind: smsRow.kind,
    }
  }

  const senderKey = effectiveSender(row.sender, row.raw_body ?? '', row.bank_name)

  let posted = false
  try {
    // CURRENCY CONFIRMATION path: the row was already auto-added (provisional
    // currency). Update the existing record in place + learn the (user,sender)
    // currency — NEVER create a second row.
    if (row.expense_id || row.income_id) {
      const confirmedCurrency = (parsed.data.currency ?? row.currency) as Currency | null
      if (confirmedCurrency) {
        if (row.expense_id) {
          const { error } = await service.from('expenses').update({ currency: confirmedCurrency }).eq('id', row.expense_id).eq('user_id', userId).eq('sms_log_id', row.id)
          if (error) { console.error('[sms/confirm] expense currency update failed', error); return fail('currency_update_failed', 500) }
        }
        if (row.income_id) {
          const { error } = await service.from('income_events').update({ currency: confirmedCurrency }).eq('id', row.income_id).eq('user_id', userId).eq('sms_log_id', row.id)
          if (error) { console.error('[sms/confirm] income currency update failed', error); return fail('currency_update_failed', 500) }
        }
        if (senderKey) {
          const { error } = await service.rpc('learn_sms_sender_currency', {
            p_user: userId, p_sender: senderKey, p_currency: confirmedCurrency, p_confirmed: true,
          })
          if (error) console.error('[sms/confirm] learn currency failed', error)
        }
      }
      const { error: logErr } = await service
        .from('sms_parse_log')
        .update({ status: 'confirmed', failure_code: null, currency: confirmedCurrency })
        .eq('id', row.id)
      if (logErr) { console.error('[sms/confirm] log update failed', logErr); return fail('log_update_failed', 500) }
      return NextResponse.json({
        ok: true,
        currencyConfirmed: true,
        expenseId: row.expense_id,
        incomeId: row.income_id,
        currency: confirmedCurrency,
      })
    }

    // A message held for a missing or absurd amount can only be dismissed: booking it would book a guess.
    if (!isPlausibleAmount(row.amount) || !row.currency) return fail('invalid_row', 422)

    // Salary matching, transfer pairing and debt picking read the SMS text. Once retention has removed it, booking
    // would silently degrade (wrong category, no counterparty), so say so instead.
    const kind = (row.kind ?? null) as SmsExpenseKind
    const answered = topUp && topUp.source !== 'income' ? topUp : null
    if (!answered && row.raw_body == null && (isIncomeKind(kind) || kind === 'own_transfer' || kind === 'cc_payoff' || kind === 'installment_payment')) {
      return fail('raw_purged', 410)
    }

    const receivedAtIso = new Date(row.received_at ?? Date.now()).toISOString()
    const timeZone = await getUserTimeZone(service, userId)
    const day = row.booked_day ?? smsLocalDay(receivedAtIso, timeZone)
    const smsFlags = SMS_FLAGS.filter((f) => row.sms_flags?.includes(f))

    // Re-run the full classifier so a user-confirmed row gets the same
    // transfer/CC/subscription/salary handling as the auto path.
    const smsRow = {
      userId,
      amount: row.amount,
      currency: row.currency,
      day,
      kind,
      cleanTitle: row.clean_title ?? null,
      merchantNormalized: row.merchant_normalized ?? null,
      merchant: row.merchant ?? null,
      bankName: row.bank_name ?? null,
      categoryHint: row.category ?? null,
      source: row.source ?? 'sms',
      rawBody: row.raw_body ?? '',
      sender: row.sender ?? null,
      last4: row.account_last4 ?? null,
      counterpartyLast4: row.counterparty_last4 ?? null,
      receivedAtIso,
      // A day that came from the arrival fallback is not the capture day: the phone's clock is not what dated the row.
      occurredAtIso: row.booked_day && dayDiffersFromCapture(row.booked_day, receivedAtIso, timeZone) ? new Date().toISOString() : undefined,
      logId: row.id,
      // Carried so the direction-guard oracle can attribute a wrong `kind` back to the template
      // that produced it on this path too — a defect is no less real for being user-confirmed.
      matchedTemplateId: row.matched_template_id ?? null,
      referenceHash: row.reference_hash ?? null,
      deviceId: row.device_id ?? null,
      counterpartyHash: row.counterparty_hash ?? null,
      counterpartyIsSelf: row.counterparty_is_self ?? null,
      smsFlags: smsFlags.length ? smsFlags : undefined,
      // The user confirmed this row, so its kind is no longer only a model's assertion.
      kindSource: 'code' as const,
    }
    const tx = answered
      ? await bookAnswer(smsRow, answered)
      : await createSmsTransaction(service, smsRow, { exchangeRates: DEFAULT_MARKET_RATES, userConfirmed: true, cardDebtId: parsed.data.cardDebtId })
    if (tx.error === 'bad_source' || tx.error === 'no_card' || tx.error === 'no_cash') return fail(tx.error, 422)

    const { expenseId, incomeId, debtPaymentId } = tx
    const postedSomething = !!(expenseId || incomeId || debtPaymentId)
    posted = postedSomething
    const intentionalNoPost = tx.outcome === 'transfer_paired'

    // Insert failed — leave the row recoverable (add_failed, still awaiting) and
    // surface the failure rather than swallowing it.
    if (tx.error || (!postedSomething && !intentionalNoPost)) {
      console.error('[sms/confirm] insert failed', tx.error)
      return fail('insert_failed', 500)
    }

    // Manually rescued by the user — mark 'tapped' (a warning state in admin) so
    // the tech team can see auto-add needed human intervention.
    const { data: finalRows, error: finalErr } = await service
      .from('sms_parse_log')
      .update({
        status: 'tapped',
        failure_code: null,
        category: tx.category ?? row.category,
        // Applied kind, like the category — sms_try_pair matches siblings on it, so a
        // confirmed leg must carry its reclassified kind to stay pairable.
        kind: tx.kind ?? row.kind,
        expense_id: expenseId,
        income_id: incomeId,
        debt_payment_id: debtPaymentId,
      })
      .eq('id', row.id)
      .neq('status', 'undone')
      .select('id')
    // The transaction is already posted; the claim stays released so a retry cannot post it twice.
    if (finalErr) console.error('[sms/confirm] log link update failed', { message: finalErr.message, code: finalErr.code })
    else if (!finalRows?.length) {
      // An undo ran while this booking was in flight and already marked the message undone: what was just booked goes
      // with it, under the undo's own lock, so a debt payment or a pair made in that window is reversed too.
      const { error: discardErr } = await service.rpc('sms_discard_after_confirm', { p_user_id: userId, p_log_id: row.id })
      if (discardErr) {
        console.error('[sms/confirm] reversal after undo failed', { message: discardErr.message, code: discardErr.code })
        const now = new Date().toISOString()
        if (expenseId) await service.from('expenses').update({ deleted_at: now }).eq('id', expenseId).eq('user_id', userId)
        if (incomeId) await service.from('income_events').update({ deleted_at: now }).eq('id', incomeId).eq('user_id', userId)
      }
      return NextResponse.json({ ok: false, reason: 'undone' }, { status: 409 })
    }

    return NextResponse.json({
      ok: true,
      expenseId,
      incomeId,
      isIncome: incomeId !== null,
    })
  } catch (e) {
    console.error('[sms/confirm] unhandled exception', e)
    // Once posted, releasing the claim would let a retry post it a second time.
    if (posted) return NextResponse.json({ ok: false, reason: 'confirm_exception' }, { status: 500 })
    return fail('confirm_exception', 500)
  }
}
