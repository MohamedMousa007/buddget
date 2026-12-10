'use client'

import { useState } from 'react'
import { ArrowLeft, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Textarea } from '@/components/ui/textarea'
import { canManageRole } from '@/lib/admin/delegation'
import { PERMISSIONS, PERMISSION_KEYS, resolvePermissions } from '@/lib/admin/permissions'
import { diffSize, permissionDiff } from '@/lib/admin/roleEditor'
import { useAdminAction } from '../../useAdminAction'
import { AdminSheet } from '../../ui/AdminSheet'
import { Field } from '../../ui/Field'
import { KeyValue, Notice, Panel } from '../../ui/Panel'
import { Pill } from '../../ui/Pill'
import { confirmedInApp, useStepUp } from '../../ui/StepUp'
import { RoleDot } from './RoleDot'
import { RolePermissionsTab } from './RolePermissionsTab'
import { RoleRoutesTab } from './RoleRoutesTab'
import { SaveBar } from './SaveBar'
import { actorOf, holds, memberName, type Member, type Role, type StaffData } from './types'

type Tab = 'permissions' | 'notifications' | 'members' | 'details'

/** Full-page role editor: Permissions (search, group switches, sticky diff save), Notifications, Members, Details. */
export function RoleEditor({ data, roleKey, canManage, onBack, onSaved, onEditMember, onDuplicate }: {
  data: StaffData; roleKey: string; canManage: boolean; onBack: () => void; onSaved: () => Promise<void>; onEditMember: (m: Member) => void; onDuplicate: (r: Role) => void
}) {
  const role = data.roles.find((r) => r.key === roleKey)
  const [tab, setTab] = useState<Tab>('permissions')
  const [visited, setVisited] = useState<ReadonlySet<Tab>>(new Set(['permissions']))
  // The draft keeps the version it was started from: a refetch mid-edit must not hand an old draft a fresh stamp.
  const [draft, setDraft] = useState<{ perms: string[]; version?: string } | null>(null)
  const stepUp = useStepUp()
  const { run, busy } = useAdminAction('/api/admin/staff', onSaved)

  if (!role) {
    return (
      <>
        <BackButton onBack={onBack} />
        <Notice tone="negative">That role no longer exists.</Notice>
      </>
    )
  }

  const actor = actorOf(data)
  const isOwnerRole = role.key === 'owner'
  const mayEdit = holds(data, 'roles.manage') && canManageRole(actor, role)
  const members = data.staff.filter((m) => m.role_key === role.key)
  const value = draft?.perms ?? role.permissions
  const stale = !!draft && draft.version !== role.updated_at
  const diff = permissionDiff(role.permissions, value)
  const signedIn = members.filter((m) => m.liveSessions > 0).length

  const pickTab = (t: Tab) => { setTab(t); setVisited((v) => new Set([...v, t])) }
  const save = async () => {
    const proof = await stepUp('Changing what a role can do signs everyone in it out of the portal. Confirm it’s you.')
    if (!proof) return
    const ok = await run('perms', { op: 'set_role_permissions', changes: [{ key: role.key, permissions: value, version: draft?.version }], ...proof }, { success: 'Permissions saved', then: () => setDraft(null) })
    if (!ok) await onSaved()
  }
  const remove = async () => {
    const confirm = { title: `Delete ${role.name}?`, destructive: true }
    const proof = await stepUp('Deleting a role changes what staff can do. Confirm it’s you.', confirm)
    if (proof && (await run('delrole', { op: 'delete_role', key: role.key, ...proof }, { success: 'Role deleted', confirm: confirmedInApp(proof) ? undefined : confirm }))) onBack()
  }

  return (
    <>
      <BackButton onBack={onBack} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center text-2xl font-semibold text-[var(--color-brand-text-primary)]"><RoleDot color={role.color} size="lg" />{role.name}</h1>
          <p className="mt-1 text-sm text-[var(--color-brand-text-secondary)]">{role.description ? `${role.description} ` : ''}{role.is_system ? 'System role' : 'Custom role'} · rank {role.rank} · {members.length} member{members.length === 1 ? '' : 's'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {holds(data, 'roles.manage') && !isOwnerRole ? <Button variant="outline" size="touch" onClick={() => onDuplicate(role)}>Duplicate</Button> : null}
          {canManage && mayEdit && !role.is_system ? <Button variant="destructive" size="touch" loading={busy === 'delrole'} disabled={members.length > 0} onClick={() => void remove()}>Delete role</Button> : null}
        </div>
      </div>

      <div className="mb-5">
        <SegmentedControl ariaLabel="Role editor section" fill={false} value={tab} onChange={pickTab}
          options={[{ value: 'permissions', label: 'Permissions' }, { value: 'notifications', label: 'Notifications' }, { value: 'members', label: 'Members', count: members.length }, { value: 'details', label: 'Details' }]} />
      </div>

      {isOwnerRole ? (
        <Notice tone="info"><span className="flex items-center gap-2"><Lock className="size-4" aria-hidden />The owner holds every permission and hears every event. This role can’t be changed.</span></Notice>
      ) : (
        <>
          {!mayEdit ? <div className="mb-4"><Notice tone="info">View only. You can change roles ranked below yours, and only the permissions you hold.</Notice></div> : null}
          <div hidden={tab !== 'permissions'}>
            {stale ? <div className="mb-4"><Notice tone="warning">Someone else changed this role while you were editing. Discard to load the latest, then make your changes again.</Notice></div> : null}
            <RolePermissionsTab role={role} actor={actor} value={value} onChange={(next) => setDraft(diffSize(permissionDiff(role.permissions, next)) ? { perms: next, version: draft?.version ?? role.updated_at } : null)} />
            <SaveBar
              count={diffSize(diff)}
              chips={<>{diff.added.map((p) => <Pill key={p} tone="good">+ {p}</Pill>)}{diff.removed.map((p) => <Pill key={p} tone="bad">− {p}</Pill>)}</>}
              note={signedIn ? `Saving signs ${signedIn} member${signedIn === 1 ? '' : 's'} out of the portal.` : undefined}
              saveLabel="Save changes"
              busy={busy === 'perms'}
              onDiscard={() => setDraft(null)}
              onSave={() => void save()}
            />
          </div>
          {visited.has('notifications') ? <div hidden={tab !== 'notifications'}><RoleRoutesTab role={role} canRoute={holds(data, 'notify.routing')} /></div> : null}
        </>
      )}
      {tab === 'members' ? <MembersTab role={role} members={members} onEdit={onEditMember} /> : null}
      {tab === 'details' ? <DetailsTab key={role.updated_at} role={role} data={data} editable={mayEdit && !role.is_system} onSaved={onSaved} /> : null}
    </>
  )
}

function BackButton({ onBack }: { onBack: () => void }) {
  return <Button variant="ghost" size="touch" className="-ms-3 mb-2" onClick={onBack}><ArrowLeft />All roles</Button>
}

/** Who holds the role, with per-person extras and denies. The Effective count opens a plain list of what they can do. */
function MembersTab({ role, members, onEdit }: { role: Role; members: Member[]; onEdit: (m: Member) => void }) {
  const [open, setOpen] = useState<Member | null>(null)
  const effective = (m: Member) => resolvePermissions(m.role_key, role.permissions, m.extra_permissions, m.denied_permissions)
  const list = (m: Member) => { const e = effective(m); return e.has('*') ? PERMISSION_KEYS : PERMISSION_KEYS.filter((p) => e.has(p)) }
  if (!members.length) return <Panel><p className="py-6 text-center text-sm text-[var(--color-brand-text-muted)]">Nobody holds this role yet.</p></Panel>
  return (
    <Panel title="Members" description="Effective permissions = role + extras − denies." flush>
      <ul className="divide-y divide-[var(--color-brand-border)]">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[var(--color-brand-text-primary)]">{memberName(m)}</p>
              <p className="truncate text-xs text-[var(--color-brand-text-muted)]">{m.department ?? '—'}{m.status === 'suspended' ? ' · suspended' : ''}</p>
            </div>
            <div className="flex min-w-0 flex-wrap gap-1">
              {m.extra_permissions.map((p) => <Pill key={`+${p}`} tone="good">+ {p}</Pill>)}
              {m.denied_permissions.map((p) => <Pill key={`-${p}`} tone="bad">− {p}</Pill>)}
              {!m.extra_permissions.length && !m.denied_permissions.length ? <span className="text-xs text-[var(--color-brand-text-muted)]">No exceptions</span> : null}
            </div>
            <Button variant="ghost" size="touch" onClick={() => setOpen(m)}>{list(m).length} effective</Button>
            {!m.isOwner ? <Button variant="outline" size="touch" onClick={() => onEdit(m)}>Edit</Button> : null}
          </li>
        ))}
      </ul>
      {open ? (
        <AdminSheet open title={`What ${memberName(open)} can do`} onClose={() => setOpen(null)}>
          <ul className="space-y-2">
            {list(open).map((p) => <li key={p} className="text-sm text-[var(--color-brand-text-primary)]">{PERMISSIONS[p]}<span className="block font-mono text-xs text-[var(--color-brand-text-muted)]">{p}</span></li>)}
          </ul>
          {!open.isOwner ? <p className="mt-4 text-xs text-[var(--color-brand-text-muted)]">Owner-only permissions are never included.</p> : null}
        </AdminSheet>
      ) : null}
    </Panel>
  )
}

