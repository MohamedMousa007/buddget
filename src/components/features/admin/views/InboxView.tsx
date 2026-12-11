'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SelectField } from '@/components/ui/SelectField'
import { Textarea } from '@/components/ui/textarea'
import { SEVERITY_LABEL, notifyEvent, type Severity } from '@/lib/admin/notifyEvents'
import { adminFetch, errorMessage, useAdminQuery } from '../adminClient'
import { adminNavigate, useAdminRoute } from '../adminRouter'
import { ago, dateTime } from '../format'
import { useAdminAction } from '../useAdminAction'
import { AdminSheet } from '../ui/AdminSheet'
import { DataTable, type Column } from '../ui/DataTable'
import { Field } from '../ui/Field'
import { Loading, Notice, PageHeader, Panel } from '../ui/Panel'
import { Pill, type Tone } from '../ui/Pill'

type Tab = 'mine' | 'unclaimed' | 'all' | 'done'
interface Item {
  id: string; number: number; eventKey: string; area: string; title: string; severity: Severity; status: string
  assigneeStaffId: string | null; dueAt: string; remindCount: number; escalatedAt: string | null; snoozedUntil: string | null
  createdAt: string; closedAt: string | null; closeReason: string | null; canOpenSource: boolean; section: string | null; deliveryFailed?: boolean
}
interface ListData {
  items: Item[]; next: string | null; names: Record<string, string>; canManage: boolean; canCreate: boolean
  counts: { mine: number; unclaimed: number; all: number | null; overdue: number }
}
interface Detail {
  item: Item & { body: string | null; snoozeReason: string | null; refNumber: number | null; sourceId: string | null }
  deliveries: Array<{ staff_id: string; channel: string; step: number; status: string; created_at: string }>
  history: Array<{ action: string; summary: string | null; staffId: string | null; createdAt: string }>
  names: Record<string, string>; canManage: boolean; sourceOpen: boolean
}

const TONE: Record<Severity, Tone> = { urgent: 'bad', high: 'warn', normal: 'brand', low: 'neutral' }
const DAY = 86_400_000
const SNOOZES = [{ key: '1h', label: '1 hour' }, { key: '4h', label: '4 hours' }, { key: 'tomorrow', label: 'Tomorrow 9:00' }, { key: 'next_week', label: 'Next week' }] as const
const overdue = (i: Item) => i.status === 'open' && Date.parse(i.dueAt) < Date.now()
const dueText = (i: Item) => (overdue(i) ? `Overdue ${ago(i.dueAt)}` : `Due ${dateTime(i.dueAt)}`)

