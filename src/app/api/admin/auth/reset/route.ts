import { after } from 'next/server'
import { bad, guardSignIn, json, readJson, type AdminContext } from '@/lib/server/admin/guard'
import { allowAttempt, loadCredentials } from '@/lib/server/admin/credentials'
import { sendEmailCode } from '@/lib/server/admin/emailCode'

/** At most this many reset emails per staff member per hour, on top of the per-IP sign-in limit in guardSignIn. */
const RESET_REQUESTS_PER_HOUR = 3

async function startReset(ctx: AdminContext): Promise<void> {
  const cred = await loadCredentials(ctx.service, ctx.user.id)
  if (!cred?.setup_completed_at || !ctx.user.email) return
  if (!(await allowAttempt(ctx.service, `admin-reset:${ctx.user.id}`, 3600, RESET_REQUESTS_PER_HOUR))) return
  const { error } = await ctx.service.from('admin_credentials').update({ reset_requested_at: new Date().toISOString() }).eq('user_id', ctx.user.id)
  if (error) {
    console.error('[admin/reset] stamp failed', error.message)
    return
  }
  const sent = await sendEmailCode(ctx.service, ctx.user.email, ctx.user.id)
  await ctx.audit(sent.ok ? 'auth.reset_requested' : 'auth.reset_send_failed')
}

/**
 * Forgot password, step 1: a staff member who has finished setup asks for a code at their staff address. The answer
 * is always the same, and the mail goes out after the response, so neither the reply nor its timing says whether the
 * address is on the team.
 */
export async function POST(req: Request) {
  const body = await readJson<{ email?: string }>(req)
  if (typeof body?.email !== 'string' || !body.email.trim()) return bad('Enter your staff email.')

  const g = await guardSignIn(req, { email: body.email })
  if (!g.ok) return g.res.status === 401 ? json({ ok: true }) : g.res
  const { ctx } = g
  after(() => startReset(ctx).catch((e) => console.error('[admin/reset] failed', e)))
  return json({ ok: true })
}
