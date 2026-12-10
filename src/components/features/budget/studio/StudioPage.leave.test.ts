import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
vi.mock('@/lib/navigation/fullFlow', () => ({ useFullFlowMarker: () => {} }))
vi.mock('zustand/react/shallow', () => ({ useShallow: (f: unknown) => f }))
vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en' }), useT: () => new Proxy({}, { get: () => new Proxy({}, { get: () => 'x' }) }) }))
const refine = vi.hoisted(() => ({ resolve: (_: unknown) => {} }))
vi.mock('@/lib/budget/budgetAiClient', () => ({
  refineDraft: () => new Promise((res) => { refine.resolve = res }),
}))

import { cleanupLite, renderLite } from '@/hooks/__tests__/liteReact'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { answer, createFlow } from '@/lib/budget/flow/flow'
import { StudioPage } from './StudioPage'

// A fresh page per test: the lite runner never runs effect cleanups, so a shared one would keep earlier builds listening.
let page = new EventTarget()
const plans = () => useFinanceStore.getState().budgetPlans.length
const settle = () => new Promise((r) => setTimeout(r, 0))
// Past the grace a failed refinement waits for a leave that may still be on its way.
const pastGrace = () => new Promise((r) => setTimeout(r, 1_500))

function startBuild() {
  const onBuilt = vi.fn()
  // A handed-over run builds at once, as the last answered card does.
  const handover = answer(createFlow('save', {}), 'income', 15000)
  renderLite(() => StudioPage({ intent: 'save', handover, onClose: vi.fn(), onBuilt }))
  return onBuilt
}

beforeEach(() => {
  page = new EventTarget()
  vi.stubGlobal('window', page)
  useFinanceStore.setState({ budgetPlans: [], incomeSources: [], incomeEvents: [], debts: [], goals: [] } as never)
  useSettingsStore.setState({ budgetStudioDraft: null } as never)
})
afterEach(() => {
  cleanupLite()
  vi.unstubAllGlobals()
})

describe('leaving the Studio mid-build (STU-11)', () => {
  it('control: a failed refinement with the page still open writes the engine plan', async () => {
    const onBuilt = startBuild()
    refine.resolve({ ok: false, reason: 'failed' })
    await pastGrace()
    expect(plans()).toBe(1)
    expect(onBuilt).toHaveBeenCalledTimes(1)
  })

  it('a navigation that cancels the request before pagehide fires writes no plan', async () => {
    const onBuilt = startBuild()
    // The browser drops the in-flight fetch first; the page's pagehide only follows.
    refine.resolve({ ok: false, reason: 'failed' })
    await settle()
    page.dispatchEvent(new Event('pagehide'))
    await pastGrace()
    expect(plans()).toBe(0)
    expect(onBuilt).not.toHaveBeenCalled()
  })

  it('a document teardown (pagehide) before the refinement fails writes no plan', async () => {
    const onBuilt = startBuild()
    // A reload or cross-document back runs no React cleanup; the torn-down fetch then fails like an outage.
    page.dispatchEvent(new Event('pagehide'))
    refine.resolve({ ok: false, reason: 'failed' })
    await settle()
    expect(plans()).toBe(0)
    expect(onBuilt).not.toHaveBeenCalled()
  })

  it('a beforeunload that is then cancelled does not drop the build', async () => {
    const onBuilt = startBuild()
    page.dispatchEvent(new Event('beforeunload'))
    refine.resolve({ ok: false, reason: 'failed' })
    await pastGrace()
    expect(plans()).toBe(1)
    expect(onBuilt).toHaveBeenCalledTimes(1)
  })
})

describe('coming back to a page that was hidden mid-build (STU-11)', () => {
  it('the dropped build starts again and writes one plan', async () => {
    const onBuilt = startBuild()
    page.dispatchEvent(new Event('pagehide'))
    const dropped = refine.resolve
    page.dispatchEvent(new Event('pageshow'))
    expect(refine.resolve).not.toBe(dropped)
    dropped({ ok: false, reason: 'failed' })
    refine.resolve({ ok: false, reason: 'failed' })
    await pastGrace()
    expect(plans()).toBe(1)
    expect(onBuilt).toHaveBeenCalledTimes(1)
  })
})