/** The admin to-do Inbox: what the team has to do, routed by role. Built from Panel, DataTable, AdminSheet, SegmentedControl, Pill and Field. */
export default function InboxView() {
  const route = useAdminRoute()
  const [tab, setTab] = useState<Tab>('mine')
  const [creating, setCreating] = useState(false)
  const [now] = useState(Date.now) // ponytail: frozen at mount; the list refetches, a stale "stale" count for one view is fine
  const { data, error, loading, refresh } = useAdminQuery<ListData>(`/api/admin/inbox?tab=${tab}`)
  const openId = route.params.todo ?? null
  const open = (id: string | null) => adminNavigate('inbox', id ? { todo: id } : {}, { replace: true })

  const columns: Column<Item>[] = [
    { key: 'sev', header: 'Severity', cell: (i) => <Pill tone={TONE[i.severity]}>{SEVERITY_LABEL[i.severity]}</Pill> },
    { key: 'title', header: 'To-do', cell: (i) => <div className="min-w-0"><p className="truncate text-sm font-medium text-[var(--color-brand-text-primary)]">{i.title}</p><p className="truncate text-xs text-[var(--color-brand-text-muted)]">#{i.number}{i.escalatedAt ? ' · Escalated' : ''}{i.status === 'snoozed' ? ' · Snoozed' : ''}</p></div> },
    { key: 'who', header: 'Owner', wide: true, cell: (i) => <span className="text-[var(--color-brand-text-secondary)]">{i.assigneeStaffId ? (data?.names[i.assigneeStaffId] ?? 'Teammate') : 'Unclaimed'}</span> },
    { key: 'due', header: tab === 'done' ? 'Closed' : 'Due', cell: (i) => <span className={overdue(i) ? 'text-[var(--color-brand-red)]' : 'text-[var(--color-brand-text-secondary)]'}>{tab === 'done' ? ago(i.closedAt ?? i.createdAt) : dueText(i)}</span> },
  ]

  const items = data?.items ?? []
  const stale = items.filter((i) => i.status === 'open' && now - Date.parse(i.dueAt) > DAY).length
  const failed = items.filter((i) => i.deliveryFailed).length
  const tabs = [
    { value: 'mine' as const, label: 'Mine', count: data?.counts.mine },
    { value: 'unclaimed' as const, label: 'Unclaimed', count: data?.counts.unclaimed },
    ...(data?.canManage ? [{ value: 'all' as const, label: 'All', count: data.counts.all ?? undefined }] : []),
    { value: 'done' as const, label: 'Done' },
  ]

  return (
    <>
      <PageHeader title="Inbox" description="To-dos for the team. Each closes on its own when the item behind it is resolved." actions={data?.canCreate ? <Button size="touch" onClick={() => setCreating(true)}>New to-do</Button> : null} />
      <div className="mb-4"><SegmentedControl ariaLabel="Inbox view" density="compact" value={tab} onChange={setTab} options={tabs} /></div>
      {stale && tab !== 'done' ? <div className="mb-3"><Notice tone="warning">{stale} pending more than 24 hours past due.</Notice></div> : null}
      {failed ? <div className="mb-3"><Notice tone="negative">{failed} escalation{failed > 1 ? 's' : ''} could not be delivered. Check that the owner has a phone linked and email on.</Notice></div> : null}
      {error && !data ? <Notice tone="negative">{error}</Notice> : (
        <Panel flush>
          {!data && loading ? <div className="p-5"><Loading /></div> : (
            <DataTable rows={items} columns={columns} rowKey={(i) => i.id} onRowClick={(i) => open(i.id)}
              empty={<div className="px-5 py-12 text-center text-sm text-[var(--color-brand-text-muted)]">{tab === 'done' ? 'Nothing closed yet.' : 'Nothing waiting. Nice.'}</div>} />
          )}
        </Panel>
      )}
      {openId ? <TodoSheet id={openId} onClose={() => open(null)} onChanged={refresh} /> : null}
      {creating ? <CreateSheet names={data?.names ?? {}} canManage={!!data?.canManage} onClose={() => setCreating(false)} onDone={refresh} /> : null}
    </>
  )
}

function TodoSheet({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => Promise<void> }) {
  const { data, error, refresh } = useAdminQuery<Detail>(`/api/admin/inbox/${id}`)
  const after = async () => { await refresh(); await onChanged() }
  const { run, busy } = useAdminAction(`/api/admin/inbox/${id}`, after)
  const [reason, setReason] = useState('')
  const [assignee, setAssignee] = useState('')
  const [note, setNote] = useState('')
  const item = data?.item
  const isOpen = item?.status === 'open' || item?.status === 'snoozed'

  return (
    <AdminSheet open title={item ? `#${item.number} ${item.title}` : 'To-do'} onClose={onClose}>
      {error && !data ? <Notice tone="negative">{error}</Notice> : !item ? <Loading /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Pill tone={TONE[item.severity]}>{SEVERITY_LABEL[item.severity]}</Pill>
            <Pill>{item.status === 'auto_closed' ? 'Closed on its own' : item.status}</Pill>
            {item.escalatedAt ? <Pill tone="bad">Escalated</Pill> : null}
          </div>
          <p className="text-sm text-[var(--color-brand-text-secondary)]">{dueText(item)} · {item.assigneeStaffId ? `With ${data.names[item.assigneeStaffId] ?? 'a teammate'}` : 'Unclaimed'}</p>
          {item.body ? <p className="whitespace-pre-wrap rounded-xl border border-[var(--color-brand-border)] bg-[var(--color-brand-elevated)] p-3 text-sm">{item.body}</p> : null}
          {item.status === 'snoozed' && item.snoozedUntil ? <Notice>Snoozed until {dateTime(item.snoozedUntil)}{item.snoozeReason ? `: ${item.snoozeReason}` : ''}</Notice> : null}
          {item.section && item.canOpenSource ? <Button size="touch" variant="outline" className="w-full" onClick={() => adminNavigate(item.section!, item.section === 'support' && item.sourceId ? { ticket: item.sourceId } : {})}>Open the item</Button> : null}

          {isOpen ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Button size="touch" variant="outline" loading={busy === 'claim'} onClick={() => void run('claim', { op: 'claim' }, { success: 'It is yours' })}>Claim</Button>
                <Button size="touch" disabled={data.sourceOpen} loading={busy === 'done'} onClick={() => void run('done', { op: 'done' }, { success: 'Done' })}>Done</Button>
              </div>
              {data.sourceOpen ? <p className="text-xs text-[var(--color-brand-text-muted)]">{notifyEvent(item.eventKey).openHint?.(item.refNumber) ?? 'Resolve the item itself'}; this then closes on its own.</p> : null}
              {item.status === 'open' ? (
                <Field label="Snooze">
                  <div className="flex flex-wrap gap-2">
                    {SNOOZES.map((o) => (
                      <Button key={o.key} size="touch" variant="outline" loading={busy === `snooze-${o.key}`} onClick={() => void run(`snooze-${o.key}`, { op: 'snooze', snooze: o.key }, { success: 'Snoozed' })}>{o.label}</Button>
                    ))}
                  </div>
                </Field>
              ) : null}
              {data.canManage ? (
                <>
                  <Field label="Reassign">
                    <div className="flex gap-2">
                      <SelectField aria-label="Teammate" value={assignee} onChange={setAssignee} items={[{ value: '', label: 'Nobody' }, ...Object.entries(data.names).map(([value, label]) => ({ value, label }))]} className="h-12 flex-1" />
                      <Button size="touch" variant="outline" loading={busy === 'assign'} onClick={() => void run('assign', { op: 'assign', staffId: assignee || null }, { success: 'Reassigned' })}>Save</Button>
                    </div>
                  </Field>
                  <Field label="Dismiss" hint="Closes it without doing it. Say why; it is kept in the history.">
                    <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} />
                    <Button size="touch" variant="outline" className="mt-2 w-full" disabled={!reason.trim()} loading={busy === 'dismiss'} onClick={() => void run('dismiss', { op: 'dismiss', reason }, { success: 'Dismissed', confirm: { title: 'Dismiss this to-do?', destructive: true, confirmLabel: 'Dismiss' } })}>Dismiss</Button>
                  </Field>
                </>
              ) : null}
            </div>
          ) : item.status !== 'auto_closed' ? (
            <Button size="touch" variant="outline" className="w-full" loading={busy === 'reopen'} onClick={() => void run('reopen', { op: 'reopen' }, { success: 'Reopened' })}>Reopen</Button>
          ) : null}

          <Field label="Note">
            <div className="flex gap-2">
              <Input size="brand" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="flex-1" />
              <Button size="touch" variant="outline" disabled={!note.trim()} loading={busy === 'comment'} onClick={() => void run('comment', { op: 'comment', note }, { success: 'Noted' }).then((ok) => ok && setNote(''))}>Add</Button>
            </div>
          </Field>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-muted)]">History</p>
            {data.history.map((h, n) => (
              <p key={n} className="text-sm text-[var(--color-brand-text-secondary)]">{h.summary ?? h.action}{h.staffId ? ` · ${data.names[h.staffId] ?? ''}` : ''} · {ago(h.createdAt)}</p>
            ))}
            {data.deliveries.length ? <p className="text-xs text-[var(--color-brand-text-muted)]">{data.deliveries.filter((d) => d.status === 'sent').length} alerts sent, {data.deliveries.filter((d) => d.status === 'failed').length} failed</p> : null}
            <p className="text-xs text-[var(--color-brand-text-muted)]">Raised {dateTime(item.createdAt)}</p>
          </div>
        </div>
      )}
    </AdminSheet>
  )
}

