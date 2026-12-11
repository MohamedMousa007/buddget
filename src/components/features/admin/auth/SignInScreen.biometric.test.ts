import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 55a0857e: the portal's biometric prompt moved from an effect on `canBiometric` + `biometric` (which re-ran whenever the
// parent passed a new callback) into the support check itself, through useEffectEvent. Driven through the hook runner.
vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const bio = vi.hoisted(() => ({ supported: vi.fn<() => Promise<boolean>>(), read: vi.fn<() => Promise<string | null>>() }))
vi.mock('@/lib/native/adminBiometric', () => ({ adminBiometricSupported: bio.supported, readAdminSecretWithBiometric: bio.read }))
const api = vi.hoisted(() => ({ post: vi.fn(), token: vi.fn() }))
vi.mock('../adminClient', () => ({
  adminPost: api.post,
  setAdminToken: api.token,
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.'),
}))
vi.mock('@/lib/apiBase', () => ({ appOrigin: () => 'https://app.example.test', usesRemoteApi: () => true }))
vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en', dir: 'ltr', setLocale: () => {} }) }))

import { cleanupLite, hooks, renderLite } from '@/hooks/__tests__/liteReact'
import { SignInScreen } from './SignInScreen'

type Props = Parameters<typeof SignInScreen>[0]
const flush = () => new Promise<void>((r) => setTimeout(r, 0))

function mount(over: Partial<Props> = {}) {
  const first: Props = { biometricEnrolled: true, onSignedIn: vi.fn(), onSetup: vi.fn(), onForgot: vi.fn(), ...over }
  let setProps!: (p: Props) => void
  let current = first
  const view = renderLite(() => {
    const [p, set] = hooks.useState(first)
    setProps = set
    current = p
    return SignInScreen(p)
  })
  return { view, get props() { return current }, set: (next: Partial<Props>) => view.act(() => setProps({ ...current, ...next })) }
}

beforeEach(() => {
  bio.supported.mockReset().mockResolvedValue(true)
  bio.read.mockReset().mockResolvedValue('device-secret')
  api.post.mockReset().mockResolvedValue({ token: 'tok', expiresAt: '2026-12-11T12:00:00Z' })
  api.token.mockReset()
})
afterEach(() => cleanupLite())

describe('admin sign-in with biometrics on an enrolled phone', () => {
  it('asks once as soon as the device says biometrics work, then signs in with the stored secret', async () => {
    const s = mount()
    await s.view.actAsync(flush)
    expect(bio.read).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('/api/admin/auth/biometric', { secret: 'device-secret' })
    expect(api.token).toHaveBeenCalledWith('tok')
    expect(s.props.onSignedIn).toHaveBeenCalledTimes(1)
  })

  it('a new callback from the parent does not ask again (the old effect re-prompted on every new onSignedIn)', async () => {
    bio.read.mockResolvedValue(null)
    const s = mount()
    await s.view.actAsync(flush)
    s.set({ onSignedIn: vi.fn() })
    s.set({ onSignedIn: vi.fn(), onSetup: vi.fn() })
    await s.view.actAsync(flush)
    expect(bio.read).toHaveBeenCalledTimes(1)
  })

  it('not enrolled, or no biometrics on the device: no prompt', async () => {
    mount({ biometricEnrolled: false })
    bio.supported.mockResolvedValueOnce(false)
    const s2 = mount()
    await s2.view.actAsync(flush)
    expect(bio.read).not.toHaveBeenCalled()
  })

  it('enrolling while the screen is open checks again and asks then', async () => {
    const s = mount({ biometricEnrolled: false })
    await s.view.actAsync(flush)
    expect(bio.read).not.toHaveBeenCalled()
    s.set({ biometricEnrolled: true })
    await s.view.actAsync(flush)
    expect(bio.read).toHaveBeenCalledTimes(1)
  })
})
