import { OWNER_EMAIL } from '@/lib/admin/permissions'

/**
 * TEMPORARY (owner's decision, 2026-11-29): Resend's daily quota ran out, so no admin code could be emailed. Until this
 * moment the owner alone signs in with the admin password, no code; afterwards the code is required again with no
 * deploy. Every such sign-in is audited as `password_only` and gets a 4-hour session. Delete this file once it lapses.
 */
export const OWNER_PASSWORD_ONLY_UNTIL = Date.parse('2026-11-30T15:30:00Z')
export const PASSWORD_ONLY_SESSION_MS = 4 * 60 * 60 * 1000

export function ownerPasswordOnly(email: string | null | undefined, now: number = Date.now()): boolean {
  return now < OWNER_PASSWORD_ONLY_UNTIL && email?.trim().toLowerCase() === OWNER_EMAIL
}
