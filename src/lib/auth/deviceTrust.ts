import { apiFetchAuth } from '@/lib/apiBase'
import { fetchWithRetry } from '@/lib/auth/signInTimeout'
import { useSecondFactorGate } from '@/lib/auth/secondFactorGate'

/**
 * Email 2-step on a new device has ONE owner: SecondFactorGate. A sign-in flow never signs out or emails a code itself;
 * it reports what the server says about this device and the gate does the rest. The password session stays: the server
 * refuses its data (PostgREST migration 0208, /api apiSecondFactor) until the step passes.
 */
export type DeviceTrust = 'trusted' | 'required' | 'unknown'

type Body = { required?: boolean; deviceSecret?: string }

const rememberSecret = async (body: Body) => (await import('@/lib/native/deviceSecret')).rememberDeviceSecret(body)

/** Asks the server whether this device may skip the code. A trusted answer also marks the session verified server-side. */
export async function checkThisDevice(
  post: () => Promise<Response> = () => apiFetchAuth('/api/auth/device/check', { method: 'POST' }),
  remember: (body: Body) => Promise<void> = rememberSecret,
): Promise<DeviceTrust> {
  try {
    const res = await fetchWithRetry(post)
    if (!res.ok) return 'unknown'
    const body = (await res.json()) as Body
    if (body.required === true) return 'required'
    await remember(body)
    return 'trusted'
  } catch {
    return 'unknown'
  }
}

/** Hands the answer to the gate. Unknown changes nothing: if 2-step applies, the server's refusal raises the gate. */
export function applyDeviceTrust(trust: DeviceTrust): void {
  const gate = useSecondFactorGate.getState()
  if (trust === 'required') gate.demand()
  else if (trust === 'trusted') gate.resolve()
}

/** Remembers this device after the code passed, so its next sign-in skips the code. Best effort. */
export async function trustThisDevice(
  post: () => Promise<Response> = () => apiFetchAuth('/api/auth/device/trust', { method: 'POST' }),
  remember: (body: Body) => Promise<void> = rememberSecret,
): Promise<void> {
  try {
    const res = await post()
    if (res.ok) await remember(((await res.json().catch(() => null)) ?? {}) as Body)
  } catch {
    /* the code passed; only the remember-me for next time is lost */
  }
}

/**
 * Opens the challenge: a device the server already trusts (a sync that raced ahead of sign-in's check) closes the gate
 * with no email; otherwise exactly one code is sent.
 */
export async function startChallenge(deps: {
  check: () => Promise<DeviceTrust>
  send: () => Promise<{ error: unknown }>
}): Promise<'trusted' | 'sent' | 'send_failed'> {
  if ((await deps.check()) === 'trusted') return 'trusted'
  const { error } = await deps.send()
  return error ? 'send_failed' : 'sent'
}