/** Name, description and rank. Custom roles only; saving sends the stored permissions unchanged plus the loaded version. */
function DetailsTab({ role, data, editable, onSaved }: { role: Role; data: StaffData; editable: boolean; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(role.name)
  const [description, setDescription] = useState(role.description)
  const [rank, setRank] = useState(role.rank)
  const stepUp = useStepUp()
  const { run, busy } = useAdminAction('/api/admin/staff', onSaved)
  if (!editable) {
    return (
      <Panel title="Details" description={role.is_system ? 'System roles keep their key, name and rank.' : undefined}>
        <div className="space-y-3">
          <KeyValue label="Key" mono>{role.key}</KeyValue>
          <KeyValue label="Name">{role.name}</KeyValue>
          <KeyValue label="Description">{role.description || '—'}</KeyValue>
          <KeyValue label="Rank">{role.rank}</KeyValue>
        </div>
      </Panel>
    )
  }
  const dirty = name !== role.name || description !== role.description || rank !== role.rank
  return (
    <Panel title="Details">
      <div className="space-y-4">
        <KeyValue label="Key" mono>{role.key}</KeyValue>
        <Field label="Name"><Input size="brand" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Description"><Textarea rows={2} value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} /></Field>
        <Field label="Rank" hint={`Must be above ${data.actorRank}. Higher numbers have less authority.`}><Input size="brand" type="number" value={rank} onChange={(e) => setRank(Number(e.target.value))} /></Field>
        <Button size="cta-block" disabled={!dirty || !name.trim()} loading={busy === 'details'} onClick={async () => {
          const proof = await stepUp('Changing a role changes what staff can do. Confirm it’s you.')
          if (proof) await run('details', { op: 'upsert_role', version: role.updated_at, ...proof, role: { key: role.key, name, description, rank, permissions: role.permissions } }, { success: 'Role saved' })
        }}>Save details</Button>
      </div>
    </Panel>
  )
}
