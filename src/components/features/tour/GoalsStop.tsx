'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { formatLocalized } from '@/lib/i18n/dateFormat'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { menuStopBeat } from '@/lib/onboarding/menuStopBeat'
import { nextTourStop, skipTourStop } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { Goal } from '@/lib/store/types'
import { parseDateOnly } from '@/lib/time/calendarDays'
import { formatWhole } from '@/lib/utils/formatters'
import { holeBox } from './geometry'
import { TourBubble, type TourBubbleProps } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useMenuGo } from './useMenuGo'
import { useTourLayout } from './useTourLayout'

const GOALS = '/goals'

/** "Dahab: 2,143 a month gets you there by July." Only when the goal has both a monthly amount and a date. */
function usePace(goal: Goal | undefined): string | null {
  const pace = useTourCopy().goalsSee.pace
  const { locale } = useLocale()
  if (!goal?.monthlyContribution || !goal.targetDate) return null
  return pace(goal.name, formatWhole(goal.monthlyContribution), formatLocalized(parseDateOnly(goal.targetDate), 'MMMM', locale))
}

/**
 * The Goals stop: the profile menu opens by itself with the ring on Goals, then the real Goals page. Goals from the start
 * question already count and show there; with none, the page's own goal starter is the next step. Skip moves on to
 * Budget as Later. `quiet` keeps state, draws nothing.
 */
export function GoalsStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const path = useNavPath()
  const goals = useFinanceStore((s) => s.goals)
  const newest = goals.at(-1)
  const pace = usePace(newest)
  const [sheetTop, setSheetTop] = useState<number | null>(null)
  const beat = menuStopBeat({ onPage: path === GOALS, arrived: true, hasRecord: goals.length > 0, sheetOpen: sheetTop !== null })
  const goAt = useMenuGo('menu-goals', beat === 'go' && !quiet)
  const layout = useTourLayout(beat === 'go' ? goAt : null)
  if (layout && layout.sheetTop !== sheetTop) setSheetTop(layout.sheetTop)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null
  const skip = { label: copy.goalsGo.skip, onClick: () => skipTourStop() }

  const bubble = ((): Omit<TourBubbleProps, 'hole' | 'sheetTop' | 'vh'> | null => {
    if (beat === 'go') {
      const open = { label: copy.goalsGo.cta, onClick: () => navigate(GOALS) }
      // On the open menu the bubble rests below it, so it never hides the menu.
      const mode = goAt === 'menu-goals' ? ('fixed' as const) : undefined
      if (!newest) return { title: copy.goalsGo.empty, mode, primary: open, ghost: skip }
      return { title: goals.length === 1 ? copy.goalsGo.one(newest.name) : copy.goalsGo.many, text: copy.goalsGo.text, mode, primary: open, ghost: skip }
    }
    if (beat === 'do') return { title: copy.goalsGo.empty, mode: 'fixed', ghost: skip }
    if (beat !== 'see') return null
    return { title: copy.goalsSee.title, text: pace ?? undefined, mood: 'happy', mode: 'fixed', primary: { label: copy.goalsSee.next, onClick: () => nextTourStop() } }
  })()

  if (quiet || !layout || !bubble) return null
  return (
    <>
      <TourSpotlight hole={hole} sheetOpen={layout.sheetOpen} />
      <TourBubble {...bubble} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
    </>
  )
}
