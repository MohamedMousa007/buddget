import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('./liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
vi.mock('zustand/react/shallow', () => ({ useShallow: (f: unknown) => f }))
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
vi.mock('@/lib/store/useFinanceStore', (orig) => live(orig as never, 'useFinanceStore'))
vi.mock('@/lib/store/useSettingsStore', (orig) => live(orig as never, 'useSettingsStore'))

const m = vi.hoisted(() => ({
  transcribeAudio: vi.fn<(args: { practice?: boolean }) => Promise<string>>(async () => 'coffee 45'),
  runAiCommand: vi.fn(),
  executeActionItem: vi.fn(),
  buildAIActionHandlerContext: vi.fn(),
  validateActionItem: vi.fn(),
  savePendingMedia: vi.fn(async () => true),
  addJob: vi.fn(() => true),
  isNative: vi.fn(() => false),
  isOnline: vi.fn(() => true),
  recorder: {
    state: 'idle' as const,
    amplitude: 0,
    animTime: 0,
    start: async () => ({ kind: 'recording' as const }),
    stop: async () => ({ audio: new Blob(['x']), inlineText: null, mimeType: 'audio/mp4' }),
    cancel: async () => {},
    requestPermission: async () => null,
  },
}))

vi.mock('@/components/auth/auth-context', () => ({ useAuth: () => ({ session: { access_token: 't' } }) }))
vi.mock('@/lib/i18n', () => ({
  useT: () => ({
    voice: {
      stages: { transcribe: 'transcribe', extract: 'extract' },
      errors: new Proxy({}, { get: (_, k) => (k === 'stepFormat' ? (_s: string, msg: string) => msg : String(k)) }),
    },
  }),
}))
vi.mock('@/hooks/useMonthlyStats', () => ({ useMonthlyStats: () => ({}) }))
vi.mock('@/hooks/useVoiceRecorder', () => ({ useVoiceRecorder: () => m.recorder }))
vi.mock('@/lib/voice/transcribeAudio', () => ({ transcribeAudio: m.transcribeAudio }))
vi.mock('@/lib/ai/runAiCommand', () => ({ runAiCommand: m.runAiCommand }))
vi.mock('@/lib/ai/aiActionHandlers', () => ({
  executeActionItem: m.executeActionItem,
  buildAIActionHandlerContext: m.buildAIActionHandlerContext,
  validateActionItem: m.validateActionItem,
}))
vi.mock('@/lib/voice/classifyVoiceIntent', () => ({ classifyVoiceIntent: vi.fn() }))
vi.mock('@/lib/voice/escalation', () => ({ needsEscalation: vi.fn() }))
vi.mock('@/hooks/useNetworkStatus', async (orig) => ({ ...(await orig<object>()), isOnline: m.isOnline }))
vi.mock('@/lib/native/isNative', async (orig) => ({ ...(await orig<object>()), isNative: m.isNative }))
vi.mock('@/lib/store/usePendingAiJobs', async (orig) => ({
  ...(await orig<object>()),
  usePendingAiJobs: { getState: () => ({ addJob: m.addJob }) },
  savePendingMedia: m.savePendingMedia,
  deletePendingMedia: vi.fn(),
}))
vi.mock('@/lib/ai/useBuddgyMood', () => ({ useBuddgyMoodWhile: () => {}, useBuddgyMoodOnce: () => {} }))

import { cleanupLite, renderLite } from './liteReact'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useVoiceExpense } from '@/hooks/useVoiceExpense'

const fetchSpy = vi.fn()
const openChat = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  m.isNative.mockReturnValue(false)
  m.isOnline.mockReturnValue(true)
  vi.stubGlobal('fetch', fetchSpy)
  useFinanceStore.setState({ expenses: [], incomeEvents: [] } as never)
  useSettingsStore.setState({ openAiChatWithSeed: openChat } as never)
})
afterEach(() => {
  cleanupLite()
  vi.unstubAllGlobals()
})

async function practiceRun() {
  const h = renderLite(() => useVoiceExpense({ practice: true }))
  await h.actAsync(() => h.result.current.start())
  await h.actAsync(() => h.result.current.stop())
  return h
}

describe('tour voice practice writes nothing', () => {
  it('shows what was heard, read on the device, and saves nothing', async () => {
    const before = JSON.stringify(useFinanceStore.getState())
    const h = await practiceRun()
    expect(h.result.current.state).toBe('practice')
    expect(h.result.current.practiceResult?.parse.args).toMatchObject({ description: 'coffee', amount: 45 })
    expect(m.transcribeAudio).toHaveBeenCalledTimes(1)
    expect(m.transcribeAudio.mock.calls[0][0].practice).toBe(true)
    expect(m.runAiCommand).not.toHaveBeenCalled()
    expect(m.executeActionItem).not.toHaveBeenCalled()
    expect(m.buildAIActionHandlerContext).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(JSON.stringify(useFinanceStore.getState())).toBe(before)
  })

  it('confirm and "open in chat" are refused in practice', async () => {
    const before = JSON.stringify(useFinanceStore.getState())
    const h = await practiceRun()
    let saved = true
    h.act(() => { saved = h.result.current.confirm() })
    h.act(() => h.result.current.openInChat())
    expect(saved).toBe(false)
    expect(openChat).not.toHaveBeenCalled()
    expect(m.executeActionItem).not.toHaveBeenCalled()
    expect(JSON.stringify(useFinanceStore.getState())).toBe(before)
  })

  it('offline on native: no capture is queued for later processing', async () => {
    m.isNative.mockReturnValue(true)
    m.isOnline.mockReturnValue(false)
    const h = await practiceRun()
    expect(h.result.current.state).toBe('error')
    expect(m.savePendingMedia).not.toHaveBeenCalled()
    expect(m.addJob).not.toHaveBeenCalled()
    expect(m.transcribeAudio).not.toHaveBeenCalled()
  })

  it('a sentence that is not an expense is an error, never a model call', async () => {
    m.transcribeAudio.mockResolvedValueOnce('hello there')
    const h = await practiceRun()
    expect(h.result.current.state).toBe('error')
    expect(m.runAiCommand).not.toHaveBeenCalled()
  })

  it('a practice recording left running stops itself at the limit and shows what was heard', async () => {
    vi.useFakeTimers()
    try {
      const h = renderLite(() => useVoiceExpense({ practice: true }))
      await h.actAsync(() => h.result.current.start())
      expect(m.transcribeAudio).not.toHaveBeenCalled()
      await h.actAsync(async () => { await vi.runAllTimersAsync() })
      expect(m.transcribeAudio).toHaveBeenCalledTimes(1)
      expect(h.result.current.state).toBe('practice')
    } finally {
      vi.useRealTimers()
    }
  })
})
