'use client'

import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canManageRole } from '@/lib/admin/delegation'
import { ROUTABLE_EVENTS, levelCounts } from '@/lib/admin/roleEditor'
import { DataTable, type Column } from '../../ui/DataTable'
import { Panel } from '../../ui/Panel'
import { Pill } from '../../ui/Pill'
import { RoleDot } from './RoleDot'
import { actorOf, holds, type Role, type StaffData } from './types'

export function LevelPills({ permissions }: { permissions: readonly string[] }) {
  if (permissions.includes('*')) return <span className="text-[var(--color-brand-text-secondary)]">Everything</span>
  const c = levelCounts(permissions)
  if (!c.view && !c.act && !c.danger) return <span className="text-[var(--color-brand-text-muted)]">None</span>
  return (
    <span className="flex flex-wrap gap-1">
      {c.view ? <Pill tone="brand">{c.view} view</Pill> : null}
      {c.act ? <Pill tone="warn">{c.act} act</Pill> : null}
      {c.danger ? <Pill tone="bad">{c.danger} danger</Pill> : null}
    </span>
  )
}

/** One row per role with a summary; open one for the full-page editor, duplicate to start a custom role. */
export function RolesList({ data, onOpen, onCreate, onDuplicate }: { data: StaffData; onOpen: (r: Role) => void; onCreate: () => void; onDuplicate: (r: Role) => void }) {
  const actor = actorOf(data)
  const canEditRoles = holds(data, 'roles.manage')
  const members = (key: string) => data.staff.filter((m) => m.role_key === key).length
  const notifications = (key: string) => {
    if (key === 'owner') return 'All + escalations'
    const n = data.routeCounts?.[key]
    if (n === undefined) return '—'
    return n === ROUTABLE_EVENTS.length ? `All ${n} events` : `${n} event${n === 1 ? '' : 's'}`
  }

  const columns: Column<Role>[] = [
    { key: 'role', header: 'Role', cell: (r) => (
      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
        <RoleDot color={r.color} />
        <span className="font-medium text-[var(--color-brand-text-primary)]">{r.name}</span>
        <Pill tone={r.is_system ? 'neutral' : 'brand'}>{r.is_system ? 'System' : 'Custom'}</Pill>
      </span>
    ) },
    { key: 'members', header: 'Members', numeric: true, cell: (r) => members(r.key) },
    { key: 'perms', header: 'Permissions', cell: (r) => <LevelPills permissions={r.permissions} /> },
    { key: 'notify', header: 'Notifications', cell: (r) => <span className="text-[var(--color-brand-text-secondary)]">{notifications(r.key)}</span> },
    { key: 'rank', header: 'Rank', numeric: true, wide: true, cell: (r) => r.rank },
    { key: 'actions', header: '', cell: (r) => (
      // The row itself opens the role; these buttons must not also trigger it.
      <span className="flex flex-wrap justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        {r.key === 'owner' ? <span className="text-xs text-[var(--color-brand-text-muted)]">Locked</span> : null}
        {canEditRoles && r.key !== 'owner' ? <Button variant="ghost" size="touch" onClick={() => onDuplicate(r)}>Duplicate</Button> : null}
        {r.key !== 'owner' ? <Button variant="ghost" size="touch" onClick={() => onOpen(r)}>{canEditRoles && canManageRole(actor, r) ? 'Edit' : 'Open'}</Button> : null}
      </span>
    ) },
  ]

  return (
    <Panel
      title="Roles"
      description="Lower rank = more power. You can change roles ranked below you and grant only what you hold."
      actions={canEditRoles ? <Button size="touch" onClick={onCreate}><Plus />New role</Button> : undefined}
      flush
    >
      <DataTable rows={data.roles} columns={columns} rowKey={(r) => r.key} onRowClick={onOpen} />
    </Panel>
  )
}
