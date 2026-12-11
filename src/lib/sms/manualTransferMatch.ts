/**
 * ui-1210 T-2: a manual Transfer (A -> B) and the receiving bank's credit SMS into B counted the money twice. A credit
 * that is not a salary adopts the one open manual Transfer it matches exactly and books nothing of its own, like a
 * payday marked by hand adopts its salary SMS.
 *
 * Exact only: same amount and currency, the message's account resolves to one registered account (never a provisional
 * one) that is the row's destination or its parent, the row dated from 3 days before the message to 1 day after, not
 * from an SMS itself, and not confirmed by another message. Two or more candidates, or none, book as before.
 *
 * The link is `expenses.matched_sms_log_id` (migration 0396), never `sms_log_id`: forgetting the message must not
 * delete the user's row. A retried message finds the row it already claimed.
 */
import type { ServiceClient } from '@/lib/supabase/service'
import type { Database } from '@/lib/supabase/database.types'
import { parseISO } from 'date-fns'
import { addCalendarDays } from '@/lib/time/calendarDays'
import { toISODate } from '@/lib/utils/paydaySchedule'
import { providerOf, resolveExactPaymentMethod, type SmsRowData } from './createSmsExpense'

export const ADOPT_DAYS_BEFORE = 3
export const ADOPT_DAYS_AFTER = 1

export interface AdoptCandidate {
  id: string
  matched_sms_log_id: string | null
}

/** The row to adopt: the one this message already claimed, else the only open one; null when none or several. */
export function pickAdoptable(candidates: readonly AdoptCandidate[], logId: string): { id: string; claimed: boolean } | null {
  const mine = candidates.find((c) => c.matched_sms_log_id === logId)
  if (mine) return { id: mine.id, claimed: true }
  const open = candidates.filter((c) => c.matched_sms_log_id === null)
  return open.length === 1 ? { id: open[0].id, claimed: false } : null
}

/** The manual Transfer this credit confirms, or null to book the credit as before. */
export async function adoptManualTransfer(service: ServiceClient, row: SmsRowData): Promise<string | null> {
  if (!row.logId || !(row.amount > 0) || !row.currency || row.currencyProvisional) return null
  const account = await resolveExactPaymentMethod(service, row.userId, row.last4, providerOf(row))
  if (!account) return null
  const { data: pm } = await service.from('payment_methods').select('parent_id').eq('id', account).eq('user_id', row.userId).maybeSingle()
  const targets = pm?.parent_id ? [account, pm.parent_id] : [account]
  const day = parseISO(row.day)
  const { data, error } = await service
    .from('expenses')
    .select('id, matched_sms_log_id')
    .eq('user_id', row.userId)
    .is('deleted_at', null)
    .is('sms_log_id', null)
    .eq('category', 'Transfer')
    .in('to_payment_method_id', targets)
    .eq('amount', row.amount)
    .eq('currency', row.currency as Database['public']['Enums']['currency_code'])
    .gte('expense_date', toISODate(addCalendarDays(day, -ADOPT_DAYS_BEFORE)))
    .lte('expense_date', toISODate(addCalendarDays(day, ADOPT_DAYS_AFTER)))
    .limit(10)
  if (error || !Array.isArray(data)) return null
  // Rows another message confirmed are not candidates; the few left are filtered here.
  const pick = pickAdoptable(data.filter((c) => c.matched_sms_log_id === null || c.matched_sms_log_id === row.logId), row.logId)
  if (!pick) return null
  if (pick.claimed) return pick.id
  const { data: claimed } = await service
    .from('expenses')
    .update({ matched_sms_log_id: row.logId })
    .eq('id', pick.id)
    .eq('user_id', row.userId)
    .is('matched_sms_log_id', null)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle()
  return claimed?.id ?? null
}
