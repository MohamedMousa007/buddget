import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const toast = vi.hoisted(() => vi.fn())
const openAuthModal = vi.hoisted(() => vi.fn())
const session = vi.hoisted(() => ({ current: null as object | null }))

// No DOM here: effects run during the server render so the mount behaviour can be seen.
vi.mock('react', async (actual) => ({ ...(await actual<typeof import('react')>()), useEffect: (fn: () => void) => { fn() } }))
vi.mock('@/components/auth/auth-context', () => ({ useAuth: () => ({ openAuthModal }) }))
vi.mock('@/components/ui/ActionToast', () => ({ useActionToast: () => toast }))
vi.mock('@/lib/i18n', () => ({ useT: () => ({ resetPassword: { successSignedIn: 'updated', successSignInPrompt: 'sign in' } }) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getSession: async () => ({ data: { session: session.current } }) } }) }))

import { PasswordUpdatedNotice } from './PasswordUpdatedNotice'
import { setPasswordUpdatedHint } from './passwordUpdatedHint'

const load = (origin: number) => vi.stubGlobal('performance', { timeOrigin: origin })
const mount = async () => { renderToStaticMarkup(createElement(PasswordUpdatedNotice)); await new Promise((r) => setTimeout(r, 0)) }

beforeEach(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) })
  toast.mockClear()
  openAuthModal.mockClear()
  load(1)
  setPasswordUpdatedHint()
  load(2)
})

describe('PasswordUpdatedNotice on the page after a reset', () => {
  it('says it worked once, when signed in', async () => {
    session.current = {}
    await mount()
    await mount()
    expect(toast).toHaveBeenCalledExactlyOnceWith('updated')
  })
  it('asks for the new password when the sign-in did not stick', async () => {
    session.current = null
    await mount()
    expect(openAuthModal).toHaveBeenCalledWith('/', 'sign in', 'signin')
    expect(toast).not.toHaveBeenCalled()
  })
})
