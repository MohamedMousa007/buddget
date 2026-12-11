import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 55a0857e: a failed OAuth return (?error=oauth|auth) now shows its message in the render the URL brings it, instead of
// from an effect; the effect only strips the parameters. Driven through the hook runner (no DOM in this repo).
vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const nav = vi.hoisted(() => ({ query: '', replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
  usePathname: () => '/start',
  useSearchParams: () => new URLSearchParams(nav.query),
}))
vi.mock('@/lib/i18n', async () => {
  const { en } = await import('@/lib/i18n/dictionaries/en')
  return { useT: () => en, useLocale: () => ({ locale: 'en', dir: 'ltr', setLocale: () => {} }) }
})
vi.mock('@/components/auth/auth-context', () => ({
  useAuth: () => ({ pendingNext: null, setPendingNext: () => {}, closeAuthModal: () => {}, authModalMessage: null, authModalInitialStep: null }),
}))
vi.mock('@/lib/supabase/env', () => ({ isSupabaseConfigured: () => false }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => null }))
vi.mock('@/lib/ui/scrollLock', () => ({ lockScroll: () => () => {} }))

import { cleanupLite, renderLite } from '@/hooks/__tests__/liteReact'
import { en } from '@/lib/i18n/dictionaries/en'
import { useAuthModal } from '@/hooks/useAuthModal'

beforeEach(() => {
  nav.query = ''
  nav.replace.mockReset()
  vi.stubGlobal('window', { setInterval, clearInterval, addEventListener: () => {}, removeEventListener: () => {} })
})
afterEach(() => {
  cleanupLite()
  vi.unstubAllGlobals()
})

describe('coming back from a failed Google or Apple sign-in', () => {
  it('shows why on the first render, on the email step of the form', () => {
    nav.query = 'error=oauth&reason=cancelled'
    const h = renderLite(() => useAuthModal())
    expect(h.result.current.error).toBe(en.auth.oauthCancelled)
    expect(h.result.current.step).toBe('form')
    expect(h.result.current.emailStep).toBe('collect')
  })

  it('strips error and reason from the address once, keeping the other parameters', () => {
    nav.query = 'next=%2Fgoals&error=auth&reason=exchange_failed'
    const h = renderLite(() => useAuthModal())
    expect(h.result.current.error).toContain(en.auth.oauthFailed)
    expect(nav.replace).toHaveBeenCalledTimes(1)
    expect(nav.replace).toHaveBeenCalledWith('/start?next=%2Fgoals')
    h.act(() => h.result.current.setEmail('someone@example.test'))
    expect(nav.replace).toHaveBeenCalledTimes(1)
  })

  it('a message the person dismissed does not come back while the old address is still showing', () => {
    nav.query = 'error=oauth&reason=cancelled'
    const h = renderLite(() => useAuthModal())
    h.act(() => h.result.current.setError(''))
    h.act(() => h.result.current.setEmail('someone@example.test'))
    expect(h.result.current.error).toBe('')
    expect(h.result.current.emailStep).toBe('collect')
  })

  it('without an OAuth error in the address nothing is shown and the address is left alone', () => {
    nav.query = 'next=%2Fgoals&error=other'
    const h = renderLite(() => useAuthModal())
    expect(h.result.current.error).toBe('')
    expect(nav.replace).not.toHaveBeenCalled()
  })
})
