'use client'

import { useMemo, useState } from 'react'
import { Crown, Lock, Plus, ShieldCheck } from 'lucide-react'
import { RANK_OWNER_ONLY, defaultNewRoleRank } from '@/lib/admin/delegation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { OptionChip } from '@/components/ui/OptionChip'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SelectField } from '@/components/ui/SelectField'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useActionToast } from '@/components/ui/ActionToast'
import { reviewFlags } from '@/lib/admin/accessReview'
import { adminPost, errorMessage, useAdminQuery } from '../adminClient'
import { adminNavigate, useAdminRoute } from '../adminRouter'
import { ago } from '../format'
import { useAdminAction } from '../useAdminAction'
import { AdminSheet } from '../ui/AdminSheet'
import { DataTable, type Column } from '../ui/DataTable'
import { Field } from '../ui/Field'
import { Loading, Notice, PageHeader, Panel } from '../ui/Panel'
import { Pill, StatusPill } from '../ui/Pill'
import { confirmedInApp, useStepUp } from '../ui/StepUp'
import type { AdminStatus } from '../types'
import { RoleCompare } from './staff/RoleCompare'
import { RoleEditor } from './staff/RoleEditor'
import { RolesList } from './staff/RolesList'
import type { Member, Role, StaffData } from './staff/types'

const groupOf = (perm: string) => perm.split('.')[0]!

export default function StaffView({ status }: { status: AdminStatus }) {
  const { data, error, refresh } = useAdminQuery<StaffData>('/api/admin/staff')
  const route = useAdminRoute()
  const [tab, setTab] = useState<'team' | 'roles' | 'compare' | 'review' | 'access'>(route.params.role ? 'roles' : 'team')
  const [inviting, setInviting] = useState(false)
  const [editing, setEditing] = useState<Member | null>(null)
  const [roleDraft, setRoleDraft] = useState<Role | null>(null)
  const [copyFrom, setCopyFrom] = useState<Role | null>(null)
  const canManage = (status.permissions ?? []).some((p) => p === '*' || p === 'staff.manage')

  const roleName = useMemo(() => new Map(data?.roles.map((r) => [r.key, r.name])), [data])

  if (error && !data) return <Notice tone="negative">{error}</Notice>
  if (!data) return <Loading rows={6} />

  const sheets = (
    <>
      {inviting ? <InviteSheet data={data} onClose={() => setInviting(false)} onDone={refresh} /> : null}
      {editing ? <MemberSheet key={editing.id} member={editing} data={data} canManage={canManage} onClose={() => setEditing(null)} onDone={refresh} /> : null}
      {roleDraft ? <RoleSheet role={roleDraft} data={data} onClose={() => setRoleDraft(null)} onDone={refresh} /> : null}
      {copyFrom ? <DuplicateSheet data={data} from={copyFrom} onClose={() => setCopyFrom(null)} onDone={refresh} /> : null}
    </>
  )

  if (route.params.role) {
    return (
      <>
        <RoleEditor key={route.params.role} data={data} roleKey={route.params.role} canManage={canManage} onBack={() => adminNavigate('staff')} onSaved={refresh} onEditMember={setEditing} onDuplicate={setCopyFrom} />
        {sheets}
      </>
    )
  }

  const columns: Column<Member>[] = [
    { key: 'who', header: 'Teammate', cell: (m) => (
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--color-brand-primary-soft)] text-sm font-semibold text-[var(--color-brand-primary-ink)]">{(m.display_name?.trim() || m.email).slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0"><p className="truncate font-medium text-[var(--color-brand-text-primary)]">{m.display_name?.trim() || m.email}{m.isOwner ? <Crown className="ms-1.5 inline size-3.5 text-[var(--color-brand-gold)]" aria-label="Owner" /> : null}</p>{m.display_name?.trim() ? <p className="truncate text-xs text-[var(--color-brand-text-muted)]">{m.email}</p> : null}</div>
      </div>
    ) },
    { key: 'role', header: 'Role', cell: (m) => <span className="flex items-center gap-1.5">{roleName.get(m.role_key) ?? m.role_key}{m.extra_permissions.length ? <Pill tone="brand">+{m.extra_permissions.length}</Pill> : null}</span> },
    { key: 'dept', header: 'Department', wide: true, cell: (m) => <span className="text-[var(--color-brand-text-secondary)]">{m.department ?? '—'}</span> },
    { key: 'sec', header: 'Security', cell: (m) => m.secured ? <Pill tone="good"><ShieldCheck className="size-3" aria-hidden />2FA on</Pill> : <Pill tone="warn">{m.user_id ? 'Setup pending' : 'No account yet'}</Pill> },
    { key: 'status', header: 'Status', cell: (m) => <StatusPill status={m.status} /> },
    { key: 'login', header: 'Last sign-in', wide: true, cell: (m) => <span className="text-[var(--color-brand-text-secondary)]">{ago(m.last_login_at)}</span> },
  ]

  return (
    <>
      <PageHeader title="Team & roles" description="Who can see and do what. Every change here is audited." actions={canManage ? <Button size="touch" onClick={() => setInviting(true)}><Plus />Add teammate</Button> : undefined} />
      <div className="mb-5"><SegmentedControl ariaLabel="Team section" fill={false} value={tab} onChange={setTab} options={[{ value: 'team', label: 'Team', count: data.staff.length }, { value: 'roles', label: 'Roles', count: data.roles.length }, { value: 'compare', label: 'Compare' }, { value: 'review', label: 'Access review' }, ...(data.actorIsOwner ? [{ value: 'access' as const, label: 'Financial access' }] : [])]} /></div>

      {tab === 'team' ? (
        <Panel flush>
          <DataTable rows={data.staff} columns={columns} rowKey={(m) => m.id} onRowClick={(m) => setEditing(m)} />
        </Panel>
      ) : tab === 'access' && data.actorIsOwner ? (
        <AccessTab />
      ) : tab === 'review' ? (
        <ReviewTab data={data} roleName={roleName} onOpen={setEditing} />
      ) : tab === 'compare' ? (
        <RoleCompare data={data} />
      ) : (
        <RolesList data={data} onOpen={(r) => adminNavigate('staff', { role: r.key })} onDuplicate={setCopyFrom}
          onCreate={() => setRoleDraft({ key: '', name: '', description: '', rank: defaultNewRoleRank(data.actorRank), permissions: [], is_system: false })} />
      )}

      {sheets}
    </>
  )
}

