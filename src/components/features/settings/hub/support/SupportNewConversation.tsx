'use client'

import { useState } from 'react'
import { Bug, CreditCard, ImagePlus, Lightbulb, MessageCircleQuestion, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SelectableCard } from '@/components/ui/SelectableCard'
import { Textarea } from '@/components/ui/textarea'
import { apiFetchAuth } from '@/lib/apiBase'
import { useActionToast } from '@/components/ui/ActionToast'
import { useLocale } from '@/lib/i18n'
import { collectSupportContext } from '@/lib/support/clientContext'
import { useSupportCopy } from '@/lib/support/supportCopy'
import { MESSAGE_MIN, TOPICS, type Topic } from '@/lib/support/topics'
import { AttachmentStrip } from './AttachmentStrip'
import { useImageAttachments } from './useImageAttachments'
import type { CarriedDraft } from './types'

const TOPIC_ICON: Readonly<Record<Topic, React.ReactNode>> = { problem: <Bug />, question: <MessageCircleQuestion />, idea: <Lightbulb />, billing: <CreditCard /> }

/** Starts a conversation: one of four topics, one message, photos or a short video. The subject comes from the message; device context rides along. */
export function SupportNewConversation({ onCreated, fromRoute, draft }: { onCreated: (number: number) => void; fromRoute?: string; draft?: CarriedDraft }) {
  const copy = useSupportCopy()
  const { locale } = useLocale()
  const [topic, setTopic] = useState<Topic>('problem')
  const [message, setMessage] = useState(draft?.body ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const att = useImageAttachments(draft)
  const toast = useActionToast()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending || att.busy) return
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
      if (data.attachmentsSaved === false) toast(copy.attachNotSaved)
      att.reset()
      onCreated(data.number)
    } catch {
      setError(copy.startFailed)
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div role="radiogroup" aria-label={copy.kindLabel} className="grid grid-cols-2 gap-2">
        {TOPICS.map((t) => (
          <SelectableCard key={t} layout="tile" selected={topic === t} onClick={() => setTopic(t)} className="[&_svg]:size-5">
            {TOPIC_ICON[t]}
            <span className="text-sm font-semibold text-[var(--color-brand-text-primary)]">{copy.topics[t]}</span>
          </SelectableCard>
        ))}
      </div>
      <Textarea
        dir="auto"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={copy.messageHint}
        aria-label={copy.composer}
        rows={5}
        maxLength={5000}
        className="resize-none rounded-xl border-[var(--color-brand-border)] bg-[var(--color-brand-elevated)] px-4 py-3"
      />
      <AttachmentStrip att={att} />
      <Button type="button" variant="outline" size="touch" onClick={att.pick} disabled={att.full}>
        <ImagePlus />{copy.attach}
      </Button>
      <p className="text-xs text-[var(--color-brand-text-muted)] [text-wrap:pretty]">{copy.contextNote}</p>
      {error ? <p role="alert" className="text-sm text-[var(--color-brand-red)]">{error}</p> : null}
      <Button type="submit" size="cta-block" loading={sending} disabled={message.trim().length < MESSAGE_MIN || att.busy}>
        <Send className="rtl:-scale-x-100" />{copy.start}
      </Button>
    </form>
  )
}
