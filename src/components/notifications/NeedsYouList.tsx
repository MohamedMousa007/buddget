'use client'

import { Check } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PendingRow } from '@/components/ui/PendingRow'
import { useT } from '@/lib/i18n'
import { PENDING_ICON, PENDING_TONE, openPending, usePending } from '@/lib/alerts/usePending'

/** The Inbox's "Needs you" tab: every kind that waits on the user as its own row, each opening what resolves it. */
export function NeedsYouList() {
  const t = useT()
  const { entries, labels } = usePending()
  if (entries.length === 0) {
    return <EmptyState variant="card" size="section" iconTone="positive" icon={<Check />} title={t.notifications.emptyState} description={t.notifications.emptyStateBody} />
  }
  return (
    <div className="flex flex-col gap-2">
      {entries.map(({ kind, count }) => (
        <PendingRow
          key={kind}
          tone={PENDING_TONE[kind]}
          icon={PENDING_ICON[kind]}
          title={labels.label(kind, count)}
          subtitle={labels.hint(kind)}
          onPress={() => openPending(kind)}
        />
      ))}
    </div>
  )
}
