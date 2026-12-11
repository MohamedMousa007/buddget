'use client'

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, Check, Loader2, Plus, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useForegroundPoll } from '@/hooks/useForegroundPoll'
import { useLocalizedFormatters } from '@/hooks/useLocalizedFormatters'
import { apiFetchAuth } from '@/lib/apiBase'
import { isVideo, type Attachment } from '@/lib/support/attachments'
import { refreshSupportUnread } from '@/lib/support/openThread'
import { useSupportCopy } from '@/lib/support/supportCopy'
import { replyFailure, userStage } from '@/lib/support/userStage'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn } from '@/lib/utils'
import { SupportComposer } from './SupportComposer'
import { SupportCsat } from './SupportCsat'
import { SupportStatusCard } from './SupportStatusCard'
import { SignedImage } from './SignedImage'
import { PHOTO_ONLY_BODY, type CarriedDraft, type PendingMessage, type ThreadMessage, type ThreadTicket } from './types'

const POLL_MS = 15_000

interface Bubble {
  key: string
  mine: boolean
  name: string | null
  body: string
  at: string
  images: Array<{ src: string; video: boolean }>
  pending?: PendingMessage
}

const dayKey = (iso: string) => new Date(iso).toDateString()

/**
 * One conversation as a chat: day separators, grouped bubbles, sending and failed states. Below it, the status card and the
 * reply bar stay pinned; past the reopen limit or once closed, the reply bar gives way to "Start a new conversation".
 */
