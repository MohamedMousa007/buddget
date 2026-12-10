'use client'

import { useEffect, useId, useState } from 'react'
import { Bug, CreditCard, Lightbulb, MessageCircleQuestion, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { Textarea } from '@/components/ui/textarea'
import { useActionToast } from '@/components/ui/ActionToast'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { apiFetchAuth } from '@/lib/apiBase'
import { useLocale } from '@/lib/i18n'
import { collectSupportContext } from '@/lib/support/clientContext'
import { useSupportCopy } from '@/lib/support/supportCopy'
import { MESSAGE_MIN, TOPICS, type Topic } from '@/lib/support/topics'
import { submitBlocker } from '@/lib/support/userStage'
import { cn } from '@/lib/utils'
import { AttachmentStrip } from './AttachmentStrip'
import { useImageAttachments } from './useImageAttachments'
import type { CarriedDraft } from './types'

const TOPIC_ICON: Readonly<Record<Topic, React.ReactNode>> = { problem: <Bug />, question: <MessageCircleQuestion />, idea: <Lightbulb />, billing: <CreditCard /> }

/**
 * Starts a conversation: pick one of four topics (no default), write one message, add photos or a short video. The
 * subject comes from the message and device context rides along. The send button is pinned in the sheet footer, so it
 * stays above the keyboard and its accessory bar.
 */
export function SupportNewConversation({ onCreated, fromRoute, draft, onDirtyChange }: { onCreated: (number: number) => void; fromRoute?: string; draft?: CarriedDraft; onDirtyChange?: (dirty: boolean) => void }) {
  const copy = useSupportCopy()
  const { locale } = useLocale()
  const { online } = useNetworkStatus()
  const [topic, setTopic] = useState<Topic | null>(null)
  const [message, setMessage] = useState(draft?.body ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const att = useImageAttachments(draft)
  const toast = useActionToast()
  const ids = { topic: useId(), message: useId(), counter: useId(), attachments: useId(), hint: useId() }

  const blocker = submitBlocker({ topic, message, uploading: att.busy, online })
  const left = Math.max(0, MESSAGE_MIN - message.trim().length)
  const dirty = message.trim().length > 0 || att.items.length > 0
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending || blocker || !topic) return
    setSending(true)
    setError(null)
    try {
      const context = await collectSupportContext(locale, fromRoute)
      const res = await apiFetchAuth('/api/support/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, message, context, attachments: att.ready }),
      })
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as { number?: number; attachmentsSaved?: boolean }
      if (!data.number) throw new Error('no number')
      toast(data.attachmentsSaved === false ? copy.attachNotSaved : copy.sent)
      att.reset()
      onDirtyChange?.(false)
      onCreated(data.number)
    } catch {
      setError(copy.startFailed)
    } finally {
      setSending(false)
    }
  }

  const hint = blocker === 'topic' ? copy.pickTopic : blocker === 'offline' ? copy.offlineSend : null

  return (
    <form onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-y-contain px-5 pt-1 pb-4">
        <fieldset className="space-y-2.5">
          <legend id={ids.topic} dir="auto" className="mb-2.5 text-left text-sm font-semibold text-[var(--color-brand-text-primary)]">{copy.kindLabel}</legend>
          <div role="radiogroup" aria-labelledby={ids.topic} className="grid grid-cols-2 gap-2.5">
            {TOPICS.map((t) => (
              <SelectableCard key={t} layout="stack" selected={topic === t} onClick={() => setTopic(t)} className="min-h-[5.5rem] gap-1.5 p-3.5">
                <span
                  className={cn(
                    'grid size-8 place-items-center rounded-lg transition-colors [&_svg]:size-[1.125rem]',
                    topic === t ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)]' : 'bg-[var(--color-brand-card)] text-[var(--color-brand-text-secondary)]',
                  )}
                  aria-hidden
                >
                  {TOPIC_ICON[t]}
                </span>
                <span className="text-sm font-semibold leading-tight text-[var(--color-brand-text-primary)]">{copy.topics[t]}</span>
                <span dir="auto" className="text-xs leading-snug text-[var(--color-brand-text-secondary)] [text-wrap:pretty]">{copy.topicHints[t]}</span>
              </SelectableCard>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2">
          <label htmlFor={ids.message} className="block text-sm font-semibold text-[var(--color-brand-text-primary)]">{copy.messageLabel}</label>
          <Textarea
            id={ids.message}
            dir="auto"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={copy.messageHint}
            aria-describedby={ids.counter}
            rows={5}
            maxLength={5000}
            className="min-h-32 resize-none rounded-xl border-[var(--color-brand-border)] bg-[var(--color-brand-elevated)] px-4 py-3 text-[0.9375rem] leading-relaxed"
          />
          <p id={ids.counter} className="flex justify-between gap-3 text-xs text-[var(--color-brand-text-muted)]">
            <span dir="auto" className="text-left [text-wrap:pretty]">{copy.stageNote.received}</span>
            {left > 0 && message.length > 0 ? <span className="shrink-0 font-mono-numbers" aria-live="polite">{copy.moreChars(left)}</span> : null}
          </p>
        </div>

        <div className="space-y-1.5">
          <p id={ids.attachments} className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[var(--color-brand-text-primary)]">{copy.attachmentsLabel}</span>
            <span dir="auto" className="text-left text-xs text-[var(--color-brand-text-muted)]">{copy.attachLimits}</span>
          </p>
          <div role="group" aria-labelledby={ids.attachments}>
            <AttachmentStrip att={att} addTile />
          </div>
        </div>

        <p dir="auto" className="text-left text-xs leading-snug text-[var(--color-brand-text-muted)] [text-wrap:pretty]">{copy.contextNote}</p>
      </div>

      <div className="sheet-cta shrink-0 space-y-2 border-t border-[var(--color-brand-border)] bg-[var(--color-brand-card)] px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error ? <p role="alert" dir="auto" className="text-left text-sm text-[var(--color-brand-red)]">{error}</p> : hint ? <p id={ids.hint} dir="auto" className="text-center text-xs text-[var(--color-brand-text-muted)]">{hint}</p> : null}
        <Button type="submit" size="cta-block" loading={sending} disabled={blocker !== null} aria-describedby={hint && !error ? ids.hint : undefined}>
          {sending ? null : <Send className="rtl:-scale-x-100" aria-hidden />}{copy.start}
        </Button>
      </div>
    </form>
  )
}