interface AccessData {
  requests: Array<{ id: string; userId: string; user: string; by: string; mode: 'one_time' | 'permanent'; reason: string; ticket: number | null; requestedAt: string }>
  active: Array<{ id: string; userId: string; user: string; by: string; mode: 'one_time' | 'permanent'; reason: string; expiresAt: string | null }>
  excluded: Array<{ userId: string; user: string; reason: string | null; at: string }>
}

/** The owner's inbox for financial-data access: decide requests, close open access, and see who is closed to staff. */
function AccessTab() {
  const { data, error, refresh } = useAdminQuery<AccessData>('/api/admin/access')
  const toast = useActionToast()
  const [busy, setBusy] = useState<string | null>(null)
  if (error && !data) return <Notice tone="negative">{error}</Notice>
  if (!data) return <Loading rows={4} />

  const act = async (key: string, userId: string, body: Record<string, unknown>, done: string) => {
    setBusy(key)
    try {
      await adminPost(`/api/admin/users/${userId}/financial`, body)
      toast(done)
      await refresh()
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <Panel title="Waiting for you" description="Staff asking to see a user’s financial details. Nothing opens until you approve." flush>
        {data.requests.length === 0 ? <p className="px-5 py-8 text-center text-sm text-[var(--color-brand-text-muted)]">No requests right now.</p> : (
          <ul className="divide-y divide-[var(--color-brand-border)]">
            {data.requests.map((r) => (
              <li key={r.id} className="space-y-2 px-5 py-4">
                <p className="text-sm text-[var(--color-brand-text-primary)]">{r.by} asks for {r.mode === 'permanent' ? 'permanent' : 'one-time'} access to {r.user}</p>
                <p className="text-sm text-[var(--color-brand-text-secondary)]">{r.reason}</p>
                <p className="text-xs text-[var(--color-brand-text-muted)]">{ago(r.requestedAt)}{r.ticket ? ` · ticket #${r.ticket}` : ''}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="touch" loading={busy === `${r.id}:one_time`} onClick={() => void act(`${r.id}:one_time`, r.userId, { op: 'approve', grantId: r.id, mode: 'one_time' }, 'Approved for 30 minutes')}>Approve for 30 min</Button>
                  <Button variant="outline" size="touch" loading={busy === `${r.id}:permanent`} onClick={() => void act(`${r.id}:permanent`, r.userId, { op: 'approve', grantId: r.id, mode: 'permanent' }, 'Approved permanently')}>Approve permanently</Button>
                  <Button variant="outline" size="touch" loading={busy === `${r.id}:deny`} onClick={() => void act(`${r.id}:deny`, r.userId, { op: 'deny', grantId: r.id }, 'Denied')}>Deny</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Open access" description="Who can read which account right now." flush>
        {data.active.length === 0 ? <p className="px-5 py-8 text-center text-sm text-[var(--color-brand-text-muted)]">No one has access open.</p> : (
          <ul className="divide-y divide-[var(--color-brand-border)]">
            {data.active.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0"><p className="truncate text-[var(--color-brand-text-primary)]">{a.by} → {a.user}</p><p className="truncate text-xs text-[var(--color-brand-text-muted)]">{a.reason}</p></div>
                <div className="flex items-center gap-2">
                  <Pill tone={a.mode === 'permanent' ? 'warn' : 'brand'}>{a.mode === 'permanent' ? 'Permanent' : `Until ${a.expiresAt ? new Date(a.expiresAt).toLocaleTimeString() : ''}`}</Pill>
                  <Button variant="outline" size="touch" loading={busy === `${a.id}:revoke`} onClick={() => void act(`${a.id}:revoke`, a.userId, { op: 'revoke', grantId: a.id }, 'Access closed')}>Close</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Closed to staff" description="Users no staff member can ask about. Reopen one from its Financial tab or here." flush>
        {data.excluded.length === 0 ? <p className="px-5 py-8 text-center text-sm text-[var(--color-brand-text-muted)]">No exclusions.</p> : (
          <ul className="divide-y divide-[var(--color-brand-border)]">
            {data.excluded.map((e) => (
              <li key={e.userId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0"><p className="truncate text-[var(--color-brand-text-primary)]">{e.user}</p>{e.reason ? <p className="truncate text-xs text-[var(--color-brand-text-muted)]">{e.reason}</p> : null}</div>
                <Button variant="outline" size="touch" loading={busy === `${e.userId}:include`} onClick={() => void act(`${e.userId}:include`, e.userId, { op: 'include' }, 'Staff can ask again')}>Reopen</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

function ReviewTab({ data, roleName, onOpen }: { data: StaffData; roleName: Map<string, string>; onOpen: (m: Member) => void }) {
  const [now] = useState(() => Date.now())
  const rows = data.staff.map((m) => ({ m, flags: m.isOwner ? [] : reviewFlags(m, now) })).sort((a, b) => b.flags.length - a.flags.length)
  const flagged = rows.filter((r) => r.flags.length).length
  return (
    <Panel title="Quarterly access review" description={flagged ? `${flagged} of ${rows.length} teammates need a look. Open one to change or remove access.` : 'Nothing needs attention. Confirm each role still matches the job.'} flush>
      <ul className="divide-y divide-[var(--color-brand-border)]">
        {rows.map(({ m, flags }) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <div className="min-w-0"><p className="truncate font-medium text-[var(--color-brand-text-primary)]">{m.display_name?.trim() || m.email}</p><p className="text-xs text-[var(--color-brand-text-muted)]">{roleName.get(m.role_key) ?? m.role_key} · last sign-in {ago(m.last_login_at)}</p></div>
            <div className="flex flex-wrap items-center gap-1.5">
              {flags.length ? flags.map((f) => <Pill key={f} tone="warn">{f}</Pill>) : <Pill tone="good">OK</Pill>}
              <Button variant="outline" size="touch" onClick={() => onOpen(m)}>Open</Button>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function DuplicateSheet({ data, from: initial, onClose, onDone }: { data: StaffData; from: Role; onClose: () => void; onDone: () => Promise<void> }) {
  const { run, busy } = useAdminAction('/api/admin/staff', async () => { await onDone(); onClose() })
  const stepUp = useStepUp()
  const sources = data.roles.filter((r) => r.key !== 'owner')
  const [from, setFrom] = useState(initial.key)
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const save = async () => {
    const proof = await stepUp('Copying a role can hand out sensitive permissions. Confirm it’s you.')
    if (proof) await run('copy', { op: 'duplicate_role', fromKey: from, role: { key, name, permissions: [] }, ...proof }, { success: 'Role copied' })
  }
  return (
    <AdminSheet open title="Duplicate a role" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Copy from"><SelectField aria-label="Copy from" value={from} onChange={setFrom} items={sources.map((r) => ({ value: r.key, label: r.name }))} className="h-12 w-full" /></Field>
        <Field label="New key" hint="Lowercase letters, numbers and underscores."><Input size="brand" value={key} maxLength={32} onChange={(e) => setKey(e.target.value)} /></Field>
        <Field label="Name"><Input size="brand" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
        <p className="text-xs text-[var(--color-brand-text-muted)]">The copy ranks below you and keeps the source’s notification routing.</p>
        <Button size="cta-block" disabled={!key || !name.trim()} loading={busy === 'copy'} onClick={() => void save()}>Duplicate</Button>
      </div>
    </AdminSheet>
  )
}

function PermissionPicker({ data, value, onChange, inherited = [] }: { data: StaffData; value: string[]; onChange: (v: string[]) => void; inherited?: string[] }) {
  const offered = Object.keys(data.permissions).filter((p) => !data.ownerOnly.includes(p))
  return (
    <div className="max-h-56 space-y-3 overflow-y-auto rounded-xl border border-[var(--color-brand-border)] p-3">
      {[...new Set(offered.map(groupOf))].map((g) => (
        <div key={g}>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-brand-text-muted)]">{g}</p>
          <div className="flex flex-wrap gap-1.5">
            {offered.filter((p) => groupOf(p) === g).map((p) => (
              <OptionChip key={p} size="sm" title={data.permissions[p]} selected={value.includes(p) || inherited.includes(p)} disabled={inherited.includes(p)} onClick={() => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])}>{p.split('.')[1]}</OptionChip>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

const assignable = (d: StaffData) => d.roles.filter((r) => r.key !== 'owner' && r.rank > d.actorRank).map((r) => ({ value: r.key, label: r.name, description: r.description }))

function InviteSheet({ data, onClose, onDone }: { data: StaffData; onClose: () => void; onDone: () => Promise<void> }) {
  const { run, busy } = useAdminAction('/api/admin/staff', onDone)
  const roles = assignable(data)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [department, setDepartment] = useState('')
  const [roleKey, setRoleKey] = useState(roles[0]?.value ?? '')
  const [sendEmail, setSendEmail] = useState(true)
  const toast = useActionToast()
  return (
    <AdminSheet open title="Add a teammate" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-brand-text-secondary)]">We email them a link that signs them in and opens the portal, where they set their admin password and confirm it with an emailed code. They can also sign in to buddget with this email and use the admin icon beside their profile.</p>
        <Field label="Email"><Input size="brand" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input size="brand" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Department"><Input size="brand" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Support, Finance…" /></Field>
        </div>
        <Field label="Role"><SelectField aria-label="Role" value={roleKey} onChange={setRoleKey} items={roles} className="h-12 w-full" /></Field>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-brand-border)] px-4 py-3">
          <span className="text-sm text-[var(--color-brand-text)]">Email them an invite link</span>
          <Switch size="touch" checked={sendEmail} onCheckedChange={setSendEmail} aria-label="Email them an invite link" />
        </div>
        <Button size="cta-block" loading={busy === 'invite'} disabled={!email.trim() || !roleKey} onClick={async () => {
          let emailed = true
          const ok = await run('invite', { op: 'invite', email, displayName: name, department, roleKey, sendEmail }, { success: sendEmail ? 'Teammate added, invite sent' : 'Teammate added', then: (res: { emailSent?: boolean }) => { emailed = res.emailSent !== false } })
          if (!ok) return
          if (sendEmail && !emailed) toast('Added, but the invite email could not be sent. Open them and press Resend invite.')
          onClose()
        }}>Add teammate</Button>
      </div>
    </AdminSheet>
  )
}

function MemberSheet({ member, data, canManage, onClose, onDone }: { member: Member; data: StaffData; canManage: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const { run, busy } = useAdminAction('/api/admin/staff', async () => { await onDone(); onClose() })
  const stepUp = useStepUp()
  const [name, setName] = useState(member.display_name ?? '')
  const [department, setDepartment] = useState(member.department ?? '')
  const [roleKey, setRoleKey] = useState(member.role_key)
  const [extra, setExtra] = useState(member.extra_permissions)
  const [denied, setDenied] = useState(member.denied_permissions ?? [])
  const roles = assignable(data)
  const currentRole = data.roles.find((r) => r.key === roleKey)
  const editable = canManage && !member.isOwner && (data.roles.find((r) => r.key === member.role_key)?.rank ?? 0) > data.actorRank

  const guarded = async (key: string, body: Record<string, unknown>, why: string, opts: Parameters<typeof run>[2]) => {
    const proof = await stepUp(why, opts?.confirm)
    if (proof) await run(key, { ...body, id: member.id, ...proof }, confirmedInApp(proof) ? { ...opts, confirm: undefined } : opts)
  }

  return (
    <AdminSheet open title={member.display_name?.trim() || member.email} onClose={onClose} wide>
      <div className="space-y-4">
        {member.isOwner ? <Notice tone="info"><span className="flex items-center gap-2"><Lock className="size-4" aria-hidden />The owner account is permanent. Its role and access can’t be changed from the portal, by anyone.</span></Notice> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input size="brand" value={name} disabled={!editable} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Department"><Input size="brand" value={department} disabled={!editable} onChange={(e) => setDepartment(e.target.value)} /></Field>
        </div>
        {!member.isOwner ? <Field label="Role"><SelectField aria-label="Role" value={roleKey} onChange={setRoleKey} items={roles.some((r) => r.value === roleKey) ? roles : [...roles, { value: roleKey, label: data.roles.find((r) => r.key === roleKey)?.name ?? roleKey, description: '' }]} className="h-12 w-full" disabled={!editable} /></Field> : null}
        {!member.isOwner ? <div><p className="mb-2 text-xs font-medium text-[var(--color-brand-text-secondary)]">Extra permissions on top of the role</p><PermissionPicker data={data} value={extra} onChange={setExtra} inherited={currentRole?.permissions ?? []} /></div> : null}
        {!member.isOwner ? <div><p className="mb-2 text-xs font-medium text-[var(--color-brand-text-secondary)]">Blocked for this person, even if the role has it</p><PermissionPicker data={data} value={denied} onChange={setDenied} /></div> : null}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-brand-text-muted)]">
          <Pill tone={member.secured ? 'good' : 'warn'}>{member.secured ? 'Set up' : 'Not secured yet'}</Pill>
          <span>{member.liveSessions} active session{member.liveSessions === 1 ? '' : 's'} · last sign-in {ago(member.last_login_at)}</span>
        </div>
        {editable ? (
          <div className="space-y-3 border-t border-[var(--color-brand-border)] pt-4">
            <Button size="cta-block" loading={busy === 'save'} onClick={() => void guarded('save', { op: 'update', displayName: name, department, roleKey, extraPermissions: extra, deniedPermissions: denied, base: { extraPermissions: member.extra_permissions, deniedPermissions: member.denied_permissions ?? [] } }, 'Changing a role or permissions signs that person out of the portal. Confirm it’s you.', { success: 'Saved' })}>Save changes</Button>
            <div className="flex flex-wrap gap-2">
              {member.status === 'active'
                ? <Button variant="outline" size="touch" loading={busy === 'suspend'} onClick={() => void run('suspend', { op: 'suspend', id: member.id }, { success: 'Suspended', confirm: { title: `Suspend ${member.display_name?.trim() || member.email}?`, body: 'They lose portal access immediately.', destructive: true } })}>Suspend</Button>
                : <Button variant="outline" size="touch" loading={busy === 'restore'} onClick={() => void run('restore', { op: 'restore', id: member.id }, { success: 'Restored' })}>Restore</Button>}
              {!member.secured && member.status === 'active' ? <Button variant="outline" size="touch" loading={busy === 'resend'} onClick={() => void run('resend', { op: 'resend_invite', id: member.id }, { success: 'Invite sent' })}>Resend invite</Button> : null}
              {member.user_id ? <Button variant="outline" size="touch" onClick={() => void guarded('reset', { op: 'reset_credentials' }, 'This signs them out and forces them to set up their admin password again.', { success: 'Security reset' })}>Reset their security</Button> : null}
              <Button variant="destructive" size="touch" onClick={() => void guarded('remove', { op: 'remove' }, 'Removing a teammate revokes all their access.', { success: 'Removed', confirm: { title: 'Remove from the team?', destructive: true } })}>Remove</Button>
            </div>
          </div>
        ) : null}
      </div>
    </AdminSheet>
  )
}

function RoleSheet({ role, data, onClose, onDone }: { role: Role; data: StaffData; onClose: () => void; onDone: () => Promise<void> }) {
  const { run, busy } = useAdminAction('/api/admin/staff', async () => { await onDone(); onClose() })
  const stepUp = useStepUp()
  const [r, setR] = useState(role)
  return (
    <AdminSheet open title="New role" onClose={onClose} wide>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Key"><Input size="brand" value={r.key} onChange={(e) => setR({ ...r, key: e.target.value.toLowerCase() })} className="font-mono" /></Field>
          <Field label="Name"><Input size="brand" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></Field>
        </div>
        <Field label="Description"><Textarea rows={2} value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} /></Field>
        {data.actorIsOwner
          ? <Field label="Rank" hint={`Must be above ${data.actorRank}. Higher numbers have less authority.`}><Input size="brand" type="number" value={r.rank} onChange={(e) => setR({ ...r, rank: Number(e.target.value) })} /></Field>
          : <Field label="Rank" hint={RANK_OWNER_ONLY}><Input size="brand" type="number" value={r.rank} disabled readOnly /></Field>}
        <p className="text-xs text-[var(--color-brand-text-muted)]">The role starts with no permissions. Open it from Roles to choose what it can do.</p>
        <Button size="cta-block" loading={busy === 'role'} disabled={!r.key || !r.name.trim()} onClick={async () => {
          const proof = await stepUp('Creating a role changes what staff can do. Confirm it’s you.')
          if (proof && (await run('role', { op: 'upsert_role', ...proof, role: { key: r.key, name: r.name, description: r.description, permissions: [], rank: r.rank } }, { success: 'Role created' }))) adminNavigate('staff', { role: r.key })
        }}>Create role</Button>
      </div>
    </AdminSheet>
  )
}
