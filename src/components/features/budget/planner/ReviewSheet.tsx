'use client'

import type { ReactNode } from 'react'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { ModalShell } from '@/components/modals/ModalShell'
import { Button } from '@/components/ui/button'

export interface ReviewSheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  /** Shown in front of the title (a line's tinted tile). */
  lead?: ReactNode
  /** The label of the closing button under the body; omit it when the body carries the actions. */
  closeLabel?: string
  data: string
  children: ReactNode
}

/** The frame every sheet of the review shares: ModalShell, the standard sheet header, the body, one closing button. */
export function ReviewSheet({ open, onClose, title, subtitle, lead, closeLabel, data, children }: ReviewSheetProps) {
  return (
    <ModalShell open={open} onBackdropClick={onClose} padContent ariaLabel={title}>
      {open ? (
        <div className="flex flex-col gap-3 pt-1" data-sheet={data}>
          <V3SheetHeader title={title} subtitle={subtitle} leading={lead} onClose={onClose} />
          {children}
          {closeLabel ? <Button size="touch" className="w-full" onClick={onClose}>{closeLabel}</Button> : null}
        </div>
      ) : null}
    </ModalShell>
  )
}
