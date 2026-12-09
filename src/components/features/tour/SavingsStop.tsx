'use client'

import { useEffect, useState } from 'react'
import { accountTitle } from '@/components/features/accounts/accountDisplay'
import { isOwnPocket, tourRecords } from '@/hooks/useSetupProgress'
import { useTourCopy, type TourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { menuStopBeat } from '@/lib/onboarding/menuStopBeat'
import { markTourStopNone, nextTourStop } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { formatWhole } from '@/lib/utils/formatters'
import { holeBox } from './geometry'
import { TourBubble, type TourBubbleProps } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { usePresentTarget } from './usePresentTarget'
import { useTourLayout } from './useTourLayout'

const WEALTH = '/wealth'
const WEALTH_PATHS: ReadonlySet<string> = new Set([WEALTH, '/savings', '/investment'])
/** The types explainer's Add savings; the Pockets section's Add pocket as a fallback. */
const ADD_IDS = ['savings-start', 'savings-add'] as const
/** The add flow's sheets, topmost first. A pocket outside every account and the asset forms get no line. */
const SHEETS: readonly [string, keyof TourCopy['savingsSheet'] | null][] = [
  ['pocket-held', 'held'],
  ['pocket-form', null],
  ['holding-chooser', 'choose'],
]
const SHEET_IDS = SHEETS.map(([id]) => id)

/**
 * The Savings stop: the ring on the Savings tab, then the page's savings types explainer (shown while the user has no
 * savings, even when a goal would fill the page) where Buddgy says what savings are, with the ring on
 * Add savings (the real add chooser, then the pocket form, one line above each), then the saved savings. No example
 * page. "I don't have any" closes the stop as `none`. `quiet` keeps state, draws nothing.
 */
export function SavingsStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const path = useNavPath()
  const hasRecord = useFinanceStore((s) => tourRecords(s).savings)
  const pocket = useFinanceStore((s) => s.savingsAccounts.filter(isOwnPocket).at(-1))
  const holder = useFinanceStore((s) => s.paymentMethods.find((m) => m.id === pocket?.heldInPaymentMethodId))
  const sheetAt = usePresentTarget(SHEET_IDS)
  const addAt = usePresentTarget(ADD_IDS)
  const [sheetTop, setSheetTop] = useState<number | null>(null)
  const beat = menuStopBeat({ onPage: WEALTH_PATHS.has(path), arrived: true, hasRecord, sheetOpen: sheetTop !== null || sheetAt !== null })
  const layout = useTourLayout(beat === 'go' ? 'wealth' : beat === 'do' ? addAt : null)
  if (layout && layout.sheetTop !== sheetTop) setSheetTop(layout.sheetTop)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null
  const setExplain = useTourSession((s) => s.setSavingsExplain)
  const explain = WEALTH_PATHS.has(path) && !hasRecord

  useEffect(() => {
    if (!explain) return
    setExplain(true)
    return () => setExplain(false)
  }, [explain, setExplain])

  const bubble = ((): Omit<TourBubbleProps, 'hole' | 'sheetTop' | 'vh'> | null => {
    if (beat === 'go') return { ...copy.savingsGo, primary: { label: copy.savingsGo.cta, onClick: () => navigate(WEALTH) } }
    if (beat === 'do') {
      if (!addAt) return null
      const press = () => document.querySelector<HTMLElement>(`[data-tour-target="${addAt}"]`)?.click()
      return {
        title: copy.savingsDo.title,
        text: copy.savingsDo.text,
        primary: { label: copy.savingsDo.cta, onClick: press },
        ghost: { label: copy.savingsDo.none, onClick: () => markTourStopNone() },
      }
    }
    if (beat === 'sheet') {
      const line = SHEETS.find(([id]) => id === sheetAt)?.[1]
      return line ? { title: copy.savingsSheet[line] } : null
    }
    if (beat !== 'see') return null
    const name = holder ? accountTitle(holder) : null
    return {
      title: pocket && name ? copy.savingsSee.held(formatWhole(pocket.currentBalance), name) : copy.savingsSee.added,
      text: pocket && name ? copy.savingsSee.heldText(name) : undefined,
      mood: 'happy',
      mode: 'fixed',
      primary: { label: copy.savingsSee.next, onClick: () => nextTourStop() },
    }
  })()

  if (quiet || !layout || !bubble) return null
  return (
    <>
      <TourSpotlight hole={hole} sheetOpen={layout.sheetOpen} />
      <TourBubble {...bubble} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
    </>
  )
}
