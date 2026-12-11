'use client'

import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { openDebtType, type DebtTypeKind } from '@/components/features/debts/redesign/DebtTypeCards'
import { NewGoalFlow } from '@/components/features/goals/new/NewGoalFlow'
import { useOnboarding } from '@/components/features/onboarding/useOnboarding'
import type { FlowSeed } from '@/hooks/useNewGoalForm'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import { navigate } from '@/lib/navigation/navigate'
import { pauseTour, setTourStopStatus, startTour } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { DebtDoneScreen, DebtMoreScreen, DebtNoneScreen, DebtQuestionScreen } from './DebtScreens'
import { GoalDoneScreen, GoalMoreScreen, GoalQuestionScreen } from './GoalScreens'
import { PrefsScreen } from './PrefsScreen'
import { VisionScreen } from './VisionScreen'
import { WelcomeScreen } from './WelcomeScreen'

type Screen = 'welcome' | 'prefs' | 'vision' | 'goal' | 'goalDone' | 'goalMore' | 'debt' | 'debtDone' | 'debtMore' | 'debtNone'

const BACK: Partial<Record<Screen, Screen>> = {
  prefs: 'welcome',
  vision: 'prefs',
  goal: 'vision',
  goalMore: 'goalDone',
  debt: 'goal',
  debtMore: 'debtDone',
  debtNone: 'debt',
}

const ids = (rows: { id: string }[]) => new Set(rows.map((r) => r.id))

/** The start screens: welcome, preferences, vision, then the goal and debt questions, each opening the real sheets. */
export function TourStart() {
  const { begin } = useOnboarding()
  const { goals, debts } = useFinanceStore(useShallow((s) => ({ goals: s.goals, debts: s.debts })))
  const [screen, setScreen] = useState<Screen>('welcome')
  const [goalFlow, setGoalFlow] = useState<FlowSeed | false>(false)
  const [before] = useState(() => {
    const s = useFinanceStore.getState()
    return { goals: ids(s.goals), debts: ids(s.debts) }
  })
  const goalsAtOpen = useRef<Set<string>>(new Set())
  const debtsAtOpen = useRef<Set<string> | null>(null)

  const addedGoals = goals.filter((g) => !before.goals.has(g.id))
  const addedDebts = debts.filter((d) => !before.debts.has(d.id))

  useEffect(() => begin(), [begin])

  useEffect(() => { window.scrollTo(0, 0) }, [screen])

  useEffect(
    () =>
      registerBackGuard(() => {
        const back = BACK[screen]
        if (!back || goalFlow !== false || useSettingsStore.getState().activeModal) return false
        setScreen(back)
        return true
      }),
    [screen, goalFlow],
  )

  useEffect(
    () =>
      useSettingsStore.subscribe((s) => {
        const opened = debtsAtOpen.current
        if (!opened || s.activeModal) return
        debtsAtOpen.current = null
        if (useFinanceStore.getState().debts.some((d) => !opened.has(d.id))) setScreen('debtDone')
      }),
    [],
  )

  const openGoal = (seed: FlowSeed) => {
    goalsAtOpen.current = ids(useFinanceStore.getState().goals)
    setGoalFlow(seed)
  }
  const closeGoal = () => {
    setGoalFlow(false)
    if (useFinanceStore.getState().goals.some((g) => !goalsAtOpen.current.has(g.id))) setScreen('goalDone')
  }
  const pickDebt = (kind: DebtTypeKind) => {
    debtsAtOpen.current = ids(useFinanceStore.getState().debts)
    openDebtType(kind)
  }
  const finish = (noDebts: boolean) => {
    startTour()
    if (noDebts) setTourStopStatus('debts', 'none')
    navigate('/flow', { replace: true })
  }
  const explore = () => {
    startTour()
    pauseTour()
    navigate('/flow', { replace: true })
  }

  const lastGoal = addedGoals.at(-1)
  const page = (() => {
    switch (screen) {
      case 'welcome':
        return <WelcomeScreen onGo={() => setScreen('prefs')} onExplore={explore} />
      case 'prefs':
        return <PrefsScreen onBack={() => setScreen('welcome')} onNext={() => setScreen('vision')} />
      case 'vision':
        return <VisionScreen onGo={() => setScreen('goal')} />
      case 'goal':
        return <GoalQuestionScreen onBack={() => setScreen('vision')} onStart={openGoal} onSkip={() => setScreen('debt')} />
      case 'goalDone':
        return lastGoal ? (
          <GoalDoneScreen goal={lastGoal} onNext={() => setScreen('debt')} onAnother={() => setScreen('goalMore')} />
        ) : (
          <GoalQuestionScreen onBack={() => setScreen('vision')} onStart={openGoal} onSkip={() => setScreen('debt')} />
        )
      case 'goalMore':
        return <GoalMoreScreen goals={addedGoals} onBack={() => setScreen('goalDone')} onStart={openGoal} onDone={() => setScreen('debt')} />
      case 'debt':
        return <DebtQuestionScreen onBack={() => setScreen('goal')} onPick={pickDebt} onNone={() => setScreen('debtNone')} />
      case 'debtDone':
        return <DebtDoneScreen debts={addedDebts} onContinue={() => finish(false)} onAnother={() => setScreen('debtMore')} />
      case 'debtMore':
        return <DebtMoreScreen last={addedDebts.at(-1)} onBack={() => setScreen('debtDone')} onPick={pickDebt} onDone={() => finish(false)} />
      case 'debtNone':
        return <DebtNoneScreen onBack={() => setScreen('debt')} onContinue={() => finish(true)} />
    }
  })()

  return (
    <>
      {page}
      <NewGoalFlow open={goalFlow !== false} seed={goalFlow || null} onClose={closeGoal} />
    </>
  )
}
