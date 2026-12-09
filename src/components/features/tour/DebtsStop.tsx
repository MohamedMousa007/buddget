'use client'

import { useState } from 'react'
import { AddDebtOptionSheet } from '@/components/features/debts/redesign/AddDebtOptionSheet'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { menuStopBeat } from '@/lib/onboarding/menuStopBeat'
import { nextTourStop, noDebts } from '@/lib/onboarding/tour'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { holeBox } from './geometry'
import { TourBubble, type TourBubbleProps } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useTourLayout } from './useTourLayout'

const DEBTS = '/debts'

/**
 * The Debts stop: the ring on the Debts tab, then the real Debts page. Debts from the start questions show as they are
 * (the record beats the status); an empty page rings its real add button. "No debts" goes straight on to Goals, first
 * when the user already said so at the start. No "Nothing here" screen. `quiet` keeps state, draws nothing.
 */
export function DebtsStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const path = useNavPath()
  const hasDebts = useFinanceStore((s) => s.debts.length > 0)
  const saidNone = useFinanceStore((s) => s.profile.financialProfile?.onboarding?.tour?.status.debts === 'none')
  const [adding, setAdding] = useState(false)
  const [sheetTop, setSheetTop] = useState<number | null>(null)
  const beat = menuStopBeat({ onPage: path === DEBTS, arrived: true, hasRecord: hasDebts, sheetOpen: adding || sheetTop !== null })
  const layout = useTourLayout(beat === 'go' ? 'debts' : beat === 'do' ? 'debts-add' : null)
  if (layout && layout.sheetTop !== sheetTop) setSheetTop(layout.sheetTop)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null

  const bubble = ((): Omit<TourBubbleProps, 'hole' | 'sheetTop' | 'vh'> | null => {
    const none = { label: copy.debtsGo.none, onClick: () => noDebts(hasDebts) }
    if (beat === 'go') {
      const go = { label: copy.debtsGo.cta, onClick: () => navigate(DEBTS) }
      const text = hasDebts ? `${copy.debtsGo.text} ${copy.debtsGo.told}` : copy.debtsGo.text
      return saidNone && !hasDebts ? { title: copy.debtsGo.title, text, primary: none, ghost: go } : { title: copy.debtsGo.title, text, primary: go, ghost: none }
    }
    if (beat === 'do') return { title: copy.debtsGo.title, text: copy.debtsGo.text, ghost: none }
    if (beat !== 'see') return null
    return {
      title: copy.debtsSee.title,
      text: copy.debtsSee.text,
      mood: 'happy',
      mode: 'fixed',
      primary: { label: copy.debtsSee.next, onClick: () => nextTourStop() },
      ghost: { label: copy.debtsSee.another, onClick: () => setAdding(true) },
    }
  })()

  return (
    <>
      <AddDebtOptionSheet open={adding} onClose={() => setAdding(false)} />
      {!quiet && layout && bubble ? (
        <>
          <TourSpotlight hole={hole} sheetOpen={layout.sheetOpen} />
          <TourBubble {...bubble} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
        </>
      ) : null}
    </>
  )
}
