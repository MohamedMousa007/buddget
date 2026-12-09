// S7: the question flow's position survives leaving (it is persisted on the device), and signing out clears it.
import { describe, expect, it } from 'vitest'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { initialDraft, resumeDraft, skipQuestion, stepDone } from '../draft'

describe('budgetPlannerDraft', () => {
  it('is saved, persisted, resumed for the same start, and cleared by reset', () => {
    const d = skipQuestion(stepDone(initialDraft('save', 1_000), { q: 'housing.status', topic: 'home', how: 'answer' }), 'food.groceries', 'everyday')
    useSettingsStore.getState().saveBudgetPlannerDraft(d)
    const kept = useSettingsStore.persist.getOptions().partialize?.(useSettingsStore.getState()) as { budgetPlannerDraft: typeof d }
    expect(kept.budgetPlannerDraft).toEqual(d)
    expect(resumeDraft(kept.budgetPlannerDraft, 'save', 2_000)).toEqual(d)
    expect(resumeDraft(kept.budgetPlannerDraft, 'debt', 2_000)).toBeNull()
    useSettingsStore.getState().clearBudgetPlannerDraft()
    expect(useSettingsStore.getState().budgetPlannerDraft).toBeNull()
    useSettingsStore.getState().saveBudgetPlannerDraft(d)
    useSettingsStore.getState().reset()
    expect(useSettingsStore.getState().budgetPlannerDraft).toBeNull()
  })
})
