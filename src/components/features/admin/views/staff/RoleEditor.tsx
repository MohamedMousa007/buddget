'use client'

import { useState } from 'react'
import { ArrowLeft, Lock, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { OptionChip } from '@/components/ui/OptionChip'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Textarea } from '@/components/ui/textarea'
import { RANK_OWNER_ONLY, canManageRole } from '@/lib/admin/delegation'
import { PERMISSIONS, PERMISSION_KEYS, resolvePermissions } from '@/lib/admin/permissions'
import { canToggle, diffSize, permissionDiff, resetDraft } from '@/lib/admin/roleEditor'
import { systemDefaults } from '@/lib/admin/systemRoles'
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
  const defaults = role.is_system ? systemDefaults(role.key) : null
  const resetTo = defaults && mayEdit ? resetDraft(value, defaults, (p) => canToggle(actor, role, p)) : null
  const resetChanges = resetTo ? diffSize(permissionDiff(value, resetTo)) : 0
  const setValue = (next: string[]) => setDraft(diffSize(permissionDiff(role.permissions, next)) ? { perms: next, version: draft?.version ?? role.updated_at } : null)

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
            {resetTo ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--color-brand-text-secondary)]">{resetChanges ? `${resetChanges} permission${resetChanges === 1 ? ' differs' : 's differ'} from this system role’s defaults.` : 'Matches this system role’s defaults.'}</p>
                {/* Loads the defaults into the draft only; nothing is saved until Save changes, which shows the diff. */}
                <Button variant="outline" size="touch" disabled={!resetChanges} onClick={() => setValue(resetTo)}><RotateCcw />Reset to defaults</Button>
              </div>
            ) : null}
            <RolePermissionsTab role={role} actor={actor} value={value} onChange={setValue} />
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
      {tab === 'details' ? <DetailsTab key={role.updated_at} role={role} data={data} editable={mayEdit && !role.is_system} colorEditable={mayEdit} onSaved={onSaved} /> : null}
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

const COLORS = ['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6'] as const
const COLOR_NAME: Record<(typeof COLORS)[number], string> = { 'cat-1': 'Teal', 'cat-2': 'Gold', 'cat-3': 'Coral', 'cat-4': 'Indigo', 'cat-5': 'Blue', 'cat-6': 'Violet' }

/** The role's colour dot, saved at once (cosmetic: no step-up). Any role the viewer may manage, system roles included. */
function ColorPicker({ role, onSaved }: { role: Role; onSaved: () => Promise<void> }) {
  const { run, busy } = useAdminAction('/api/admin/staff', onSaved)
  const pick = (color: string | null) => { if (color !== (role.color ?? null)) void run('color', { op: 'set_role_color', key: role.key, color }, { success: 'Colour saved' }) }
  return (
    <div role="group" aria-label="Role colour" className="flex flex-wrap gap-2">
      <OptionChip selected={!role.color} disabled={busy === 'color'} onClick={() => pick(null)}>None</OptionChip>
      {COLORS.map((c) => (
        <OptionChip key={c} selected={role.color === c} disabled={busy === 'color'} onClick={() => pick(c)}><RoleDot color={c} />{COLOR_NAME[c]}</OptionChip>
      ))}
    </div>
  )
}

/**
 * Name, description, rank and colour. Name, description and rank are for custom roles only; saving sends the stored
 * permissions unchanged plus the loaded version. Only the owner changes a rank (DECISIONS Q5); the API refuses it too.
 */
function DetailsTab({ role, data, editable, colorEditable, onSaved }: { role: Role; data: StaffData; editable: boolean; colorEditable: boolean; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(role.name)
  const [description, setDescription] = useState(role.description)
  const [rank, setRank] = useState(role.rank)
  const stepUp = useStepUp()
  const { run, busy } = useAdminAction('/api/admin/staff', onSaved)
  const color = colorEditable ? (
    <div className="space-y-1.5"><span className="block text-xs font-medium text-[var(--color-brand-text-secondary)]">Colour</span><ColorPicker role={role} onSaved={onSaved} /></div>
  ) : null
  if (!editable) {
    return (
      <Panel title="Details" description={role.is_system ? 'System roles keep their key, name and rank.' : undefined}>
        <div className="space-y-3">
          <KeyValue label="Key" mono>{role.key}</KeyValue>
          <KeyValue label="Name">{role.name}</KeyValue>
          <KeyValue label="Description">{role.description || '—'}</KeyValue>
          <KeyValue label="Rank">{role.rank}</KeyValue>
          {color}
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
        {data.actorIsOwner
          ? <Field label="Rank" hint="Must be 1 or more. Higher numbers have less authority."><Input size="brand" type="number" value={rank} onChange={(e) => setRank(Number(e.target.value))} /></Field>
          : <Field label="Rank" hint={RANK_OWNER_ONLY}><Input size="brand" type="number" value={role.rank} disabled readOnly /></Field>}
        {color}
        <Button size="cta-block" disabled={!dirty || !name.trim()} loading={busy === 'details'} onClick={async () => {
          const proof = await stepUp('Changing a role changes what staff can do. Confirm it’s you.')
          if (proof) await run('details', { op: 'upsert_role', version: role.updated_at, ...proof, role: { key: role.key, name, description, rank, permissions: role.permissions } }, { success: 'Role saved' })
        }}>Save details</Button>
      </div>
    </Panel>
  )
}
