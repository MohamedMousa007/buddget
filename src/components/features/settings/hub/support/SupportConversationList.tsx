'use client'

import { isToday, parseISO } from 'date-fns'
import { AlertCircle, MessageCircle, MessagesSquare, Plus, RotateCw, WifiOff } from 'lucide-react'
import { SettingsRow } from '@/components/features/settings/SettingsRow'
import { SkeletonList } from '@/components/ui/SkeletonList'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocalizedFormatters } from '@/hooks/useLocalizedFormatters'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { useSupportCopy } from '@/lib/support/supportCopy'
import { groupConversations, userStage, type UserStage } from '@/lib/support/userStage'
import type { ConversationRow } from './types'

/** First-strong isolate (U+2068 … U+2069): the text takes its own direction without reordering what sits around it. */
const isolate = (text: string) => `\u2068${text}\u2069`

export const STAGE_TONE: Record<UserStage, 'brand' | 'warn' | 'positive' | 'neutral' | 'soft'> = {
  received: 'soft',
  in_progress: 'brand',
  needs_reply: 'warn',
  resolved: 'positive',
  closed: 'neutral',
}

/** `null` while loading, `'error'` when the list did not load. */
export type ConversationRows = ConversationRow[] | null | 'error'

/**
 * The person's conversations in three groups (Needs your reply, Open, Resolved and closed), newest first in each: the
 * subject, the last line and who said it, when, the stage and an unread dot.
 */
export function SupportConversationList({ rows, onOpen, onNew, onRetry }: { rows: ConversationRows; onOpen: (n: number) => void; onNew: () => void; onRetry: () => void }) {
  const copy = useSupportCopy()
  const fmt = useLocalizedFormatters()
  const { online } = useNetworkStatus()

  if (rows === 'error') {
    return (
      <EmptyState
        icon={online ? <AlertCircle className="size-6" aria-hidden /> : <WifiOff className="size-6" aria-hidden />}
        iconTone="neutral"
        title={online ? copy.listFailed : copy.offlineList}
        action={<Button variant="outline" size="touch" onClick={onRetry}><RotateCw />{copy.retry}</Button>}
      />
    )
  }

  if (rows === null) return <div className="px-5" role="status" aria-label={copy.loading}><SkeletonList rows={4} /></div>

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<MessagesSquare className="size-6" aria-hidden />}
        title={copy.empty}
        description={copy.emptyHint}
        action={<Button size="cta-block" onClick={onNew}><Plus />{copy.newMessage}</Button>}
      />
    )
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <Button size="touch" className="w-full" onClick={onNew}><Plus />{copy.newMessage}</Button>
      {groupConversations(rows).map(({ group, rows: list }) => (
        <section key={group} aria-labelledby={`support-group-${group}`} className="mt-6">
          <h3 id={`support-group-${group}`} className="mb-2 px-1 text-xs font-semibold text-[var(--color-brand-text-secondary)]">
            {copy.groups[group]}
            <span className="ms-1.5 font-mono-numbers font-normal text-[var(--color-brand-text-muted)]">{list.length}</span>
          </h3>
          <ul className="divide-y divide-[var(--color-brand-border)] overflow-hidden rounded-2xl border border-[var(--color-brand-border)] bg-[var(--color-brand-card)]">
            {list.map((r) => {
              const stage = userStage(r)
              const who = r.last_message_from === 'staff' ? copy.team : r.last_message_from === 'user' ? copy.you : null
              // Each part in its own bidi isolate, so an Arabic label beside an English reply (or the reverse) keeps its order.
              const preview = r.last_message_preview ? `${who ? `${isolate(who)}: ` : ''}${isolate(r.last_message_preview.slice(0, 200))}` : undefined
              const at = r.last_message_at ?? r.created_at
              return (
                <li key={r.number}>
                  <SettingsRow
                    icon={MessageCircle}
                    tone={r.unread ? 1 : 'neutral'}
                    title={isolate(r.subject)}
                    subtitle={preview}
                    clamp
                    onClick={() => onOpen(r.number)}
                    trailing={
                      <span className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="flex items-center gap-1.5">
                          <span className="font-mono-numbers text-[0.6875rem] text-[var(--color-brand-text-muted)]">{isToday(parseISO(at)) ? fmt.formatTime(at) : fmt.formatDayMonth(at)}</span>
                          {r.unread ? <span className="size-2 rounded-full bg-[var(--color-brand-primary)]" role="img" aria-label={copy.unread} /> : null}
                        </span>
                        <Badge tone={STAGE_TONE[stage]} size="sm" bordered={false}>{copy.stage[stage]}</Badge>
                      </span>
                    }
                  />
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
