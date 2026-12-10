'use client'

import { BrandedPopup } from '@/components/features/tour/BrandedPopup'
import { useDismissable } from '@/hooks/useDismissable'
import { usePlannerCopy } from './usePlannerCopy'

/** The first-plan cheer: once, when the first plan is made active. `body` is read from that plan (`cheerBody`). */
export function PlanCheer({ body, onDone }: { body: string; onDone: () => void }) {
  const words = usePlannerCopy()
  useDismissable(true, onDone)
  return <BrandedPopup title={words.t('cheer.title')} body={body} mood="happy" primary={{ label: words.t('cheer.see'), onClick: onDone }} />
}
