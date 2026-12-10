'use client'

import { BrandedPopup } from '@/components/features/tour/BrandedPopup'
import { useDismissable } from '@/hooks/useDismissable'
import { usePlannerCopy } from './usePlannerCopy'

/** The first-plan cheer: once, when the first plan is made active. `body` is read from that plan (`cheerBody`). */
export function PlanCheer({ body, onDone, onUndo }: { body: string; onDone: () => void; onUndo?: () => void }) {
  const words = usePlannerCopy()
  // Registered after the popup's own guard for the ghost (parent effects run after the child's), so Back and Escape close
  // the cheer and never take the Undo.
  useDismissable(true, onDone)
  return (
    <BrandedPopup
      title={words.t('cheer.title')}
      body={body}
      mood="happy"
      primary={{ label: words.t('cheer.see'), onClick: onDone }}
      ghost={onUndo ? { label: words.t('cheer.undo'), onClick: onUndo } : undefined}
    />
  )
}
