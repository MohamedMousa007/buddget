import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react', async (orig) => {
  const o = await orig<typeof import('react')>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { ...o, ...hooks, default: { ...o, ...hooks } }
})
const flag = vi.hoisted(() => {
  let value: boolean | null = null
  const subs = new Set<() => void>()
  return {
    get: () => value,
    set: (v: boolean | null) => { value = v; subs.forEach((f) => f()) },
    subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f) },
  }
})
vi.mock('@/lib/flags/useFeatureFlag', async () => {
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  return { useFeatureFlag: () => hooks.useSyncExternalStore(flag.subscribe, flag.get) }
})
vi.mock('@/lib/store/useSettingsStore', async (orig) => {
  const o = await orig<Record<string, unknown>>()
  const { hooks } = await import('@/hooks/__tests__/liteReact')
  const real = o.useSettingsStore as { getState: () => unknown; setState: unknown; subscribe: (cb: () => void) => () => void }
  const hook = Object.assign(
    (sel: (s: unknown) => unknown) => hooks.useSyncExternalStore(real.subscribe, () => sel(real.getState())),
    { getState: real.getState, setState: real.setState, subscribe: real.subscribe },
  )
  return { ...o, useSettingsStore: hook }
})
vi.mock('@/lib/store/useFinanceStore', () => ({ useFinanceStore: { getState: () => ({ budgetPlans: [] }) } }))
vi.mock('@/lib/navigation/backGuard', () => ({ registerBackGuard: () => () => {} }))

import { cleanupLite, renderLite } from '@/hooks/__tests__/liteReact'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useBudgetTakeover } from './useBudgetTakeover'
import type { FlowState } from '@/lib/budget/flow/types'

const settings = () => useSettingsStore.getState()

beforeEach(() => {
  flag.set(null)
  settings().clearBudgetStudioRequest()
})
afterEach(() => cleanupLite())

describe('a budget request from Buddgy\'s chat', () => {
  it('opens the studio once and clears the request', () => {
    flag.set(false)
    const h = renderLite(() => useBudgetTakeover(() => {}))
    h.act(() => settings().requestBudgetStudio())
    expect(h.result.current.studio).toEqual({ intent: null })
    expect(settings().budgetStudioRequested).toBe(false)
  })

  it('with a hand-over, waits for the planner flag and then drops the hand-over on the new builder (BO-01)', () => {
    const h = renderLite(() => useBudgetTakeover(() => {}))
    h.act(() => settings().requestBudgetStudio({ step: 'x' } as unknown as FlowState))
    expect(h.result.current.studio).toBeNull()
    expect(settings().budgetStudioRequested).toBe(true)
    h.act(() => flag.set(true))
    expect(h.result.current.studio).toEqual({ intent: null })
    expect(settings().budgetStudioRequested).toBe(false)
  })

  it('a second request after the first was taken opens the studio again', () => {
    flag.set(false)
    const h = renderLite(() => useBudgetTakeover(() => {}))
    h.act(() => settings().requestBudgetStudio())
    h.act(() => h.result.current.setStudio(null))
    expect(h.result.current.studio).toBeNull()
    h.act(() => settings().requestBudgetStudio())
    expect(h.result.current.studio).toEqual({ intent: null })
  })
})
