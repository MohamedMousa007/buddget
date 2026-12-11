import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('./liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const live = vi.hoisted(() => async (orig: () => Promise<Record<string, unknown>>, key: string) => {
  const o = await orig()
  const { hooks } = await import('./liteReact')
  const real = o[key] as { getState: () => unknown; setState: unknown; subscribe: (cb: () => void) => () => void }
  const hook = Object.assign(
    (sel?: (s: unknown) => unknown) => hooks.useSyncExternalStore(real.subscribe, () => (sel ? sel(real.getState()) : real.getState())),
    { getState: real.getState, setState: real.setState, subscribe: real.subscribe },
  )
  return { ...o, [key]: hook }
})
vi.mock('@/lib/store/useSettingsStore', (orig) => live(orig as never, 'useSettingsStore'))
vi.mock('@/lib/store/useBuddgyChats', (orig) => live(orig as never, 'useBuddgyChats'))

const auth = vi.hoisted(() => {
  let user: { id: string } | null = null
  const subs = new Set<() => void>()
  return {
    get: () => user,
    set: (u: { id: string } | null) => { user = u; subs.forEach((f) => f()) },
    subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f) },
  }
})
vi.mock('@/components/auth/AuthProvider', async () => {
  const { hooks } = await import('./liteReact')
  return { useAuth: () => ({ user: hooks.useSyncExternalStore(auth.subscribe, auth.get), openAuthModal: () => {} }) }
})
vi.mock('@/lib/supabase/env', () => ({ isSupabaseConfigured: () => true }))
vi.mock('next/navigation', () => ({ usePathname: () => '/flow' }))
vi.mock('@/components/ui/ActionToast', () => ({ useActionToast: () => ({ show: () => {} }) }))
vi.mock('@/hooks/useNetworkStatus', () => ({ useNetworkStatus: () => ({ online: true }) }))
vi.mock('@/lib/flags/useFeatureFlag', () => ({ useFeatureFlag: () => false }))
vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en' }), useT: () => ({ ai: {}, inlineCopy: {} }) }))

import { cleanupLite, renderLite } from './liteReact'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useBuddgyChats } from '@/lib/store/useBuddgyChats'
import { useBuddgyChat } from '@/hooks/useBuddgyChat'

const saved = {
  id: 'c1', serverChatId: null, title: 'Rent', createdAt: 1, updatedAt: 1, tainted: false,
  items: [{ id: 'm1', role: 'user' as const, text: 'How much rent did I pay?' }],
}

beforeEach(() => {
  auth.set(null)
  useBuddgyChats.setState({ ownerId: null, activeId: null, chats: [] })
  useSettingsStore.setState({ activeModal: null, aiChatSeed: null })
})
afterEach(() => cleanupLite())

describe('Buddgy chat follows the signed-in person', () => {
  it('reopens the last chat on sign-in and empties the screen on sign-out', () => {
    auth.set({ id: 'u1' })
    useBuddgyChats.setState({ ownerId: 'u1', activeId: 'c1', chats: [saved] })
    const h = renderLite(() => useBuddgyChat())
    expect(h.result.current.items.map((i) => i.id)).toEqual(['m1'])

    h.act(() => auth.set(null))
    expect(h.result.current.items).toEqual([])
    expect(useBuddgyChats.getState().activeId).toBeNull()
  })
})

describe('a seed opened into the chat', () => {
  it('fills the composer once, is cleared, and the same tip tapped again fills it again', () => {
    const h = renderLite(() => useBuddgyChat())
    h.act(() => useSettingsStore.getState().openAiChatWithSeed('Where did my money go?'))
    expect(h.result.current.input).toBe('Where did my money go?')
    expect(useSettingsStore.getState().aiChatSeed).toBeNull()

    h.act(() => h.result.current.setInput(''))
    h.act(() => useSettingsStore.getState().openAiChatWithSeed('Where did my money go?'))
    expect(h.result.current.input).toBe('Where did my money go?')
  })

  it('waits while the chat is closed', () => {
    const h = renderLite(() => useBuddgyChat())
    h.act(() => useSettingsStore.setState({ aiChatSeed: 'Later' }))
    expect(h.result.current.input).toBe('')
    expect(useSettingsStore.getState().aiChatSeed).toBe('Later')
    h.act(() => useSettingsStore.setState({ activeModal: 'aiChat' }))
    expect(h.result.current.input).toBe('Later')
  })
})
