'use client'

import { ModalShell } from '@/components/modals/ModalShell'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { SetupChecklist } from '@/components/features/setup/SetupChecklist'
import { TourChecklist } from '@/components/features/setup/TourChecklist'
import { useFinishSetup } from '@/hooks/useFinishSetup'
import { useT } from '@/lib/i18n'
import { useTourCopy } from '@/lib/i18n/tourCopy'

/** The setup checklist as a bottom sheet; opened from the profile menu's "Finish setup" row. Under the tour, its stops. */
export function SetupChecklistSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const tourCopy = useTourCopy()
  const { tour } = useFinishSetup()
  return (
    <ModalShell open={open} onBackdropClick={onClose} padContent>
      <V3SheetHeader title={tour ? tourCopy.setup.title : t.setup.title} onClose={onClose} />
      {tour ? <TourChecklist onNavigate={onClose} className="border-0 p-0" /> : <SetupChecklist onNavigate={onClose} className="border-0 p-0" hideTitle />}
    </ModalShell>
  )
}
