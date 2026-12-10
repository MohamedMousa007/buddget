import { bad, guardSignIn, json, readJson } from '@/lib/server/admin/guard'
import { allowAttempt } from '@/lib/server/admin/credentials'
import { hashPassword, passwordProblem } from '@/lib/server/admin/crypto'
import { verifyEmailCode } from '@/lib/server/admin/emailCode'
import { createAdminSession, revokeAllAdminSessions, sessionCookie } from '@/lib/server/admin/session'
import { revokeTrustedDevices } from '@/lib/server/admin/trustedDevice'

const RESET_WINDOW_MS = 15 * 60 * 1000
const RESET_CODE_ERROR = 'That code did not match or has expired. Request a new one.'

/**
 * Forgot password, step 2: the emailed code plus a new admin password. Same trust as first-time setup (the staff
 * mailbox). Open for 15 minutes after the request, single-use (the stamp is cleared in the write that sets the
 * password), and every failure looks the same. Success signs out every other admin session, unlinks biometric
 * devices and forgets remembered devices, then opens the portal.
 */
export async function POST(req: Request) {
  const body = await readJson<{ email?: string; code?: string; password?: string }>(req)
  if (typeof body?.email !== 'string' || typeof body.code !== 'string' || typeof body.password !== 'string') return bad('Enter the code and choose a password.')
  const problem = passwordProblem(body.password)
  if (problem) return bad(problem)

  const g = await guardSignIn(req, { email: body.email })
  if (!g.ok) return g.res.status === 401 ? bad(RESET_CODE_ERROR, 401) : g.res
  const { ctx } = g
  const userId = ctx.user.id
  const openSince = () => new Date(Date.now() - RESET_WINDOW_MS).toISOString()

  const { data: open } = await ctx.service.from('admin_credentials').select('user_id').eq('user_id', userId).not('setup_completed_at', 'is', null).gt('reset_requested_at', openSince()).maybeSingle()
  if (!open || !ctx.user.email) return bad(RESET_CODE_ERROR, 401)
  // A per-account limit answers like a wrong code, so it says nothing about whether the account exists.
  if (!(await allowAttempt(ctx.service, `admin-reset-confirm:${userId}`, 900, 10))) return bad(RESET_CODE_ERROR, 401)
  if (!(await verifyEmailCode(ctx.user.email, body.code, userId))) return bad(RESET_CODE_ERROR, 401)

  const now = new Date().toISOString()
  const { data: written, error } = await ctx.service
    .from('admin_credentials')
    .update({ password_hash: await hashPassword(body.password), reset_requested_at: null, failed_attempts: 0, locked_until: null, password_changed_at: now })
    .eq('user_id', userId)
    .gt('reset_requested_at', openSince())
    .select('user_id')
  if (error) {
    console.error('[admin/reset] update failed', error.message)
    return bad('Could not reset the password. Try again.', 500)
  }
  if (!written?.length) return bad(RESET_CODE_ERROR, 401)

  await revokeAllAdminSessions(ctx.service, userId)
  await ctx.service.from('admin_biometric_devices').delete().eq('user_id', userId)
  await revokeTrustedDevices(ctx.service, userId)
  await ctx.service.from('admin_staff').update({ last_login_at: now }).eq('id', ctx.staff.id)
  const session = await createAdminSession(ctx.service, { userId, method: 'password_email', ip: ctx.ip, userAgent: ctx.userAgent })
  await ctx.audit('auth.password_reset')
  return json({ token: session.token, expiresAt: session.expiresAt }, { headers: { 'Set-Cookie': sessionCookie(session.token, session.expiresAt) } })
}
