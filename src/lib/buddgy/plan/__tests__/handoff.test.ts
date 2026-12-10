import { beforeEach, describe, expect, it, vi } from 'vitest'

// The hand-off to the new builder (planner_v3) never reaches the model, the network or the usage meter.
vi.mock('@/lib/apiBase', () => ({ apiFetchAuth: vi.fn() }))
vi.mock('@/lib/buddgy/client/runTurn', () => ({ runTurn: vi.fn(), TurnFailure: class extends Error {} }))
vi.mock('@/lib/budget/budgetAiClient', () => ({ refineDraft: vi.fn(), readSituation: vi.fn() }))

import { apiFetchAuth } from '@/lib/apiBase'
import { runTurn } from '@/lib/buddgy/client/runTurn'
import { refineDraft } from '@/lib/budget/budgetAiClient'
import { chatStudioTarget } from '@/components/features/budget/useBudgetTakeover'
import type { FactsSlice } from '@/lib/budget/factsFromStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useUsageStore } from '@/lib/usage/usageStore'
import { answerScreen, handoverFor, handoverState, initialFlow, planPhase, startPlan, type ChatPlan } from '../chatPlan'

const NOW = new Date(2026, 10, 20)

const slice = () =>
  ({
    profile: { id: 'u', name: 'U', createdAt: '' },
    settings: { baseCurrency: 'EGP', monthStartDay: 1, noIncomeDeclared: false },
    incomeSources: [], incomeEvents: [], expenses: [], recurringExpenses: [], subscriptions: [],
    debts: [], debtPayments: [], goals: [], savingsAccounts: [], exchangeRates: {},
    budgetCategories: [], budgetPlans: [], activeBudgetPlanId: null, goldPricePerGram: 0, goldPriceAvailable: false,
    paymentMethods: [],
  }) as unknown as FactsSlice & { paymentMethods: [] }

/** A chat plan in which the person typed an income of 73,456 into the old question flow. */
function answeredPlan(): ChatPlan {
  const base = initialFlow(slice(), NOW)
  return answerScreen(startPlan(base, NOW.getTime()), [{ id: 'income', value: 73456 }], ['q1'], NOW.getTime())
}

describe('Buddgy chat hand-off to the builder', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSettingsStore.getState().clearBudgetStudioRequest()
  })

  it('flag off: the chat hands its answers over exactly as before', () => {
    const p = answeredPlan()
    expect(handoverFor(p, false)).toEqual(handoverState(p))
    expect(JSON.stringify(handoverFor(p, false))).toContain('73456')
    expect(chatStudioTarget(handoverFor(p, false) ?? null, false).handover).toEqual(handoverState(p))
  })

  it('flag on: no answer from the chat reaches the new builder', () => {
    const p = answeredPlan()
    expect(handoverFor(p, true)).toBeUndefined()
    useSettingsStore.getState().requestBudgetStudio(handoverFor(p, true))
    expect(useSettingsStore.getState()).toMatchObject({ budgetStudioRequested: true, budgetStudioHandover: null })
    expect(chatStudioTarget(useSettingsStore.getState().budgetStudioHandover, true)).toEqual({ intent: null })
  })

  it('flag on: a hand-over left by an older chat plan is dropped at the builder', () => {
    const target = chatStudioTarget(handoverState(answeredPlan()), true)
    expect(target).toEqual({ intent: null })
    expect(JSON.stringify(target)).not.toContain('73456')
  })

  it('no hand-over opens the builder fresh in both flag states', () => {
    expect(chatStudioTarget(null, false)).toEqual({ intent: null })
    expect(chatStudioTarget(null, true)).toEqual({ intent: null })
  })

  it('the hand-off makes no model call, no request and no usage change', () => {
    const usage = JSON.stringify(useUsageStore.getState())
    const p = answeredPlan()
    expect(planPhase(p)).toBe('asking')
    useSettingsStore.getState().requestBudgetStudio(handoverFor(p, true))
    chatStudioTarget(useSettingsStore.getState().budgetStudioHandover, true)
    expect(runTurn).not.toHaveBeenCalled()
    expect(refineDraft).not.toHaveBeenCalled()
    expect(apiFetchAuth).not.toHaveBeenCalled()
    expect(JSON.stringify(useUsageStore.getState())).toBe(usage)
  })
})
