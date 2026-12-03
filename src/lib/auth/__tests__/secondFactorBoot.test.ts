import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runSecondFactorBootCheck, sessionIdOf } from '@/lib/auth/secondFactorBoot'
import { useSecondFactorGate } from '@/lib/auth/secondFactorGate'

const token = (claims: object) => `h.${btoa(JSON.stringify(claims)).replace(/=+$/, '')}.s`

function memoryStore() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

const status = (data: object | null, error: unknown = null) => vi.fn(async () => ({ data, error }))

beforeEach(() => useSecondFactorGate.setState({ open: false, checked: null }))

describe('sessionIdOf', () => {
  it('reads session_id from the access token', () => {
    expect(sessionIdOf(token({ session_id: 's1', sub: 'u1' }))).toBe('s1')
  })
  it('is null for a missing or unreadable token', () => {
    expect(sessionIdOf(undefined)).toBeNull()
    expect(sessionIdOf('not-a-jwt')).toBeNull()
  })
})

describe('runSecondFactorBootCheck', () => {
  it('a password-only session that owes the code opens the gate before anything renders', async () => {
    const device = vi.fn(async () => 'required' as const)
    await runSecondFactorBootCheck('s1', { status: status({ mode: 'enforce', twoFactor: true, verified: false }), device, storage: memoryStore() })
    expect(useSecondFactorGate.getState()).toMatchObject({ open: true, checked: 's1' })
  })

  it('a trusted device clears the session without the code and remembers it', async () => {
    const storage = memoryStore()
    await runSecondFactorBootCheck('s1', { status: status({ mode: 'enforce', twoFactor: true, verified: false }), device: async () => 'trusted', storage })
    expect(useSecondFactorGate.getState()).toMatchObject({ open: false, checked: 's1' })
    expect(storage.getItem('buddget-2fa-cleared')).toBe('s1')
  })

  it('a verified session, or a user without 2-step, opens the app and is remembered', async () => {
    const storage = memoryStore()
    const device = vi.fn()
    await runSecondFactorBootCheck('s1', { status: status({ mode: 'enforce', twoFactor: false, verified: false }), device, storage })
    expect(useSecondFactorGate.getState()).toMatchObject({ open: false, checked: 's1' })
    expect(device).not.toHaveBeenCalled()
    expect(storage.getItem('buddget-2fa-cleared')).toBe('s1')
  })

  it('a session the server already cleared opens at once, without a network call (offline cold start)', async () => {
    const storage = memoryStore()
    storage.setItem('buddget-2fa-cleared', 's1')
    const s = status(null)
    await runSecondFactorBootCheck('s1', { status: s, device: vi.fn(), storage })
    expect(s).not.toHaveBeenCalled()
    expect(useSecondFactorGate.getState()).toMatchObject({ open: false, checked: 's1' })
  })

  it('a new session never inherits the cleared mark of an earlier one', async () => {
    const storage = memoryStore()
    storage.setItem('buddget-2fa-cleared', 'old')
    await runSecondFactorBootCheck('s2', { status: status({ mode: 'enforce', twoFactor: true, verified: false }), device: async () => 'required', storage })
    expect(useSecondFactorGate.getState()).toMatchObject({ open: true, checked: 's2' })
  })

  it('when the status cannot be read the app opens and the server keeps refusing data until the code', async () => {
    const storage = memoryStore()
    await runSecondFactorBootCheck('s1', { status: status(null, { message: 'offline' }), device: vi.fn(), storage })
    expect(useSecondFactorGate.getState()).toMatchObject({ open: false, checked: 's1' })
    expect(storage.getItem('buddget-2fa-cleared')).toBeNull()
  })
})
