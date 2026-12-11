import 'server-only'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { getFirebaseAdmin } from '@/lib/server/firebaseAdmin'
import { maskPush } from '@/lib/privacy/pushMask'
import type { PrivacySettings } from '@/lib/store/types'
import { capCollapseKey, isDeadTokenCode, safeData } from '@/lib/server/pushPayload'
import { allDeviceTargets, pushTargets, type DevicePrefs } from '@/lib/devices/policy'

export const PUSH_NOT_CONFIGURED = 'FIREBASE_SERVICE_ACCOUNT_JSON not configured'

export interface SendNativePushArgs {
  userId: string
  title: string
  body: string
  data?: Record<string, string>
  collapseKey?: string
  /** A test from one phone: goes to that phone alone, whatever its notification setting, so the button always answers. */
  onlyDeviceId?: string | null
  /** `all_devices`: every phone the person is signed in on (admin alerts). Default: `pushTargets`. */
  audience?: 'targets' | 'all_devices'
  /** `admin`: fixed template text with no user data, so the user's own lock-screen masking does not apply. */
  kind?: 'user' | 'admin'
}

export interface SendNativePushResult {
  ok: boolean
  sent?: number
  failed?: number
  error?: string
}

/**
 * Fans out a push notification to the phones that should hear it (see `pushTargets`: the main phone and any phone the
 * user switched on; never a removed phone or one that is switched off). Dead tokens (UNREGISTERED / INVALID_REGISTRATION_TOKEN; never INVALID_ARGUMENT, which a bad payload also raises) are deleted in the same pass
 * so the table stays clean. Returns counts; never throws.
 */
export async function sendNativePush(args: SendNativePushArgs): Promise<SendNativePushResult> {
  const fa = getFirebaseAdmin()
  if (!fa) {
    return { ok: false, error: PUSH_NOT_CONFIGURED }
  }

  const service = createServiceRoleClient()
  const [{ data: rows, error }, devsRes, { data: prefs, error: prefsError }] = await Promise.all([
    service.from('push_tokens').select('token, platform, device_id').eq('user_id', args.userId),
    args.onlyDeviceId
      ? Promise.resolve({ data: null })
      : service.from('user_devices').select('device_id, is_main, notify, push_permission, revoked_at').eq('user_id', args.userId),
    service.from('user_settings').select('privacy, language').eq('user_id', args.userId).maybeSingle(),
  ])

  if (error) {
    console.error('[sendNativePush] fetch tokens failed', error)
    return { ok: false, error: 'Failed to load tokens' }
  }

  if (!rows || rows.length === 0) {
    return { ok: true, sent: 0, failed: 0 }
  }

  let targets = rows
  if (args.onlyDeviceId) {
    targets = rows.filter((r) => r.device_id === args.onlyDeviceId)
  } else {
    const devices = new Map<string, DevicePrefs>((devsRes.data ?? []).map((d) => [d.device_id, d]))
    targets = args.audience === 'all_devices' ? allDeviceTargets(rows, devices) : pushTargets(rows, devices)
  }
  if (targets.length === 0) return { ok: true, sent: 0, failed: 0 }
  const tokens = targets.map((r) => r.token)
  const content = { title: args.title, body: args.body, data: args.data }
  const { title, body, data } = args.kind === 'admin'
    ? content
    : maskPush(content, prefsError ? null : ((prefs?.privacy ?? undefined) as PrivacySettings | undefined), prefs?.language)

  const collapseKey = capCollapseKey(args.collapseKey)
  let sent = 0
  let failed = 0
  const stale: string[] = []

  // firebase-admin sendEachForMulticast (max 500 tokens per call).
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500)
    try {
      const res = await fa.messaging.sendEachForMulticast({
        tokens: batch,
        notification: { title, body },
        data: safeData(data),
        android: {
          priority: 'high',
          collapseKey,
          notification: { sound: 'default', channelId: 'buddget-default' },
        },
        apns: {
          headers: collapseKey ? { 'apns-collapse-id': collapseKey } : undefined,
          payload: {
            aps: { sound: 'default' },
          },
        },
      })

      sent += res.successCount
      failed += res.failureCount

      res.responses.forEach((r, idx) => {
        if (r.success) return
        const code = r.error?.code ?? ''
        if (isDeadTokenCode(code)) stale.push(batch[idx]!)
      })
    } catch (e) {
      console.error('[sendNativePush] batch failed', e)
      failed += batch.length
    }
  }

  if (stale.length > 0) {
    await service
      .from('push_tokens')
      .delete()
      .eq('user_id', args.userId)
      .in('token', stale)
  }

  return { ok: true, sent, failed }
}
