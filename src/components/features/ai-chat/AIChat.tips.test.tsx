// Device round 5: a tapped Buddgy tip ("Will my money last until the end of the month?") was sent at once. A tip only
// fills the composer, on the chat's first screen and when the chat is opened with a tip (the orb's nudge, Insights).
import { describe, expect, it, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const chat = vi.hoisted(() => ({ send: vi.fn(), setInput: vi.fn(), picked: null as null | ((prompt: string) => void) }))
vi.mock('@/hooks/useBuddgyChat', () => ({
  useBuddgyChat: () => ({
    isOpen: true, close: () => undefined, items: [], input: '', setInput: chat.setInput, busy: false, step: null, beat: null, online: true, bottomRef: { current: null },
    newChat: () => undefined, send: chat.send, stop: () => undefined, retry: () => undefined, keepGoing: () => undefined, chats: [], activeId: null, plan: null,
  }),
}))
vi.mock('@/components/features/ai-chat/AIChatEmptyState', () => ({
  AIChatEmptyState: ({ onPickSuggestion }: { onPickSuggestion: (prompt: string) => void }) => { chat.picked = onPickSuggestion; return null },
}))
vi.mock('@/components/features/ai-chat/AIChatHeader', () => ({ AIChatHeader: () => null }))
vi.mock('@/components/features/ai-chat/AIChatComposer', () => ({ AIChatComposer: () => null }))
vi.mock('@/components/features/usage/NoticeHost', () => ({ NoticeBanners: () => null }))
vi.mock('@/components/features/ai-chat/panelGeometry', async (real) => ({
  ...(await real<typeof import('./panelGeometry')>()),
  readViewport: () => ({ width: 393, height: 852, offsetTop: 0, keyboard: false }),
  safeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
vi.mock('@/hooks/useChatVoice', () => ({ useChatVoice: () => ({ state: 'idle', error: null, start: () => undefined, stop: () => undefined }) }))

import { AIChat } from './AIChat'
import { useSettingsStore } from '@/lib/store/useSettingsStore'

describe('a tapped Buddgy tip', () => {
  it('on the chat\'s first screen fills the composer and sends nothing', () => {
    vi.stubGlobal('window', { innerWidth: 393, innerHeight: 852, addEventListener: () => undefined, removeEventListener: () => undefined })
    try { renderToStaticMarkup(h(AIChat)) } finally { vi.unstubAllGlobals() }
    expect(chat.picked).toBeTypeOf('function')
    chat.picked?.('Will my money last until the end of the month?')
    expect(chat.setInput).toHaveBeenCalledWith('Will my money last until the end of the month?')
    expect(chat.send).not.toHaveBeenCalled()
  })
  it('opens the chat with the tip as a seed and no way to send it straight away', () => {
    useSettingsStore.getState().openAiChatWithSeed('Where did most of my money go this month?')
    const s = useSettingsStore.getState() as unknown as Record<string, unknown>
    expect(s.aiChatSeed).toBe('Where did most of my money go this month?')
    expect('aiChatSeedSend' in s).toBe(false)
  })
})
