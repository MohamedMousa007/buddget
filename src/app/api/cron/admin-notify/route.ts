/**
 * GET|POST /api/cron/admin-notify  (called by pg_cron `admin_notify_tick()` only when a reminder or a digest is due)
 *
 * Sends admin to-do pushes and emails (see `dispatchAdminNotifications`). `?digest=1` also flushes the hourly digest.
 * Does nothing while `platform_settings.admin_notify_enabled` is off. Auth: `Authorization: Bearer ${CRON_SECRET}`.
 */
import { NextResponse } from 'next/server'
import { isAuthorizedCron } from '@/lib/server/cronAuth'
import { dispatchAdminNotifications } from '@/lib/server/admin/notifyDispatch'
import { createServiceRoleClient } from '@/lib/supabase/service'

export const maxDuration = 60

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const digest = new URL(req.url).searchParams.get('digest') === '1'
  const result = await dispatchAdminNotifications(createServiceRoleClient(), { digest })
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
}

export const POST = GET
