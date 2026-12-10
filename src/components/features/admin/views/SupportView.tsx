'use client'

import { useState } from 'react'
import { ArrowLeft, Lock, Plus, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SelectField } from '@/components/ui/SelectField'
import { adminNavigate, useAdminRoute } from '../adminRouter'
import { adminPost, errorMessage, useAdminQuery } from '../adminClient'
import { ago, dateTime } from '../format'
import { useForegroundPoll } from '@/hooks/useForegroundPoll'
import { slaTone } from '@/lib/support/conversation'
import { formatDuration, slaPill } from '@/lib/support/sla'
import { mentionToken } from '@/lib/support/mentions'
import { draftTitle } from '@/lib/support/linearLink'
import { SignedImage } from '@/components/features/settings/hub/support/SignedImage'
import { useAdminAction } from '../useAdminAction'
import { AdminSheet } from '../ui/AdminSheet'
import { DataTable, type Column } from '../ui/DataTable'
import { Field, Toolbar } from '../ui/Field'
import { KpiGrid, StatTile } from '../ui/Kpi'
import { KeyValue, Loading, Notice, PageHeader, Panel } from '../ui/Panel'
import { Pill, StatusPill } from '../ui/Pill'
import type { AdminStatus } from '../types'

interface Ticket {
  id: string; number: number; user_id: string | null; requester_email: string | null; subject: string; category: string
  priority: string; status: string; assignee_id: string | null; source: string; tags: string[]
  kind: string; severity: string; votes: number; board_state: string; board_title: string | null; board_summary: string | null; triage_state: string; linear_issue_id?: string | null; linear_issue_url: string | null; sla_first_response_due: string | null; sla_resolution_due: string | null; sla_paused_at?: string | null
  priority_suggested?: string | null; priority_reasons?: string[] | null; reopen_count?: number
  created_at: string; updated_at: string; first_response_at: string | null; resolved_at: string | null
  last_message_at: string | null; last_message_from: string | null; last_message_preview: string | null
  unread?: boolean; needs_reply?: boolean; waiting_since?: string | null
  csat_rating: number | null; csat_comment?: string | null; csat_at?: string | null
  platform?: string | null; app_version?: string | null; context?: Record<string, unknown> | null
}
interface ListData { tickets: Ticket[]; staff: Array<{ id: string; name: string }>; counts: Record<string, number>; me: string }
interface Message { id: string; author_type: string; author_label: string | null; body: string; internal: boolean; created_at: string; attachments?: Array<{ url: string; mime: string }> }
interface Detail { ticket: Ticket; messages: Message[]; collaborators: string[]; staff: Array<{ id: string; name: string }>; me: string; linearDraftAvailable: boolean }

const VIEWS = [
  { value: 'needs_reply', label: 'Needs reply' }, { value: 'active', label: 'Active' }, { value: 'mine', label: 'Mine' }, { value: 'unassigned', label: 'Unassigned' }, { value: 'triage', label: 'Needs triage' }, { value: 'stale', label: 'Stale' },
  { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' },
] as const
const STATUS_LABEL: Record<string, string> = { open: 'Open', in_progress: 'In progress', pending: 'Waiting on user', resolved: 'Resolved', closed: 'Closed' }
const PRIORITY_LABEL: Record<string, string> = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' }
const CATEGORY_LABEL: Record<string, string> = { general: 'General', bug: 'Bug', sms: 'SMS', sync: 'Sync', billing: 'Billing', account: 'Account', feature: 'Feature', other: 'Other' }
const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))
const PRIORITIES = options(PRIORITY_LABEL)
const STATUSES = options(STATUS_LABEL)
const CATEGORIES = options(CATEGORY_LABEL)
const SLA_PILL = { ok: 'neutral', warn: 'warn', breach: 'bad' } as const
const AFTER_SEND = [{ value: 'wait', label: 'Then wait for the user' }, { value: 'progress', label: 'Then keep in progress' }, { value: 'resolve', label: 'Then resolve' }]
const CONTEXT_LABELS: Array<[string, string]> = [['osVersion', 'OS'], ['device', 'Device'], ['route', 'Screen'], ['locale', 'Language'], ['timezone', 'Time zone']]

