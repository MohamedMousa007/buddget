import { createClient } from '@/lib/supabase/client'
import { checkThisDevice, type DeviceTrust } from '@/lib/auth/deviceTrust'
import { useSecondFactorGate } from '@/lib/auth/secondFactorGate'

const CLEARED_KEY = 'buddget-2fa-cleared'

type Status = { mode?: string; twoFactor?: boolean; verified?: boolean }
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

/** The Auth session id inside an access token (JWT `session_id`); null when it cannot be read. */
export function sessionIdOf(accessToken: string | null | undefined): string | null {
  try {
    const payload = accessToken?.split('.')[1]
    if (!payload) return null
    const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { session_id?: unknown }
    return typeof claims.session_id === 'string' ? claims.session_id : null
  } catch {
    return null
  }
}

const defaults = {
  status: async () => {
    const { data, error } = await createClient().rpc('second_factor_status')
    return { data: data as Status | null, error }
  },
  device: (): Promise<DeviceTrust> => checkThisDevice(),
  storage: (typeof window === 'undefined' ? null : window.localStorage) as Storage | null,
}

/**
 * Runs once per session before any of the app renders: either the session is cleared (the app may mount) or the gate
 * opens and the code screen takes the whole screen. The answer comes from the server (second_factor_status, exempt from
 * the PostgREST gate); the only thing kept locally is the id of a session the server already cleared, so a verified
 * session opens at once and offline. A new sign-in is a new session id, so it is always asked.
 *
 * ponytail: if the status cannot be read (offline, outage) the app opens. A session that never passed the code was never
 * sent any data (the server refuses it), so there is nothing of the account on the device to show, and the first
 * refused request raises the gate. Users outside an `only_users` rollout list are not distinguished: the list is empty.
 */
export async function runSecondFactorBootCheck(
  sessionId: string,
  deps: { status?: () => Promise<{ data: Status | null; error: unknown }>; device?: () => Promise<DeviceTrust>; storage?: Storage | null } = {},
): Promise<void> {
  const { status = defaults.status, device = defaults.device, storage = defaults.storage } = deps
  const gate = useSecondFactorGate.getState()
  const clear = () => {
    try {
      storage?.setItem(CLEARED_KEY, sessionId)
    } catch {
      /* storage full or blocked: the next launch asks the server again */
    }
    gate.markChecked(sessionId)
  }

  if (storage?.getItem(CLEARED_KEY) === sessionId) return gate.markChecked(sessionId)

  const { data, error } = await status().catch((e: unknown) => ({ data: null, error: e }))
  if (error || !data) return gate.markChecked(sessionId)

  const owesCode = data.mode === 'enforce' && data.twoFactor === true && data.verified !== true
  if (!owesCode || (await device()) === 'trusted') return clear()

  gate.demand()
  gate.markChecked(sessionId)
}
