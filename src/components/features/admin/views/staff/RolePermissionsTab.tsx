'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { OptionChip } from '@/components/ui/OptionChip'
import { Switch } from '@/components/ui/switch'
import type { Actor } from '@/lib/admin/delegation'
import { PERMISSIONS, isOwnerOnly, permissionLevel, type Permission } from '@/lib/admin/permissions'
import { canToggle, setGroup, visibleGroups } from '@/lib/admin/roleEditor'
import { Panel } from '../../ui/Panel'
import { Pill } from '../../ui/Pill'
import type { Role } from './types'

const LEVEL = { view: { tone: 'brand', label: 'View' }, act: { tone: 'warn', label: 'Act' }, danger: { tone: 'bad', label: 'Danger' } } as const

/** Permissions grouped by area: plain-language rows with a level pill and a switch, a master switch per group, search. */
export function RolePermissionsTab({ role, actor, value, onChange }: { role: Role; actor: Actor; value: string[]; onChange: (next: string[]) => void }) {
  const [query, setQuery] = useState('')
  const [onlyGranted, setOnlyGranted] = useState(false)
  const granted = useMemo(() => new Set(value), [value])
  const groups = visibleGroups({ query, onlyGranted, granted })
  const toggleable = (p: Permission) => canToggle(actor, role, p)
  const flip = (p: Permission, on: boolean) => onChange(on ? [...value, p] : value.filter((x) => x !== p))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-brand-text-muted)]" aria-hidden />
          <Input aria-label="Search permissions" placeholder="Search permissions" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 ps-9" />
        </div>
        <OptionChip selected={onlyGranted} onClick={() => setOnlyGranted((v) => !v)}>Show only granted</OptionChip>
      </div>
      {groups.length === 0 ? <p className="py-8 text-center text-sm text-[var(--color-brand-text-muted)]">No permission matches.</p> : null}
      <div className="grid gap-4 xl:grid-cols-2">
        {groups.map((g) => {
          const counted = g.perms.filter((p) => !isOwnerOnly(p))
          const on = counted.filter((p) => granted.has(p)).length
          const switchable = g.perms.filter(toggleable)
          return (
            <Panel
              key={g.key}
              title={g.label}
              description={`${on} of ${counted.length} on`}
              actions={
                <label className="flex min-h-11 items-center gap-2 text-xs text-[var(--color-brand-text-secondary)]">
                  All
                  <Switch size="touch" aria-label={`All in ${g.label}`} checked={counted.length > 0 && on === counted.length} disabled={switchable.length === 0}
                    onCheckedChange={(v) => onChange(setGroup(value, g.perms, v, toggleable))} />
                </label>
              }
              flush
            >
              <ul className="divide-y divide-[var(--color-brand-border)]">
                {g.perms.map((p) => {
                  const ownerOnly = isOwnerOnly(p)
                  const level = LEVEL[permissionLevel(p)]
                  return (
                    <li key={p} className="flex min-h-14 items-center gap-3 px-5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[var(--color-brand-text-primary)]">{PERMISSIONS[p]}</p>
                        <p className="font-mono text-xs text-[var(--color-brand-text-muted)]">{p}{ownerOnly ? ' · owner only' : ''}</p>
                      </div>
                      {ownerOnly ? <Pill>Owner only</Pill> : <Pill tone={level.tone}>{level.label}</Pill>}
                      <Switch size="touch" aria-label={PERMISSIONS[p]} checked={!ownerOnly && granted.has(p)} disabled={!toggleable(p)} onCheckedChange={(v) => flip(p, v)} />
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}
