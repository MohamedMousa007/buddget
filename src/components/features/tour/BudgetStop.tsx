'use client'

import { useTourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useNavPath } from '@/lib/navigation/navStore'
import { skipTourStop } from '@/lib/onboarding/tour'
import { holeBox } from './geometry'
import { TourBubble } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { useDesktop } from './useDesktop'
import { usePresentTarget } from './usePresentTarget'
import { useTourLayout } from './useTourLayout'

const BUDGET = '/budget-setup'
const INTENTS = ['budget-intents']
const NONE: string[] = []

/**
 * The Budget stop: the ring on the header's Budget button, then the empty Budget page's intent cards (the real
 * `CreateChooser`) with the bubble over them. A card opens the deterministic builder and the tour goes quiet there;
 * an approved plan closes the stop. "Later" is a skip and moves on to the finish. `quiet` keeps state, draws nothing.
 */
export function BudgetStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const desktop = useDesktop()
  const path = useNavPath()
  const onPage = path === BUDGET
  const intentsAt = usePresentTarget(onPage ? INTENTS : NONE)
  const beat = !onPage ? 'go' : intentsAt ? 'arrive' : null
  const layout = useTourLayout(beat === 'go' ? 'budget' : beat === 'arrive' ? intentsAt : null)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null
  const later = { label: copy.later, onClick: () => skipTourStop() }

  if (quiet || !layout || !beat) return null
  return (
    <>
      <TourSpotlight hole={hole} sheetOpen={layout.sheetOpen} />
      {beat === 'go' ? (
        <TourBubble title={copy.budgetGo.title} text={desktop ? copy.budgetGo.textDesktop : copy.budgetGo.text} primary={{ label: copy.budgetGo.cta, onClick: () => navigate(BUDGET) }} ghost={later} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
      ) : (
        <TourBubble title={copy.budgetArrive.title} text={copy.budgetArrive.text} ghost={later} hole={hole} sheetTop={null} vh={layout.vh} mode="below" />
      )}
    </>
  )
}
