'use client'

import { useEffect, useRef } from 'react'
import { useSubscriptionsHome } from '@/hooks/useSubscriptionsHome'
import { useTourCopy, type TourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { menuStopBeat } from '@/lib/onboarding/menuStopBeat'
import { markTourStopNone, nextTourStop } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { useSettingsStore } from '@/lib/store/useSettingsStore'
import { formatFlex } from '@/lib/utils/formatters'
import { holeBox } from './geometry'
import { popTarget } from './popTarget'
import { TourBubble, type TourBubbleProps } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useMenuGo } from './useMenuGo'
import { usePresentTarget } from './usePresentTarget'
import { useTourLayout } from './useTourLayout'

const SUBS = '/subscriptions'
/** The add sheet's steps, configure first (a first-run tile opens straight on it). */
const STEPS: readonly [string, keyof TourCopy['subsSheet']][] = [
  ['subs-configure', 'configure'],
  ['subs-catalog', 'catalog'],
]
const STEP_IDS = STEPS.map(([id]) => id)

/**
 * The Subscriptions stop: the profile menu opens by itself with the ring on Subscriptions, the page with example data,
 * the real empty state with the ring on Add a subscription, the real add sheet (catalog, then configure) with one line
 * above it, then the saved plan. "I don't have any" closes the stop as `none`. `quiet` keeps state, draws nothing.
 */
export function SubsStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const path = useNavPath()
  const arrived = useTourSession((s) => s.subsArrived)
  const setArrived = useTourSession((s) => s.setArrived)
  const setExample = useTourSession((s) => s.setExample)
  const newest = useFinanceStore((s) => s.subscriptions.at(-1))
  const count = useFinanceStore((s) => s.subscriptions.length)
  const addOpen = useSettingsStore((s) => s.subscriptionAddOpen)
  const setAddOpen = useSettingsStore((s) => s.setSubscriptionAddOpen)
  const { hero, base } = useSubscriptionsHome('upcoming')
  const stepAt = usePresentTarget(addOpen ? STEP_IDS : [])
  const beat = menuStopBeat({ onPage: path === SUBS, arrived, hasRecord: count > 0, sheetOpen: addOpen })
  const goAt = useMenuGo('menu-subs', beat === 'go' && !quiet)
  const layout = useTourLayout(beat === 'go' ? goAt : beat === 'do' ? 'subs-add' : null)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null

  const prevBeat = useRef(beat)
  useEffect(() => {
    if (beat === 'see' && prevBeat.current === 'sheet') popTarget('subs-list')
    prevBeat.current = beat
  }, [beat])

  useEffect(() => {
    if (beat !== 'arrive') return
    setExample('subs')
    return () => setExample(null)
  }, [beat, setExample])

  const leave = (none: boolean) => {
    setArrived({ subsArrived: false })
    if (none) markTourStopNone()
    else nextTourStop()
  }

  const bubble = ((): Omit<TourBubbleProps, 'hole' | 'sheetTop' | 'vh'> | null => {
    // On the open menu the bubble rests below it, so it never hides the tiles (Insights, Settings).
    if (beat === 'go') return { ...copy.subsGo, mode: goAt === 'menu-subs' ? ('fixed' as const) : undefined, primary: { label: copy.subsGo.cta, onClick: () => navigate(SUBS) } }
    if (beat === 'arrive') return { ...copy.subsArrive, mode: 'fixed' as const, primary: { label: copy.subsArrive.cta, onClick: () => setArrived({ subsArrived: true }) } }
    if (beat === 'do') return { title: copy.subsDo.title, text: copy.subsDo.text, ghost: { label: copy.subsDo.none, onClick: () => leave(true) } }
    if (beat === 'sheet') {
      const line = STEPS.find(([id]) => id === stepAt)?.[1]
      return line ? { title: copy.subsSheet[line] } : null
    }
    if (beat !== 'see' || !newest) return null
    return {
      title: copy.subsSee.title(count, formatFlex(hero.monthlyEquivalent), base),
      text: copy.subsSee.text(newest.name),
      mood: 'happy',
      mode: 'fixed',
      primary: { label: copy.subsSee.next, onClick: () => leave(false) },
      ghost: { label: copy.subsSee.another, onClick: () => setAddOpen(true) },
    }
  })()

  if (quiet || !layout || !bubble) return null
  return (
    <>
      <TourSpotlight hole={hole} dim={beat !== 'arrive'} sheetOpen={layout.sheetOpen} />
      <TourBubble {...bubble} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
    </>
  )
}