/** How long the user has waited for the team, coloured past 24h (warn) and 48h (breach). */
function Waiting({ since, now }: { since: string | null | undefined; now: number }) {
  if (!since) return <span className="text-[var(--color-brand-text-muted)]">—</span>
  return <span title={dateTime(since)}><Pill tone={SLA_PILL[slaTone(since, now)]}>{ago(since)}</Pill></span>
}

export default function SupportView({ status }: { status: AdminStatus }) {
  const route = useAdminRoute()
  if (route.params.ticket) return <TicketDetail id={route.params.ticket} status={status} />
  return <TicketList status={status} />
}

function TicketList({ status }: { status: AdminStatus }) {
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('needs_reply')
  const [now] = useState(() => Date.now())
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const { data, error, loading, refresh } = useAdminQuery<ListData>(`/api/admin/support/tickets?view=${view}${q ? `&q=${encodeURIComponent(q)}` : ''}`)
  const canReply = (status.permissions ?? []).some((p) => p === '*' || p === 'support.reply')
  const names = new Map(data?.staff.map((s) => [s.id, s.name]))

  const columns: Column<Ticket>[] = [
    {
      key: 'subject', header: 'Ticket', cell: (t) => (
        <div className="flex min-w-0 items-start gap-2">
          <span className={t.unread ? 'mt-1.5 size-2 shrink-0 rounded-full bg-[var(--color-brand-primary)]' : 'mt-1.5 size-2 shrink-0'} role={t.unread ? 'img' : undefined} aria-label={t.unread ? 'Unread reply' : undefined} />
          <div className="min-w-0">
            <p className={`truncate text-[var(--color-brand-text-primary)] ${t.unread ? 'font-semibold' : 'font-medium'}`}><span className="font-mono-numbers text-[var(--color-brand-text-muted)]">#{t.number}</span> {t.subject}</p>
            {t.last_message_preview ? <p dir="auto" className="truncate text-xs text-[var(--color-brand-text-secondary)]">{t.last_message_from === 'staff' ? 'Team: ' : ''}{t.last_message_preview}</p> : null}
            <p className="truncate text-xs text-[var(--color-brand-text-muted)]">{t.requester_email ?? 'No email'} · {t.kind} · {t.category}{t.severity === 'high' || t.severity === 'critical' ? ` · ${t.severity}` : ''}{t.csat_rating ? ` · CSAT ${t.csat_rating > 0 ? '+' : '−'}` : ''}</p>
          </div>
        </div>
      ),
    },
    { key: 'waiting', header: 'Waiting', cell: (t) => <Waiting since={t.waiting_since} now={now} /> },
    { key: 'status', header: 'Status', cell: (t) => <StatusPill status={t.status} label={STATUS_LABEL[t.status]} /> },
    { key: 'priority', header: 'Priority', cell: (t) => <StatusPill status={t.priority} label={PRIORITY_LABEL[t.priority]} /> },
    { key: 'assignee', header: 'Owner', cell: (t) => <span className="text-[var(--color-brand-text-secondary)]">{t.assignee_id ? (names.get(t.assignee_id) ?? 'Teammate') : <span className="text-[var(--color-brand-amber)]">Unassigned</span>}</span> },
    { key: 'source', header: 'Source', wide: true, cell: (t) => <Pill>{t.source.replace('_', ' ')}</Pill> },
    { key: 'age', header: 'Opened', cell: (t) => <span className="text-[var(--color-brand-text-secondary)]">{ago(t.created_at)}</span> },
  ]

  return (
    <>
      <PageHeader title="Support desk" description="Every request from users, whether it came from the app, email or the SMS error queue." actions={canReply ? <Button size="touch" onClick={() => setCreating(true)}><Plus />New ticket</Button> : undefined} />
      <div className="space-y-6">
        {data ? (
          <KpiGrid>
            <StatTile compact label="Needs reply" value={data.counts.needsReply ?? 0} tone={data.counts.needsReply ? 'negative' : 'default'} />
            <StatTile compact label="Active" value={data.counts.active ?? 0} />
            <StatTile compact label="Mine" value={data.counts.mine ?? 0} />
            <StatTile compact label="Unassigned" value={data.counts.unassigned ?? 0} tone={data.counts.unassigned ? 'negative' : 'default'} />
            <StatTile compact label="Urgent" value={data.counts.urgent ?? 0} tone={data.counts.urgent ? 'negative' : 'default'} />
          </KpiGrid>
        ) : null}
        <Panel flush>
          <Toolbar>
            <div className="overflow-x-auto"><SegmentedControl ariaLabel="Ticket view" options={VIEWS} value={view} onChange={setView} fill={false} /></div>
            <Input aria-label="Search tickets" placeholder="Search subject or email" value={q} onChange={(e) => setQ(e.target.value)} className="h-10 min-w-[200px] flex-1" />
          </Toolbar>
          {error ? <div className="p-5"><Notice tone="negative">{error}</Notice></div> : null}
          <DataTable
            rows={data?.tickets ?? []} columns={columns} rowKey={(t) => t.id} loading={loading}
            onRowClick={(t) => adminNavigate('support', { ticket: t.id })}
            empty={<div className="px-5 py-12 text-center text-sm text-[var(--color-brand-text-muted)]">{view === 'needs_reply' ? 'Nobody is waiting on us. Every conversation has the team’s latest word.' : 'Inbox zero. Nothing in this view.'}</div>}
          />
        </Panel>
      </div>
      <NewTicket open={creating} onClose={() => setCreating(false)} onDone={refresh} />
    </>
  )
}

