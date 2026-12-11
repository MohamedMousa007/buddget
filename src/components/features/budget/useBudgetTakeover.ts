'use client'

import { useCallback, useEffect, useState } from 'react'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { useFeatureFlag } from '@/lib/flags/useFeatureFlag'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import type { CreateIntent } from '@/lib/budget/templates'
import type { BudgetBlock, BudgetPlan } from '@/lib/store/types'
import type { FlowState } from '@/lib/budget/flow/types'

type StudioTarget = { intent: CreateIntent | null; handover?: FlowState; resumeId?: string; blank?: boolean }

/** What a chat request opens. Under planner_v3 the chat's collected answers are dropped: the new builder reads the person's own records and asks its own questions. */
export const chatStudioTarget = (handover: FlowState | null, plannerV3: boolean): StudioTarget => (handover && !plannerV3 ? { intent: null, handover } : { intent: null })

/**
 * Where Blank goes for this planner_v3 answer. While the flag is loading it waits: the old builder writes a draft on open,
 * so guessing "off" left the old builder and an orphan draft for users on the new one (BO-01, P-14).
 */
export const blankRoute = (plannerFlag: boolean | null): 'wait' | 'planner' | 'legacy' =>
  plannerFlag === null ? 'wait' : plannerFlag ? 'planner' : 'legacy'

export interface ReviewTarget {
  id: string
  aiNote: boolean
  /** A plan built by hand: segments left empty are flagged too. */
  flagEmpty?: boolean
  /** Segments the user skipped while building. */
  skipped?: BudgetBlock[]
}

/**
 * The Budget page's takeover screens (builder, guided setup, review, chooser, a segment page) are state, not routes:
 * the hardware back steps out one level instead of leaving the tab.
 */
export function useBudgetTakeover(onActivate: (id: string, statusBefore?: BudgetPlan['status']) => void) {
  const store = useFinanceStore
  const [segment, setSegment] = useState<BudgetBlock | null>(null)
  const [building, setBuilding] = useState<string | null>(null)
  const [buildEmpty, setBuildEmpty] = useState(false)
  const [creating, setCreating] = useState(false)
  const [studio, setStudio] = useState<StudioTarget | null>(null)
  const [review, setReview] = useState<ReviewTarget | null>(null)

  // Buddgy's chat can start the guided setup; the request is honoured once, here, and cleared.
  const studioRequested = useSettingsStore((s) => s.budgetStudioRequested)
  const handover = useSettingsStore((s) => s.budgetStudioHandover)
  const plannerFlag = useFeatureFlag('planner_v3')
  // A hand-over waits for the flag, so it can never open the old Studio for someone who is on the new builder.
  const studioReady = studioRequested && !(handover && plannerFlag === null)
  const [studioTaken, setStudioTaken] = useState(false)
  if (studioReady && !studioTaken) {
    setStudioTaken(true)
    setStudio(chatStudioTarget(handover, plannerFlag === true))
  }
  if (!studioRequested && studioTaken) setStudioTaken(false)
  useEffect(() => {
    if (studioReady) useSettingsStore.getState().clearBudgetStudioRequest()
  }, [studioReady])

  const openBuilder = useCallback((id: string, empty = false) => {
    setCreating(false)
    setBuildEmpty(empty)
    setBuilding(id)
  }, [])
  const startBuild = useCallback(() => setCreating(true), [])

  // Leaving the builder with nothing in the draft removes it, so empty drafts do not pile up.
  const exitBuilder = useCallback(() => {
    const id = building
    setBuilding(null)
    const s = store.getState()
    const draft = id ? s.budgetPlans.find((p) => p.id === id) : undefined
    if (draft && draft.status === 'draft' && draft.categories.length === 0) s.deleteBudgetPlan(draft.id)
  }, [building, store])

  useEffect(() => {
    if (!building && !studio && !review && !creating && !segment) return
    return registerBackGuard(() => {
      if (building) exitBuilder()
      else if (studio) {
        setStudio(null)
        setCreating(true)
      } else if (review) setReview(null)
      else if (creating) setCreating(false)
      else setSegment(null)
      return true
    })
  }, [building, studio, review, creating, segment, exitBuilder])

  const finishBuild = useCallback(
    (id: string, statusBefore?: BudgetPlan['status']) => {
      setBuilding(null)
      onActivate(id, statusBefore)
    },
    [onActivate],
  )

  return { segment, setSegment, building, setBuilding, buildEmpty, creating, setCreating, studio, setStudio, review, setReview, openBuilder, startBuild, exitBuilder, finishBuild }
}
