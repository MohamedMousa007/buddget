'use client'

import { PERMISSION_GROUPS, PERMISSION_KEYS, permissionGroup } from '@/lib/admin/permissions'
import { Panel } from '../../ui/Panel'
import { RoleDot } from './RoleDot'
import type { StaffData } from './types'

/** The old permission matrix, read-only: every role side by side, for audits. Edits happen in the role editor. */
export function RoleCompare({ data }: { data: StaffData }) {
  const has = (perms: string[], roleKey: string, p: string) => (perms.includes('*') ? !data.ownerOnly.includes(p) || roleKey === 'owner' : perms.includes(p))
  return (
    <Panel title="Compare roles" description="Read only. Open a role from Roles to change it. Lower rank = more power." flush>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-xs">
          <thead>
            <tr className="border-b border-[var(--color-brand-border)]">
              <th className="px-4 py-2.5 text-start text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-brand-text-muted)]">Permission</th>
              {data.roles.map((r) => (
                <th key={r.key} className="px-2 py-2.5 text-center">
                  <RoleDot color={r.color} />
                  <span className="font-semibold text-[var(--color-brand-text-primary)]">{r.name}</span>
                  <span className="block font-normal text-[var(--color-brand-text-muted)]">rank {r.rank}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSION_GROUPS.map((g) => (
              <GroupRows key={g.key} label={g.label} perms={PERMISSION_KEYS.filter((p) => permissionGroup(p) === g.key)} data={data} has={has} />
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function GroupRows({ label, perms, data, has }: { label: string; perms: string[]; data: StaffData; has: (perms: string[], roleKey: string, p: string) => boolean }) {
  return (
    <>
      <tr><td colSpan={data.roles.length + 1} className="bg-[var(--color-brand-elevated)]/60 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-brand-text-muted)]">{label}</td></tr>
      {perms.map((p) => (
        <tr key={p} className="border-b border-[var(--color-brand-border)]">
          <td className="px-4 py-2"><span className="text-[var(--color-brand-text-primary)]">{data.permissions[p]}</span><span className="block font-mono text-[var(--color-brand-text-muted)]">{p}</span></td>
          {data.roles.map((r) => (
            <td key={r.key} className="px-2 py-2 text-center">
              {has(r.permissions, r.key, p) ? <span className="text-[var(--color-brand-green)]" aria-label={`${r.name}: allowed`}>●</span> : <span className="text-[var(--color-brand-border-strong)]" aria-label={`${r.name}: not allowed`}>○</span>}
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}
