import { NextResponse } from 'next/server'
import { z } from 'zod'
import { gateOutdatedClient } from '@/lib/server/clientGate'
import { resolveRouteIdentity } from '@/lib/supabase/resolveRouteUser'
import { DEVICE_ID_HEADER } from '@/lib/auth/deviceIdConstants'
import { DEVICE_ID_PATTERN } from '@/lib/auth/resolveDeviceId'
import { INSTALL_KEY_PATTERN, upsertSelf } from '@/lib/server/devices/registry'
import { createServiceRoleClient } from '@/lib/supabase/service'

const selfSchema = z.object({
  platform: z.enum(['ios', 'android', 'web']),
  model: z.string().max(200).nullish(),
  appVersion: z.string().max(50).nullish(),
  collects: z.boolean().optional(),
  collectsSms: z.boolean().optional(),
  pushPermission: z.enum(['granted', 'denied']).nullish(),
  installKey: z.string().regex(INSTALL_KEY_PATTERN).nullish(),
  smsQueue: z.object({
    pending: z.number().int().min(0).max(100_000),
    // iOS builds up to 162 send "" for an empty queue. Written as-is, Postgres refused the whole update (timestamptz), so
    // no iPhone queue report was saved unless an SMS was waiting at that moment (BUD-129). Anything that is not a date is null.
    oldestAt: z.string().max(40).nullable().transform((v) => (v && Number.isFinite(Date.parse(v)) ? v : null)),
    lastResult: z.string().max(60).nullable().transform((v) => v || null),
    evicted: z.number().int().min(0).max(1_000_000).optional(),
    // Who the queued SMS belong to (BUD-129, migration 0409). Only the signed-in account's SMS can be sent from here.
    own: z.number().int().min(0).max(100_000).optional(),
    other: z.number().int().min(0).max(100_000).optional(),
    unowned: z.number().int().min(0).max(100_000).optional(),
    // iPhone background run's own result and time (BUD-128); absent on Android and older builds.
    bgResult: z.string().max(60).nullish().transform((v) => v || null),
    bgAt: z.string().max(40).nullish().transform((v) => (v && Number.isFinite(Date.parse(v)) ? v : null)),
  }).optional(),
})

async function caller(request: Request) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return { res: outdated }
  const identity = await resolveRouteIdentity(request)
  if (!identity) return { res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const deviceId = request.headers.get(DEVICE_ID_HEADER)?.trim().slice(0, 100) || null
  return { userId: identity.id, deviceId, sessionId: identity.sessionId }
}

/** The account's devices: who is main, who is told about things, and when each last captured a bank text. */
export async function GET(request: Request) {
  const c = await caller(request)
  if ('res' in c) return c.res
  const service = createServiceRoleClient()
  const { data: rows } = await service.from('user_devices').select('*').eq('user_id', c.userId).is('revoked_at', null).order('last_seen_at', { ascending: false })
  const me = rows?.find((d) => d.device_id === c.deviceId)
  // A phone that has delivered nothing yet: does it hold a token bound to it? Without one its SMS arrive with no device id
  // (a token from before tokens were device-bound), so the app may show the account-level reading instead (BDG-008).
  const boundToken = me && !me.first_sms_at && !me.last_sms_at
    ? Boolean((await service.from('sms_ingest_tokens').select('id').eq('user_id', c.userId).eq('device_id', me.device_id).eq('is_active', true).limit(1).maybeSingle()).data)
    : true
  return NextResponse.json({
    thisDeviceId: c.deviceId,
    // This phone's own SMS facts whatever its role (BDG-008): `lastSmsAt` below is blanked for a phone that does not collect.
    thisDeviceSms: me ? { firstAt: me.first_sms_at, lastAt: me.last_sms_at, boundToken } : null,
    devices: (rows ?? []).map((d) => ({
      deviceId: d.device_id, name: d.name ?? d.model ?? d.platform, platform: d.platform, appVersion: d.app_version, lastSeenAt: d.last_seen_at,
      collectsSms: d.collects_sms, isMain: d.is_main, notify: d.notify, pushPermission: d.push_permission, lastSmsAt: d.collects_sms ? d.last_sms_at : null,
    })),
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}

const APP_VERSION_PATTERN = /^[0-9A-Za-z.+-]{1,50}$/

function headerAppVersion(request: Request): string | null {
  const v = request.headers.get('x-app-version')?.trim()
  return v && APP_VERSION_PATTERN.test(v) ? v : null
}

async function report(request: Request) {
  const c = await caller(request)
  if ('res' in c) return { res: c.res }
  if (!c.deviceId || !DEVICE_ID_PATTERN.test(c.deviceId)) return { res: NextResponse.json({ error: 'Missing device id' }, { status: 400 }) }
  const parsed = selfSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return { res: NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  const { pushPermission, ...self } = parsed.data
  // No build sends appVersion in the body; every native request carries it in x-app-version (clientInfo.ts), so app_version was always null (BUD-129).
  const appVersion = self.appVersion ?? headerAppVersion(request)
  const result = await upsertSelf(createServiceRoleClient(), c.userId, c.deviceId, { ...self, ...(appVersion ? { appVersion } : {}), sessionId: c.sessionId, ...(pushPermission !== undefined ? { pushPermission } : {}) })
  return { result }
}

/** Heartbeat: this phone says hello (on open, and every few hours). `revoked` tells a removed phone to sign out. */
export async function POST(request: Request) {
  const r = await report(request)
  if ('res' in r) return r.res
  if (r.result.revoked) return NextResponse.json({ revoked: true })
  const d = r.result.device
  return NextResponse.json({ revoked: false, collectsSms: d?.collects_sms ?? false })
}

/** This phone sets its own SMS role. */
export async function PATCH(request: Request) {
  const r = await report(request)
  if ('res' in r) return r.res
  if (r.result.revoked) return NextResponse.json({ revoked: true })
  return NextResponse.json({ revoked: false, collectsSms: r.result.device?.collects_sms ?? false })
}
