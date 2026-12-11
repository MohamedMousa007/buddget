import 'server-only'
import { createServiceRoleClient } from '@/lib/supabase/service'

/** The ticket only when it belongs to the caller; any other number answers as if it did not exist. */
export async function ownTicket(uid: string, raw: string) {
  const number = Number(raw)
  if (!Number.isInteger(number) || number <= 0) return null
  const { data } = await createServiceRoleClient()
    .from('support_tickets')
    .select('id, number, subject, status, kind, created_at, updated_at, last_message_at, last_message_from, user_last_read_at, csat_rating, reopen_count')
    .eq('number', number)
    .eq('user_id', uid)
    .maybeSingle()
  return data
}