export function SupportThread({ number, onTicket, onStartNew, onDirtyChange }: { number: number; onTicket: (t: ThreadTicket) => void; onStartNew: (draft?: CarriedDraft) => void; onDirtyChange?: (dirty: boolean) => void }) {
  const copy = useSupportCopy()
  const fmt = useLocalizedFormatters()
  const [ticket, setTicket] = useState<ThreadTicket | null>(null)
  const [messages, setMessages] = useState<ThreadMessage[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [pending, setPending] = useState<PendingMessage[]>([])
  /** Rated in this view: the CSAT card stays to say thanks even after the next poll reports it answered. */
  const [rated, setRated] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const seen = useRef(0)
  /** The view sits at the newest message: content that grows later (a photo loading, the status card) keeps it there. */
  const pinned = useRef(true)

  const load = useCallback(
    () =>
      apiFetchAuth(`/api/support/tickets/${number}`, { cache: 'no-store' })
        .then((res) => (res.ok ? (res.json() as Promise<{ ticket: ThreadTicket; messages: ThreadMessage[] }>) : Promise.reject(new Error(String(res.status)))))
        .then((data) => {
          setTicket(data.ticket)
          setMessages((prev) => {
            // Opening the thread (or a new reply arriving while it is open) moved the read mark on the server: the badge follows.
            if (!prev || data.messages.length !== prev.length) void refreshSupportUnread()
            return data.messages
          })
          setFailed(false)
          onTicket(data.ticket)
        })
        .catch(() => setFailed(true)),
    [number, onTicket],
  )

  useEffect(() => {
    void load()
  }, [load])
  useForegroundPoll(() => void load(), POLL_MS, true)

  const bubbles: Bubble[] = [
    ...(messages ?? []).map((m) => ({
      key: m.id,
      mine: m.author_type === 'user',
      name: m.author_type === 'staff' ? m.author_name : null,
      body: m.attachments.length && m.body === PHOTO_ONLY_BODY ? '' : m.body,
      at: m.created_at,
      images: m.attachments.map((a) => ({ src: a.url, video: isVideo(a.mime) })),
    })),
    ...pending.map((p) => ({ key: p.localId, mine: true, name: null, body: p.body, at: p.created_at, images: p.previews.map((src, k) => ({ src, video: isVideo(p.attachments[k]?.mime ?? '') })), pending: p })),
  ]

  // Follow the conversation to its newest message whenever one arrives.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el || bubbles.length === seen.current) return
    seen.current = bubbles.length
    el.scrollTop = el.scrollHeight
    pinned.current = true
  })

  const hasMessages = messages !== null
  useEffect(() => {
    const el = scrollRef.current
    const content = contentRef.current
    if (!el || !content || typeof ResizeObserver === 'undefined') return
    const follow = new ResizeObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight
    })
    follow.observe(el)
    follow.observe(content)
    return () => follow.disconnect()
  }, [hasMessages])

  const post = useCallback(
    async (p: PendingMessage) => {
      setPending((list) => list.map((x) => (x.localId === p.localId ? { ...x, state: 'sending' } : x)))
      try {
        const res = await apiFetchAuth(`/api/support/tickets/${number}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: p.body, attachments: p.attachments }),
        })
        const refused = res.ok ? null : replyFailure(res.status, await res.json().catch(() => null))
        if (refused === 'closed' || refused === 'reopen_limit') {
          // Closed (or reopened too often) meanwhile: the message stays on screen, marked, and can move to a new conversation with its attachments.
          setPending((list) => list.map((x) => (x.localId === p.localId ? { ...x, state: 'closed' } : x)))
          await load()
          return
        }
        if (refused) throw new Error(String(res.status))
        await load()
        // React batches this with the reload's state, so the sent message never shows twice.
        setPending((list) => list.filter((x) => x.localId !== p.localId))
      } catch {
        setPending((list) => list.map((x) => (x.localId === p.localId ? { ...x, state: 'failed' } : x)))
      }
    },
    [number, load],
  )

  const send = (body: string, attachments: Attachment[], previews: string[]) => {
    const p: PendingMessage = { localId: crypto.randomUUID(), body, attachments, previews, state: 'sending', created_at: new Date().toISOString() }
    setPending((list) => [...list, p])
    void post(p)
  }

  if (!messages) {
    return failed ? (
      <EmptyState
        icon={<AlertCircle className="size-6" aria-hidden />}
        iconTone="neutral"
        title={copy.loadFailed}
        action={<Button variant="outline" size="touch" onClick={() => void load()}><RotateCw />{copy.retry}</Button>}
      />
    ) : (
      <div className="grid flex-1 place-items-center p-8 text-[var(--color-brand-text-muted)]" role="status">
        <Loader2 className="size-6 animate-spin" aria-hidden />
        <span className="sr-only">{copy.loading}</span>
      </div>
    )
  }

  const stage = ticket ? userStage(ticket) : null
  const replyOpen = ticket?.can_reply !== false && !(stage === 'resolved' && ticket?.can_reopen === false)

  return (
    <>
      <div ref={scrollRef} onScroll={(e) => { const el = e.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48 }} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-3" aria-live="polite" aria-relevant="additions">
        <div ref={contentRef}>
        <ol className="flex flex-col">
          {bubbles.map((b, i) => {
            const prev = bubbles[i - 1]
            const newDay = !prev || dayKey(prev.at) !== dayKey(b.at)
            const runStart = newDay || !prev || prev.mine !== b.mine || prev.name !== b.name
            const next = bubbles[i + 1]
            const runEnd = !next || next.mine !== b.mine || next.name !== b.name || dayKey(next.at) !== dayKey(b.at)
            return (
              <Fragment key={b.key}>
                {newDay ? (
                  <li className="my-3 flex justify-center" aria-hidden={false}>
                    <span className="rounded-full bg-[var(--color-brand-elevated)] px-3 py-1 text-[0.6875rem] font-semibold text-[var(--color-brand-text-secondary)]">{fmt.groupByDate(b.at)}</span>
                  </li>
                ) : null}
                <li className={cn('flex max-w-[82%] flex-col', b.mine ? 'self-end items-end' : 'self-start items-start', runStart ? 'mt-3' : 'mt-0.5')}>
                  {runStart && !b.mine ? (
                    <span className="mb-1 px-1 text-xs font-semibold text-[var(--color-brand-text-secondary)]">
                      {b.name ?? copy.team}
                    </span>
                  ) : null}
                  {b.images.length ? (
                    <div className={cn('mb-1 grid gap-1', b.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
                      {b.images.map(({ src, video }, k) =>
                        video ? (
                          <video key={`${b.key}-${k}`} src={src} controls playsInline preload="metadata" aria-label={`${copy.video} ${k + 1}`} className="max-h-64 w-full rounded-xl bg-black" />
                        ) : (
                          <a key={`${b.key}-${k}`} href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl" aria-label={`${copy.photo} ${k + 1}`}>
                            <SignedImage src={src} className="max-h-48 w-full object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10" />
                          </a>
                        ),
                      )}
                    </div>
                  ) : null}
                  {b.body ? (
                    <p
                      dir="auto"
                      className={cn(
                        'whitespace-pre-wrap break-words px-3.5 py-2 text-[0.9375rem] leading-snug [text-wrap:pretty]',
                        b.mine
                          ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)] rounded-2xl'
                          : 'bg-[var(--color-brand-elevated)] text-[var(--color-brand-text-primary)] rounded-2xl',
                        b.mine && !runEnd && 'rounded-ee-md',
                        b.mine && !runStart && 'rounded-se-md',
                        !b.mine && !runEnd && 'rounded-es-md',
                        !b.mine && !runStart && 'rounded-ss-md',
                        b.pending?.state === 'sending' && 'opacity-70',
                      )}
                    >
                      {b.body}
                    </p>
                  ) : null}
                  {b.pending?.state === 'closed' ? (
                    <span className="mt-0.5 flex flex-col items-end gap-0.5 px-1">
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--color-brand-red)]"><AlertCircle className="size-3.5" aria-hidden />{copy.closedNotSent}</span>
                      <Button variant="link" size="sm" className="h-auto px-0 text-xs" onClick={() => onStartNew({ body: b.pending!.body, attachments: b.pending!.attachments, previews: b.pending!.previews })}>
                        {copy.startNew}
                      </Button>
                    </span>
                  ) : b.pending?.state === 'failed' ? (
                    <Button variant="link" size="sm" className="mt-0.5 h-auto gap-1 px-1 text-xs text-[var(--color-brand-red)]" onClick={() => void post(b.pending!)}>
                      <AlertCircle className="size-3.5" aria-hidden />
                      {copy.failed}. {copy.retry}
                    </Button>
                  ) : runEnd ? (
                    <span className="mt-1 inline-flex items-center gap-1 px-1 font-mono-numbers text-[0.6875rem] text-[var(--color-brand-text-muted)]">
                      {b.pending ? copy.sending : fmt.formatTime(b.at)}
                      {b.mine && !b.pending ? <Check className="size-3" aria-hidden /> : null}
                    </span>
                  ) : null}
                </li>
              </Fragment>
            )
          })}
        </ol>
        {(ticket?.can_rate && stage === 'closed') || rated ? <div className="mt-5"><SupportCsat number={number} onDone={() => setRated(true)} /></div> : null}
        </div>
      </div>
      {ticket && stage ? <SupportStatusCard ticket={ticket} stage={stage} onChanged={load} onStartNew={() => onStartNew()} /> : null}
      {replyOpen ? (
        <SupportComposer onSend={send} onDirtyChange={onDirtyChange} />
      ) : (
        <div className="shrink-0 bg-[var(--color-brand-card)] px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button size="touch" className="w-full" onClick={() => onStartNew()}><Plus />{copy.startNew}</Button>
        </div>
      )}
    </>
  )
}