function CreateSheet({ names, canManage, onClose, onDone }: { names: Record<string, string>; canManage: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [severity, setSeverity] = useState<Severity>('normal')
  const [dueHours, setDueHours] = useState('24')
  const [assignee, setAssignee] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    setSaving(true)
    setErr(null)
    try {
      await adminFetch('/api/admin/inbox', { method: 'POST', json: { op: 'create', title, body: body || undefined, severity, dueHours: Number(dueHours), assigneeStaffId: assignee || null } })
      await onDone()
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }
  return (
    <AdminSheet open title="New to-do" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Title" hint="Stays in the portal. Alerts only say “New to-do #N”."><Input size="brand" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Details"><Textarea value={body} maxLength={500} rows={3} onChange={(e) => setBody(e.target.value)} /></Field>
        <Field label="Severity"><SegmentedControl ariaLabel="Severity" density="compact" value={severity} onChange={setSeverity} options={(['urgent', 'high', 'normal', 'low'] as const).map((s) => ({ value: s, label: SEVERITY_LABEL[s] }))} /></Field>
        <Field label="Due in"><SelectField aria-label="Due in" value={dueHours} onChange={setDueHours} items={[{ value: '1', label: '1 hour' }, { value: '4', label: '4 hours' }, { value: '24', label: '1 day' }, { value: '72', label: '3 days' }, { value: '168', label: '1 week' }]} className="h-12 w-full" /></Field>
        {canManage ? <Field label="Assign to"><SelectField aria-label="Assign to" value={assignee} onChange={setAssignee} items={[{ value: '', label: 'Unclaimed' }, ...Object.entries(names).map(([value, label]) => ({ value, label }))]} className="h-12 w-full" /></Field> : null}
        {err ? <Notice tone="negative">{err}</Notice> : null}
        <Button size="cta-block" disabled={!title.trim()} loading={saving} onClick={() => void save()}>Create</Button>
      </div>
    </AdminSheet>
  )
}
