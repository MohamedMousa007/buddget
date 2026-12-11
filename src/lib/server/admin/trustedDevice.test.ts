import { afterEach, describe, expect, it, vi } from 'vitest'
import { trustedDeviceTable } from './__tests__/harness/trustedDeviceTable'

vi.mock('server-only', () => ({}))

import { TRUSTED_DEVICE_MS, findTrustedDevice, listTrustedDevices, readTrustedDeviceToken, rememberDevice, revokeTrustedDevice, revokeTrustedDevices } from './trustedDevice'
import { sha256Hex } from './crypto'

const tokenOf = (setCookie: string) => setCookie.split(';')[0]!.split('=').slice(1).join('=')
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

describe('admin trusted device', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

  it('stores only the hash of a random 256-bit token, expiring in 30 days', async () => {
    const t = trustedDeviceTable()
    const token = tokenOf(await rememberDevice(t.service, 'a1', 'UA'))
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(t.rows).toHaveLength(1)
    expect(t.rows[0]!.token_hash).toBe(sha256Hex(token))
    expect(JSON.stringify(t.rows)).not.toContain(token)
    expect(new Date(t.rows[0]!.expires_at).getTime() - Date.now()).toBeGreaterThan(TRUSTED_DEVICE_MS - 5000)
  })

  it('matches only the same admin, unexpired, with the exact token', async () => {
    const t = trustedDeviceTable()
    const token = tokenOf(await rememberDevice(t.service, 'a1', null))
    expect(await findTrustedDevice(t.service, 'a1', token)).toBe(t.rows[0]!.id)
    expect(await findTrustedDevice(t.service, 'a2', token)).toBeNull()
    const tampered = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A')
    expect(await findTrustedDevice(t.service, 'a1', tampered)).toBeNull()
    expect(await findTrustedDevice(t.service, 'a1', 'not-a-token')).toBeNull()
    expect(await findTrustedDevice(t.service, 'a1', null)).toBeNull()
  })

  it('an expired row does not match and is purged for that admin only', async () => {
    const t = trustedDeviceTable()
    const token = tokenOf(await rememberDevice(t.service, 'a1', null))
    await rememberDevice(t.service, 'a2', null)
    t.rows[0]!.expires_at = ago(1000)
    t.rows[1]!.expires_at = ago(1000)
    expect(await findTrustedDevice(t.service, 'a1', token)).toBeNull()
    expect(t.rows.map((r) => r.user_id)).toEqual(['a2'])
  })

  it('revokes one device only for its owner, and all of an admin’s devices', async () => {
    const t = trustedDeviceTable()
    await rememberDevice(t.service, 'a1', null)
    await rememberDevice(t.service, 'a1', null)
    await rememberDevice(t.service, 'a2', null)
    expect(await revokeTrustedDevice(t.service, 'a2', t.rows[0]!.id)).toBe(false)
    expect(await revokeTrustedDevice(t.service, 'a1', t.rows[0]!.id)).toBe(true)
    expect(t.rows).toHaveLength(2)
    await revokeTrustedDevices(t.service, 'a1')
    expect(t.rows.map((r) => r.user_id)).toEqual(['a2'])
  })

  it('lists without the hash and flags the current browser', async () => {
    const t = trustedDeviceTable()
    const token = tokenOf(await rememberDevice(t.service, 'a1', 'UA'))
    await rememberDevice(t.service, 'a1', null)
    const list = await listTrustedDevices(t.service, 'a1', token)
    expect(list).toHaveLength(2)
    expect(list.filter((d) => d.current)).toHaveLength(1)
    expect(JSON.stringify(list)).not.toContain('token_hash')
  })

  it('production cookie: __Host- prefix, HttpOnly, Secure, SameSite=Strict, Path=/, 30-day Max-Age, no Domain', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.resetModules()
    const m = await import('./trustedDevice')
    const set = m.trustedDeviceCookie('tok')
    expect(set.startsWith('__Host-bdg_admin_trust=tok;')).toBe(true)
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', `Max-Age=${30 * 24 * 60 * 60}`]) expect(set).toContain(flag)
    expect(set).not.toMatch(/Domain=/i)
    const req = new Request('https://x', { headers: { cookie: `a=1; __Host-bdg_admin_trust=abc; b=2` } })
    expect(m.readTrustedDeviceToken(req)).toBe('abc')
  })

  it('reads nothing without the cookie', () => {
    expect(readTrustedDeviceToken(new Request('https://x', { headers: { cookie: 'other=1' } }))).toBeNull()
  })
})
