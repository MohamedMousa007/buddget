import type { ServiceClient } from '@/lib/supabase/service'
import { randomToken, sha256Hex } from './crypto'

/**
 * "Remember this device for 30 days" on the portal's emailed-code step. Only the token's SHA-256 is stored; the token
 * lives in an HttpOnly cookie that `__Host-` pins to this origin. It never replaces the password: a matching, unexpired
 * row for the same admin only waives the emailed code. Every lookup is bound to the admin the password just proved.
 */
export const TRUSTED_DEVICE_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-bdg_admin_trust' : 'bdg_admin_trust'
export const TRUSTED_DEVICE_MS = 30 * 24 * 60 * 60 * 1000

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export function readTrustedDeviceToken(req: Request): string | null {
  const cookie = req.headers.get('cookie') ?? ''
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === TRUSTED_DEVICE_COOKIE) return rest.join('=') || null
  }
  return null
}

export function trustedDeviceCookie(token: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${TRUSTED_DEVICE_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${TRUSTED_DEVICE_MS / 1000}${secure}`
}

/** Mints a fresh 256-bit token for this admin and returns the Set-Cookie value. */
export async function rememberDevice(service: ServiceClient, userId: string, userAgent: string | null): Promise<string> {
  const token = randomToken(32)
  const { error } = await service.from('admin_trusted_devices').insert({
    user_id: userId,
    token_hash: sha256Hex(token),
    label: userAgent?.slice(0, 300) ?? null,
    expires_at: new Date(Date.now() + TRUSTED_DEVICE_MS).toISOString(),
  })
  if (error) throw new Error(`Could not remember device: ${error.message}`)
  return trustedDeviceCookie(token)
}

/** The row id when the cookie names a live trusted device of this admin, else null. Purges this admin's expired rows. */
export async function findTrustedDevice(service: ServiceClient, userId: string, token: string | null): Promise<string | null> {
  const now = new Date().toISOString()
  await service.from('admin_trusted_devices').delete().eq('user_id', userId).lt('expires_at', now)
  if (!token || !TOKEN_RE.test(token)) return null
  const { data } = await service
    .from('admin_trusted_devices')
    .select('id')
    .eq('token_hash', sha256Hex(token))
    .eq('user_id', userId)
    .gt('expires_at', now)
    .maybeSingle()
  return data?.id ?? null
}

export async function touchTrustedDevice(service: ServiceClient, id: string): Promise<void> {
  await service.from('admin_trusted_devices').update({ last_used_at: new Date().toISOString() }).eq('id', id)
}

export async function revokeTrustedDevices(service: ServiceClient, userId: string): Promise<void> {
  await service.from('admin_trusted_devices').delete().eq('user_id', userId)
}

export async function revokeTrustedDevice(service: ServiceClient, userId: string, id: string): Promise<boolean> {
  const { data } = await service.from('admin_trusted_devices').delete().eq('id', id).eq('user_id', userId).select('id')
  return (data?.length ?? 0) > 0
}

export interface TrustedDeviceView { id: string; label: string | null; created_at: string; expires_at: string; last_used_at: string | null; current: boolean }

export async function listTrustedDevices(service: ServiceClient, userId: string, currentToken: string | null): Promise<TrustedDeviceView[]> {
  const { data } = await service
    .from('admin_trusted_devices')
    .select('id, token_hash, label, created_at, expires_at, last_used_at')
    .eq('user_id', userId)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(50)
  const currentHash = currentToken ? sha256Hex(currentToken) : null
  return (data ?? []).map(({ token_hash, ...d }) => ({ ...d, current: token_hash === currentHash }))
}