function NewTicket({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState('')
  const [category, setCategory] = useState('general')
  const [priority, setPriority] = useState('normal')
  const { run, busy } = useAdminAction('/api/admin/support/tickets', onDone)
  return (
    <AdminSheet open={open} title="New ticket" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Subject"><Input size="brand" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
        <Field label="What happened?"><Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="User id (optional)" hint="Paste from a profile to link the ticket."><Input size="brand" value={userId} onChange={(e) => setUserId(e.target.value)} className="font-mono-numbers text-sm" /></Field>
          <Field label="Contact email (optional)"><Input size="brand" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Category"><SelectField aria-label="Category" value={category} onChange={setCategory} items={CATEGORIES} className="h-12 w-full" /></Field>
          <Field label="Priority"><SelectField aria-label="Priority" value={priority} onChange={setPriority} items={PRIORITIES} className="h-12 w-full" /></Field>
        </div>
        <Button size="cta-block" loading={busy === 'new'} disabled={subject.trim().length < 3 || !message.trim()} onClick={async () => {
          const ok = await run('new', { subject, message, email: email || undefined, userId: userId || undefined, category, priority }, { success: 'Ticket created' })
          if (ok) { setSubject(''); setMessage(''); setEmail(''); setUserId(''); onClose() }
        }}>Create ticket</Button>
      </div>
    </AdminSheet>
  )
}

function TicketDetail({ id, status }: { id: string; status: AdminStatus }) {
  const detail = useAdminQuery<Detail>(`/api/admin/support/tickets/${id}`)
  const [text, setText] = useState('')
  const [internal, setInternal] = useState(false)
  const [then, setThen] = useState('wait')
  const [linearRef, setLinearRef] = useState('')
  const [now] = useState(() => Date.now())
  const [savingMacro, setSavingMacro] = useState(false)
  const macros = useAdminQuery<{ macros: Array<{ title: string; body: string }> }>('/api/admin/support/macros')
  const reload = async () => { await detail.refresh() }
  // A user reply lands while the ticket is open: pick it up without a reload.
  useForegroundPoll(() => void detail.refresh(), 30_000, true)
  const { run, busy } = useAdminAction(`/api/admin/support/tickets/${id}`, reload)
  const perms = new Set(status.permissions ?? [])
  const can = (p: string) => perms.has('*') || perms.has(p)

  if (detail.error && !detail.data) return <><BackLink /><Notice tone="negative">{detail.error}</Notice></>
  if (!detail.data) return <><BackLink /><Loading rows={6} /></>
  const { ticket, messages, collaborators, staff, me, linearDraftAvailable } = detail.data
  const canReply = can('support.reply')
  const nameOf = (sid: string | null) => staff.find((s) => s.id === sid)?.name ?? 'Former teammate'
  const sla = slaPill(ticket, now)
  // The tab opens on the click (popup blockers allow it), then loads the draft link the server signs with a fresh nonce.
  const openLinearDraft = async () => {
    const tab = window.open('about:blank', '_blank')
    if (tab) tab.opener = null
    const ok = await run('linear_draft', { op: 'linear_draft' }, { success: 'Opened in Linear', then: (res) => { const url = (res as { url?: string | null }).url; if (!url) return; if (tab) tab.location.href = url; else window.open(url, '_blank', 'noopener') } })
    if (!ok) tab?.close()
  }

  return (
    <>
      <BackLink />
      <PageHeader title={`#${ticket.number} · ${ticket.subject}`} description={`Opened ${dateTime(ticket.created_at)}`} actions={<div className="flex flex-wrap items-center gap-2"><StatusPill status={ticket.status} label={STATUS_LABEL[ticket.status]} /><StatusPill status={ticket.priority} label={PRIORITY_LABEL[ticket.priority]} />{sla.tone === 'paused' ? <Pill>SLA paused</Pill> : sla.tone !== 'none' ? <span title={dateTime(sla.dueAt)}><Pill tone={SLA_PILL[sla.tone]}>{sla.which === 'first' ? 'First reply' : 'Resolve'} {sla.msLeft >= 0 ? `in ${formatDuration(sla.msLeft)}` : `${formatDuration(-sla.msLeft)} late`}</Pill></span> : null}{ticket.linear_issue_url ? <a href={ticket.linear_issue_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm text-[var(--color-brand-primary)]">Linear</a> : null}</div>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Panel title="Conversation" flush>
          <ol className="flex flex-col gap-4 px-5 py-5">
            {messages.map((m) => (
              <li key={m.id} className={cn('flex max-w-[85%] flex-col', m.author_type === 'user' ? 'self-start items-start' : 'self-end items-end')}>
                <div className="mb-1 flex flex-wrap items-center gap-2 px-1 text-xs text-[var(--color-brand-text-muted)]">
                  <span className="font-semibold text-[var(--color-brand-text-secondary)]">{m.author_label ?? m.author_type}</span>
                  {m.internal ? <Pill tone="warn"><Lock className="size-3" aria-hidden />Internal note</Pill> : null}
                  <time title={dateTime(m.created_at)}>{ago(m.created_at)}</time>
                </div>
                <p
                  dir="auto"
                  className={cn(
                    'whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed text-[var(--color-brand-text-primary)]',
                    m.internal
                      ? 'border border-dashed border-[color-mix(in_oklab,var(--color-brand-amber)_45%,transparent)] bg-[var(--color-brand-amber-soft)]'
                      : m.author_type === 'user'
                        ? 'bg-[var(--color-brand-elevated)]'
                        : 'bg-[var(--color-brand-primary-soft)]',
                  )}
                >
                  {m.body}
                </p>
                {m.attachments?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {m.attachments.map((a, i) => a.mime.startsWith('video/') ? (
                      <video key={`${m.id}-${i}`} src={a.url} controls playsInline preload="metadata" aria-label={`Video ${i + 1}`} className="h-40 max-w-[280px] rounded-lg bg-black" />
                    ) : (
                      <a key={`${m.id}-${i}`} href={a.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-[var(--color-brand-border)]" aria-label={`Screenshot ${i + 1}`}>
                        <SignedImage src={a.url} className="h-28 w-auto max-w-[220px] object-cover" />
                      </a>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
          {canReply ? (
            <div className="space-y-3 border-t border-[var(--color-brand-border)] p-5">
              {!internal && macros.data?.macros.length ? (
                <SelectField aria-label="Saved reply" value="" className="h-12 w-full" placeholder="Insert a saved reply" items={macros.data.macros.map((m) => ({ value: m.title, label: m.title }))} onChange={(v) => { const m = macros.data?.macros.find((x) => x.title === v); if (m) setText((t) => (t ? `${t}\n\n${m.body}` : m.body)) }} />
              ) : null}
              {internal && staff.length ? (
                <SelectField aria-label="Mention a teammate" value="" className="h-12 w-full" placeholder="Mention a teammate (adds them as a collaborator)" items={staff.filter((s) => s.id !== me).map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => setText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}${mentionToken(nameOf(v), v)} `)} />
              ) : null}
              <Textarea aria-label="Reply" rows={4} placeholder={internal ? 'Write an internal note — the user will not see this' : 'Reply to the user — they get a push in their language. {{first_name}} becomes their first name.'} value={text} onChange={(e) => setText(e.target.value)} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedControl ariaLabel="Reply type" fill={false} value={internal ? 'note' : 'reply'} onChange={(v) => setInternal(v === 'note')} options={[{ value: 'reply', label: 'Reply to user' }, { value: 'note', label: 'Internal note' }]} />
                {!internal ? <SelectField aria-label="After sending" value={then} items={AFTER_SEND} className="h-12 min-w-[13rem]" onChange={setThen} /> : null}
                <Button size="touch" loading={busy === 'reply'} disabled={!text.trim() || (!internal && !ticket.user_id)} onClick={async () => { if (await run('reply', internal ? { op: 'reply', message: text, internal } : { op: 'reply', message: text, then }, { success: internal ? 'Note added' : 'Reply sent' })) { setText(''); setThen('wait') } }}>
                  <Send />{internal ? 'Add note' : 'Send reply'}
                </Button>
                {can('support.manage') && text.trim() && !internal ? <Button variant="outline" size="touch" onClick={() => setSavingMacro(true)}>Save as saved reply</Button> : null}
              </div>
              {!internal && !ticket.user_id ? <p className="text-xs text-[var(--color-brand-text-muted)]">This ticket isn’t linked to an app user, so it can only take internal notes.</p> : null}
            </div>
          ) : null}
        </Panel>
        <SaveMacro open={savingMacro} text={text} onClose={() => setSavingMacro(false)} onSaved={macros.refresh} />

        <div className="space-y-6">
          {ticket.priority_suggested && canReply ? (
            <Notice tone="warning">
              <div className="space-y-2">
                <p>Suggested priority: <strong>{ticket.priority_suggested}</strong>{ticket.priority_reasons?.length ? ` (${ticket.priority_reasons.join(', ')})` : ''}</p>
                <Button size="touch" loading={busy === 'triage'} onClick={() => void run('triage', { op: 'triage_accept' }, { success: 'Priority set' })}>Accept</Button>
              </div>
            </Notice>
          ) : null}
          <Panel title="Details">
            <div className="space-y-3">
              <Field label="Status"><SelectField aria-label="Status" value={ticket.status} items={STATUSES} className="h-12 w-full" disabled={!canReply} onChange={(v) => void run('status', { op: 'update', status: v }, { success: 'Status updated' })} /></Field>
              <Field label="Priority"><SelectField aria-label="Priority" value={ticket.priority} items={PRIORITIES} className="h-12 w-full" disabled={!canReply} onChange={(v) => void run('priority', { op: 'update', priority: v }, { success: 'Priority updated' })} /></Field>
              <Field label="Category"><SelectField aria-label="Category" value={ticket.category} items={CATEGORIES} className="h-12 w-full" disabled={!canReply} onChange={(v) => void run('category', { op: 'update', category: v }, { success: 'Category updated' })} /></Field>
              <Field label="Owner">
                <SelectField aria-label="Owner" value={ticket.assignee_id ?? ''} className="h-12 w-full" disabled={!canReply}
                  items={[{ value: '', label: 'Unassigned' }, ...(can('support.manage') ? staff : staff.filter((s) => s.id === me || s.id === ticket.assignee_id)).map((s) => ({ value: s.id, label: s.name }))]}
                  onChange={(v) => void run('assignee', { op: 'assign', role: 'owner', targetId: v || null }, { success: 'Owner updated' })} />
              </Field>
              <Field label="Collaborators">
                <div className="space-y-2">
                  {collaborators.map((c) => (
                    <div key={c} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                      <span>{nameOf(c)}</span>
                      {can('support.manage') || c === me || ticket.assignee_id === me ? <Button variant="ghost" size="touch" onClick={() => void run('collab', { op: 'assign', role: 'remove', targetId: c }, { success: 'Removed' })}>Remove</Button> : null}
                    </div>
                  ))}
                  {can('support.manage') || ticket.assignee_id === me ? (
                    <SelectField aria-label="Add a collaborator" value="" placeholder="Add a collaborator" className="h-12 w-full"
                      items={staff.filter((s) => s.id !== ticket.assignee_id && !collaborators.includes(s.id)).map((s) => ({ value: s.id, label: s.name }))}
                      onChange={(v) => void run('collab', { op: 'assign', role: 'collaborator', targetId: v }, { success: 'Collaborator added' })} />
                  ) : null}
                </div>
              </Field>
            </div>
          </Panel>
          {canReply ? (
            <Panel title="Linear">
              {ticket.linear_issue_id ? (
                <div className="space-y-2">
                  {ticket.linear_issue_url ? <a href={ticket.linear_issue_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm text-[var(--color-brand-primary)]">{ticket.linear_issue_id}</a> : <p className="text-sm">{ticket.linear_issue_id}</p>}
                  {can('support.manage') ? <Button variant="outline" size="touch" className="w-full" onClick={() => void run('linear', { op: 'linear_unlink' }, { success: 'Unlinked' })}>Unlink</Button> : null}
                </div>
              ) : (
                <div className="space-y-2">
                  <Button variant="outline" size="touch" className="w-full" disabled={!linearDraftAvailable} loading={busy === 'linear_draft'} onClick={() => void openLinearDraft()}>Create in Linear</Button>
                  <p className="text-xs text-[var(--color-brand-text-muted)]">{linearDraftAvailable ? <>Opens Linear signed in as you, prefilled with “{draftTitle(ticket)}” and facts only, no user text. It links back here once created.</> : 'Linear webhook secret is not set, so a new issue could not link back. Link an existing issue instead.'}</p>
                  <div className="flex gap-2">
                    <Input aria-label="Linear issue" placeholder="BUD-412 or a linear.app link" value={linearRef} onChange={(e) => setLinearRef(e.target.value)} />
                    <Button variant="outline" size="touch" disabled={!linearRef.trim()} loading={busy === 'linear'} onClick={async () => { if (await run('linear', { op: 'linear_link', ref: linearRef }, { success: 'Linked' })) setLinearRef('') }}>Link</Button>
                  </div>
                </div>
              )}
            </Panel>
          ) : null}
          <Panel title="Context" description="Attached automatically when the user wrote in.">
            <dl className="divide-y divide-[var(--color-brand-border)]">
              <KeyValue label="Platform">{ticket.platform || '—'}</KeyValue>
              <KeyValue label="App version">{ticket.app_version || '—'}</KeyValue>
              {CONTEXT_LABELS.map(([k, label]) => <KeyValue key={k} label={label}>{typeof ticket.context?.[k] === 'string' && ticket.context[k] ? String(ticket.context[k]) : '—'}</KeyValue>)}
            </dl>
          </Panel>
          <Panel title="Satisfaction">
            {ticket.csat_rating ? (
              <div className="space-y-2">
                <Pill tone={ticket.csat_rating > 0 ? 'good' : 'bad'}>{ticket.csat_rating > 0 ? 'Good' : 'Not good'}</Pill>
                {ticket.csat_comment ? <p dir="auto" className="whitespace-pre-wrap text-sm text-[var(--color-brand-text-primary)]">{ticket.csat_comment}</p> : null}
                {ticket.csat_at ? <p className="text-xs text-[var(--color-brand-text-muted)]">{dateTime(ticket.csat_at)}</p> : null}
              </div>
            ) : <p className="text-sm text-[var(--color-brand-text-muted)]">{ticket.status === 'resolved' || ticket.status === 'closed' ? 'Asked in the app; no answer yet.' : 'Asked once the ticket is resolved.'}</p>}
          </Panel>
          <Panel title="Requester">
            <dl className="divide-y divide-[var(--color-brand-border)]">
              <KeyValue label="Email">{ticket.requester_email ?? '—'}</KeyValue>
              <KeyValue label="Source">{ticket.source.replace('_', ' ')}</KeyValue>
              <KeyValue label="First reply">{ticket.first_response_at ? ago(ticket.first_response_at) : 'Not yet'}</KeyValue>
            </dl>
            {ticket.user_id && can('users.view') ? <Button variant="outline" size="touch" className="mt-3 w-full" onClick={() => adminNavigate('users', { id: ticket.user_id! })}>Open user profile</Button> : null}
          </Panel>
          {can('support.manage') && (ticket.kind === 'feature' || ticket.board_state !== 'hidden') ? <BoardPanel key={ticket.board_state + (ticket.board_title ?? '')} ticket={ticket} run={run} /> : null}
          {can('support.manage') ? (
            <Button variant="destructive" size="touch" className="w-full" onClick={async () => { if (await run('delete', { op: 'delete' }, { success: 'Ticket deleted', confirm: { title: 'Delete this ticket?', body: 'The whole conversation is erased.', destructive: true } })) adminNavigate('support') }}>Delete ticket</Button>
          ) : null}
        </div>
      </div>
    </>
  )
}

function BoardPanel({ ticket, run }: { ticket: Ticket; run: ReturnType<typeof useAdminAction>['run'] }) {
  const [state, setState] = useState(ticket.board_state)
  const [title, setTitle] = useState(ticket.board_title ?? '')
  const [summary, setSummary] = useState(ticket.board_summary ?? '')
  return (
    <Panel title="Feedback board" description={`Users vote on published ideas. They only see the title and summary you write here, never their own wording. ${ticket.votes} net votes; 10 sends it to Linear.`}>
      <div className="space-y-3">
        <Field label="State"><SelectField aria-label="Board state" value={state} onChange={setState} className="h-12 w-full" items={[{ value: 'hidden', label: 'Hidden' }, { value: 'published', label: 'Published' }, { value: 'planned', label: 'Planned' }, { value: 'shipped', label: 'Shipped' }]} /></Field>
        <Field label="Public title"><Input aria-label="Public title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Public summary"><Textarea aria-label="Public summary" rows={3} maxLength={400} value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
        <Button size="touch" className="w-full" onClick={() => void run('board', { op: 'board', boardState: state, boardTitle: title, boardSummary: summary }, { success: 'Board updated' })}>Save</Button>
      </div>
    </Panel>
  )
}

/** Names the reply being written and keeps it as a saved reply for the team. */
function SaveMacro({ open, text, onClose, onSaved }: { open: boolean; text: string; onClose: () => void; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await adminPost('/api/admin/support/macros', { op: 'add', title: title.trim(), text })
      await onSaved()
      setTitle('')
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <AdminSheet open={open} title="Save as saved reply" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Name" hint="Shown in the saved-reply menu."><Input size="brand" autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></Field>
        <p dir="auto" className="line-clamp-4 whitespace-pre-wrap rounded-xl bg-[var(--color-brand-elevated)] px-4 py-3 text-sm text-[var(--color-brand-text-secondary)]">{text}</p>
        {error ? <Notice tone="negative">{error}</Notice> : null}
        <Button size="cta-block" loading={busy} disabled={!title.trim()} onClick={() => void save()}>Save reply</Button>
      </div>
    </AdminSheet>
  )
}

function BackLink() {
  return <Button variant="ghost" size="touch" className="-ms-3 mb-2" onClick={() => adminNavigate('support')}><ArrowLeft />All tickets</Button>
}
