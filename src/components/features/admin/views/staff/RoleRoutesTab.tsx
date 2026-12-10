'use client'

import { useMemo, useState } from 'react'
import { Switch } from '@/components/ui/switch'
import { NOTIFY_AREAS, NOTIFY_EVENTS, SEVERITY_LABEL, type Severity } from '@/lib/admin/notifyEvents'
import { useAdminQuery } from '../../adminClient'
import { useAdminAction } from '../../useAdminAction'
import { Loading, Notice, Panel } from '../../ui/Panel'
import { Pill, type Tone } from '../../ui/Pill'
import { SaveBar } from './SaveBar'
import type { Role } from './types'

interface Settings {
  routes: Array<{ event_key: string; role_key: string; push: boolean; email: boolean }>
  roles: Array<{ key: string; editable: boolean }>
}
type Channels = { push: boolean; email: boolean }

const EVENTS = NOTIFY_EVENTS.filter((e) => e.key !== 'manual')
const SEVERITY_TONE: Record<Severity, Tone> = { urgent: 'bad', high: 'warn', normal: 'brand', low: 'neutral' }
const due = (h: number) => (h < 24 ? `${h}h` : `${Math.round(h / 24)}d`)

/** This role's routes: Push and Email per event, grouped by area. Saved routes take effect at once. */
export function RoleRoutesTab({ role, canRoute }: { role: Role; canRoute: boolean }) {
  if (!canRoute) return <Notice tone="info">Seeing and changing a role’s notifications needs the “Change who gets which notification” permission.</Notice>
  return <Routes role={role} />
}

function Routes({ role }: { role: Role }) {
  const { data, error, refresh } = useAdminQuery<Settings>('/api/admin/notify')
  const { run, busy } = useAdminAction('/api/admin/notify', refresh)
  const [draft, setDraft] = useState<Record<string, Channels>>({})
  const saved = useMemo(() => {
    const out: Record<string, Channels> = {}
    for (const e of EVENTS) {
      const r = data?.routes.find((x) => x.event_key === e.key && x.role_key === role.key)
      out[e.key] = { push: r?.push ?? true, email: r?.email ?? true }
    }
    return out
  }, [data, role.key])

  if (error && !data) return <Notice tone="negative">{error}</Notice>
  if (!data) return <Loading rows={6} />

  const editable = data.roles.find((r) => r.key === role.key)?.editable ?? false
  const current = (k: string) => draft[k] ?? saved[k]!
  const changed = Object.keys(draft).filter((k) => draft[k]!.push !== saved[k]!.push || draft[k]!.email !== saved[k]!.email)
  const set = (k: string, c: Partial<Channels>) => setDraft((d) => ({ ...d, [k]: { ...current(k), ...c } }))
  const label = (k: string) => EVENTS.find((e) => e.key === k)?.label ?? k
  const canOpen = (perm: string | null) => !perm || role.permissions.includes('*') || role.permissions.includes(perm)

  const chips = changed.flatMap((k) => (['push', 'email'] as const)
    .filter((c) => draft[k]![c] !== saved[k]![c])
    .map((c) => <Pill key={`${k}:${c}`} tone={draft[k]![c] ? 'good' : 'bad'}>{draft[k]![c] ? '+' : '−'} {c === 'push' ? 'Push' : 'Email'}: {label(k)}</Pill>))

  return (
    <>
      <Notice tone="info">Every role gets every event unless you switch it off here. Changes take effect when you save.{editable ? '' : ' You can view these routes but not change them.'}</Notice>
      <div className="mt-4 space-y-4">
        {NOTIFY_AREAS.map((area) => {
          const events = EVENTS.filter((e) => e.area === area.key)
          if (!events.length) return null
          return (
            <Panel key={area.key} title={area.label} flush>
              <ul className="divide-y divide-[var(--color-brand-border)]">
                {events.map((e) => {
                  const fixed = !!e.forcedPermission
                  return (
                    <li key={e.key} className="flex min-h-14 flex-wrap items-center gap-3 px-5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[var(--color-brand-text-primary)]">{e.label}</p>
                        <p className="text-xs text-[var(--color-brand-text-muted)]">Due in {due(e.dueHours)}{fixed ? ' · always goes to approvers only' : ''}</p>
                      </div>
                      <Pill tone={SEVERITY_TONE[e.severity]}>{SEVERITY_LABEL[e.severity]}</Pill>
                      {fixed ? <Pill>Fixed</Pill> : !canOpen(e.viewPermission) ? <Pill tone="warn">Can’t open the details</Pill> : null}
                      <label className="flex min-h-11 items-center gap-2 text-xs">Push<Switch size="touch" checked={!fixed && current(e.key).push} disabled={!editable || fixed} aria-label={`${e.label}: push`} onCheckedChange={(v) => set(e.key, { push: v })} /></label>
                      <label className="flex min-h-11 items-center gap-2 text-xs">Email<Switch size="touch" checked={!fixed && current(e.key).email} disabled={!editable || fixed} aria-label={`${e.label}: email`} onCheckedChange={(v) => set(e.key, { email: v })} /></label>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )
        })}
      </div>
      <SaveBar
        count={changed.length}
        chips={chips}
        saveLabel="Save routes"
        busy={busy === 'routes'}
        onDiscard={() => setDraft({})}
        onSave={() => void run('routes', { op: 'set_routes', changes: changed.map((k) => ({ eventKey: k, roleKey: role.key, ...draft[k]! })) }, { success: 'Notifications saved', then: () => setDraft({}) })}
      />
    </>
  )
}
