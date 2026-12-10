'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { ModalShell, useDismissGuard } from '@/components/modals/ModalShell'
import { V3SheetHeader } from '@/components/features/savings-v3/V3SheetHeader'
import { Badge } from '@/components/ui/badge'
import { IconButton } from '@/components/ui/IconButton'
import { useConfirm } from '@/components/ui/dialog/DialogProvider'
import { useForegroundPoll } from '@/hooks/useForegroundPoll'
import { apiFetchAuth } from '@/lib/apiBase'
import { useSupportThreadStore } from '@/lib/support/openThread'
import { useSupportCopy } from '@/lib/support/supportCopy'
import { userStage } from '@/lib/support/userStage'
import { STAGE_TONE, SupportConversationList, type ConversationRows } from './SupportConversationList'
import { SupportNewConversation } from './SupportNewConversation'
import { SupportThread } from './SupportThread'
import type { CarriedDraft, ConversationRow, ThreadTicket } from './types'

const POLL_MS = 15_000

type View = { kind: 'list' } | { kind: 'new'; draft?: CarriedDraft } | { kind: 'thread'; number: number }

/**
 * Help and feedback as one place: the conversation list, a new message, and each thread as a chat. Opens on a thread
 * when a push or notification asked for one, or on a new message when the caller says so.
 */
export function SupportMessagesSheet({ open, onClose, startNew = false }: { open: boolean; onClose: () => void; startNew?: boolean }) {
  // Every opening starts fresh (list, new message or the requested thread); closing keeps the content for the exit animation.
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSession((n) => n + 1)
  }
  return (
    <ModalShell open={open} onBackdropClick={onClose} zIndexClassName="z-[110]" scrollChild panelClassName="h-[88dvh] md:h-[min(720px,88dvh)] md:w-[480px]">
      <SheetBody key={session} open={open} onClose={onClose} startNew={startNew} />
    </ModalShell>
  )
}

function SheetBody({ open, onClose, startNew }: { open: boolean; onClose: () => void; startNew: boolean }) {
  const copy = useSupportCopy()
  const confirm = useConfirm()
  const pending = useSupportThreadStore((s) => s.pending)
  const [view, setView] = useState<View>(() => (pending !== null ? { kind: 'thread', number: pending } : startNew ? { kind: 'new' } : { kind: 'list' }))
  const [rows, setRows] = useState<ConversationRows>(null)
  const [ticket, setTicket] = useState<ThreadTicket | null>(null)
  /** Unsent words or attachments in the open view: leaving asks first, so a back press never throws them away. */
  const dirty = useRef(false)
  const asking = useRef<Promise<boolean> | null>(null)
  const setDirty = useCallback((d: boolean) => { dirty.current = d }, [])

  // A tapped push or notification row, even while the sheet is already open, switches to that thread.
  if (open && pending !== null && !(view.kind === 'thread' && view.number === pending)) {
    dirty.current = false
    setView({ kind: 'thread', number: pending })
    setTicket(null)
  }
  useEffect(() => {
    if (open && pending !== null) useSupportThreadStore.setState({ pending: null })
  }, [open, pending])

  const loadList = useCallback(
    () =>
      apiFetchAuth('/api/support/tickets', { cache: 'no-store' })
        .then((res) => (res.ok ? (res.json() as Promise<{ tickets: ConversationRow[]; unread: number }>) : Promise.reject(new Error(String(res.status)))))
        .then((data) => {
          setRows(data.tickets)
          useSupportThreadStore.setState({ unread: data.unread })
        })
        // A list already on screen stays through a failed poll; only a first load shows the error.
        .catch(() => setRows((r) => (Array.isArray(r) ? r : 'error'))),
    [],
  )

  useEffect(() => {
    if (!open) return
    void loadList()
  }, [open, loadList])
  useForegroundPoll(() => void loadList(), POLL_MS, open && view.kind === 'list')

  // A second back or Escape while the question is up waits for the same answer instead of queueing another dialog.
  const leaveOk = useCallback(async () => {
    if (!dirty.current) return true
    asking.current ??= confirm({ title: copy.discardTitle, body: copy.discardBody, confirmLabel: copy.discard, cancelLabel: copy.keepWriting, destructive: true }).finally(() => {
      asking.current = null
    })
    const ok = await asking.current
    if (ok) dirty.current = false
    return ok
  }, [confirm, copy])

  const go = (next: View) => {
    dirty.current = false
    setView(next)
  }

  const back = async () => {
    if (!(await leaveOk())) return
    go({ kind: 'list' })
    setTicket(null)
    setRows((r) => (r === 'error' ? null : r))
    void loadList()
  }

  const close = async () => {
    if (await leaveOk()) onClose()
  }

  // Backdrop, swipe, Escape and Android back all route here: with a draft, ask before closing.
  useDismissGuard(() => {
    if (!dirty.current) return false
    void close()
    return true
  })

  const title = view.kind === 'thread' ? (ticket?.subject ?? copy.conversations) : view.kind === 'new' ? copy.newMessage : copy.conversations
  const leading = view.kind === 'list' ? null : (
    <IconButton onClick={() => void back()} aria-label={copy.back} variant="tinted" size="sm" shape="round">
      <ArrowLeft className="h-full w-full rtl:rotate-180" />
    </IconButton>
  )
  const stage = ticket ? userStage(ticket) : null

  return (
    <>
      <V3SheetHeader onClose={() => void close()} leading={leading}>
        <V3SheetHeader.Title size="compact">{title}</V3SheetHeader.Title>
        {view.kind === 'thread' && ticket && stage ? (
          <V3SheetHeader.Subtitle>
            <span className="inline-flex items-center gap-2">
              <bdi className="font-mono-numbers">#{ticket.number}</bdi>
              <Badge tone={STAGE_TONE[stage]} size="sm" bordered={false}>{copy.stage[stage]}</Badge>
            </span>
          </V3SheetHeader.Subtitle>
        ) : null}
      </V3SheetHeader>
      {view.kind === 'thread' ? (
        <SupportThread key={view.number} number={view.number} onTicket={setTicket} onDirtyChange={setDirty} onStartNew={(draft) => go({ kind: 'new', draft })} />
      ) : view.kind === 'new' ? (
        <SupportNewConversation draft={view.draft} onDirtyChange={setDirty} onCreated={(n) => { go({ kind: 'thread', number: n }); void loadList() }} />
      ) : (
        <SupportConversationList rows={rows} onOpen={(n) => go({ kind: 'thread', number: n })} onNew={() => go({ kind: 'new' })} onRetry={() => { setRows(null); void loadList() }} />
      )}
    </>
  )
}
