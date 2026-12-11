'use client'

import { useState } from 'react'
import { CheckCircle2, CircleDot, Clock, Lock, MessageCircleReply } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/dialog/DialogProvider'
import { useLocalizedFormatters } from '@/hooks/useLocalizedFormatters'
import { apiFetchAuth } from '@/lib/apiBase'
import { useSupportCopy } from '@/lib/support/supportCopy'
import type { UserStage } from '@/lib/support/userStage'
import { cn } from '@/lib/utils'
import type { ThreadTicket } from './types'

const ICON: Record<UserStage, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  received: Clock,
  in_progress: CircleDot,
  needs_reply: MessageCircleReply,
  resolved: CheckCircle2,
  closed: Lock,
}

const TONE: Record<UserStage, string> = {
  received: 'bg-[var(--color-brand-elevated)] text-[var(--color-brand-text-secondary)]',
  in_progress: 'bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary-ink)]',
  needs_reply: 'bg-[var(--color-brand-amber-soft)] text-[var(--color-brand-amber)]',
  resolved: 'bg-[var(--color-brand-green-soft)] text-[var(--color-brand-green)]',
  closed: 'bg-[var(--color-brand-elevated)] text-[var(--color-brand-text-muted)]',
}

/** When the conversation last changed status: the newest public event, else the ticket's own update time. */
function changedAt(t: ThreadTicket): string | undefined {
  return t.events?.at(-1)?.at ?? t.updated_at
}

/**
 * The one status card pinned above the reply bar (DECISIONS item 9): where the conversation stands and when that
 * changed. Resolved turns it into the question "Did this solve it?" with Yes, close it / No, I still need help; past the
 * reopen limit the No answer becomes "Start a new conversation". Open conversations can be closed from here.
 */
export function SupportStatusCard({ ticket, stage, onChanged, onStartNew }: { ticket: ThreadTicket; stage: UserStage; onChanged: () => Promise<void>; onStartNew: () => void }) {
  const copy = useSupportCopy()
  const fmt = useLocalizedFormatters()
  const confirm = useConfirm()
  const [busy, setBusy] = useState<'close' | 'reopen' | null>(null)
  const [failed, setFailed] = useState(false)
  const Icon = ICON[stage]
  const at = changedAt(ticket)

  const act = async (action: 'close' | 'reopen') => {
    setBusy(action)
    setFailed(false)
    try {
      const res = await apiFetchAuth(`/api/support/tickets/${ticket.number}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      // 409 means another device already moved it: the reload shows where it stands.
      if (!res.ok && res.status !== 409) throw new Error(String(res.status))
      await onChanged()
    } catch {
      setFailed(true)
    } finally {
      setBusy(null)
    }
  }

  const askClose = async () => {
    const ok = await confirm({ title: copy.closeConfirmTitle, body: copy.closeConfirmBody, confirmLabel: copy.closeConversation, cancelLabel: copy.closeConfirmKeep })
    if (ok) await act('close')
  }

  const resolved = stage === 'resolved'
  const canClose = ticket.can_close !== false && (stage === 'received' || stage === 'in_progress' || stage === 'needs_reply')

  return (
    <section aria-live="polite" aria-label={copy.stage[stage]} className="shrink-0 border-t border-[var(--color-brand-border)] bg-[var(--color-brand-card)] px-4 pt-3 pb-2 [[data-keyboard-open=true]_&]:hidden">
      <div className="flex items-start gap-3">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', TONE[stage])}>
          <Icon className="size-[1.125rem]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-[var(--color-brand-text-primary)]">
            <span>{resolved ? copy.stageNote.resolved : copy.stage[stage]}</span>
            {at ? <span className="font-mono-numbers text-[0.6875rem] font-normal text-[var(--color-brand-text-muted)]">{fmt.formatRelativeTime(at)}</span> : null}
          </p>
          {!resolved && stage !== 'closed' ? <p dir="auto" className="mt-0.5 text-left text-[0.8125rem] leading-snug text-[var(--color-brand-text-secondary)] [text-wrap:pretty]">{copy.stageNote[stage]}</p> : null}
          {resolved && ticket.can_reopen === false ? <p dir="auto" className="mt-0.5 text-left text-[0.8125rem] leading-snug text-[var(--color-brand-text-secondary)] [text-wrap:pretty]">{copy.reopenLimit}</p> : null}
        </div>
        {canClose ? (
          <Button variant="ghost" size="touch" className="-me-2 shrink-0 px-2 text-[0.8125rem] text-[var(--color-brand-text-secondary)]" loading={busy === 'close'} onClick={() => void askClose()}>
            {copy.closeConversation}
          </Button>
        ) : null}
      </div>
      {resolved ? (
        <div className="mt-3 flex flex-col gap-2 min-[420px]:flex-row min-[420px]:[&>*]:flex-1">
          <Button size="touch" loading={busy === 'close'} disabled={busy !== null} onClick={() => void act('close')}>{copy.solvedYes}</Button>
          {ticket.can_reopen === false ? (
            <Button variant="outline" size="touch" onClick={onStartNew}>{copy.startNew}</Button>
          ) : (
            <Button variant="outline" size="touch" loading={busy === 'reopen'} disabled={busy !== null} onClick={() => void act('reopen')}>{copy.solvedNo}</Button>
          )}
        </div>
      ) : null}
      {failed ? <p role="alert" className="mt-2 text-xs text-[var(--color-brand-red)]">{copy.actionFailed}</p> : null}
    </section>
  )
}
