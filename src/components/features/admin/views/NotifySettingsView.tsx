'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { SelectField } from '@/components/ui/SelectField'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { NOTIFY_AREAS, NOTIFY_EVENTS, SEVERITY_LABEL } from '@/lib/admin/notifyEvents'
import { useAdminQuery } from '../adminClient'
import { useAdminAction } from '../useAdminAction'
import { AdminSheet } from '../ui/AdminSheet'
import { Field } from '../ui/Field'
import { Loading, Notice, PageHeader, Panel } from '../ui/Panel'
import { Pill } from '../ui/Pill'

interface Route { event_key: string; role_key: string; push: boolean; email: boolean }
interface Settings {
  enabled: boolean; backupRoleKey: string | null; isOwner: boolean; routes: Route[]
  roles: Array<{ key: string; name: string; rank: number; color: string | null; editable: boolean }>
  team: Array<{ id: string; name: string; roleKey: string; notifyEmail: boolean; hasPhone: boolean }>
}
type Channels = { push: boolean; email: boolean }

const ROUTABLE = NOTIFY_EVENTS.filter((e) => !e.forcedPermission && e.key !== 'manual')

/** Who hears about what: per-role routing (all on by default), the escalation backup, and each person's alert email. */
export default function NotifySettingsView() {
  const { data, error, refresh } = useAdminQuery<Settings>('/api/admin/notify')
  const { run, busy } = useAdminAction('/api/admin/notify', refresh)
  const [roleKey, setRoleKey] = useState('')
  const [draft, setDraft] = useState<Record<string, Channels>>({})
  const [emailOff, setEmailOff] = useState<{ id: string; name: string } | null>(null)
  const [reason, setReason] = useState('')

  const role = data?.roles.find((r) => r.key === roleKey) ?? data?.roles.find((r) => r.editable) ?? data?.roles[0]
  const saved = useMemo(() => {
    const out: Record<string, Channels> = {}
    for (const e of ROUTABLE) {
      const r = data?.routes.find((x) => x.event_key === e.key && x.role_key === role?.key)
      out[e.key] = { push: r?.push ?? true, email: r?.email ?? true }
    }
    return out
  }, [data, role?.key])
  const current = (k: string) => draft[k] ?? saved[k]!
  const changed = Object.keys(draft).filter((k) => draft[k]!.push !== saved[k]!.push || draft[k]!.email !== saved[k]!.email)
  const set = (k: string, c: Partial<Channels>) => setDraft((d) => ({ ...d, [k]: { ...current(k), ...c } }))
  const pickRole = (k: string) => { setRoleKey(k); setDraft({}) }

  if (error && !data) return <Notice tone="negative">{error}</Notice>
  if (!data || !role) return <Loading />

  const saveRoutes = () => run('routes', { op: 'set_routes', changes: changed.map((k) => ({ eventKey: k, roleKey: role.key, ...draft[k]! })) }, { success: 'Routing saved', then: () => setDraft({}) })

  return (
    <>
      <PageHeader title="Notifications" description="Every role hears every event unless you switch it off here. Financial access requests always go to the owner only." />

      {data.isOwner ? (
        <Panel title="Alerts">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-sm">Send pushes and emails for to-dos</span>
            <Switch size="touch" checked={data.enabled} disabled={busy === 'enabled'} aria-label="Send admin alerts" onCheckedChange={(v) => void run('enabled', { op: 'set_enabled', enabled: v }, { success: v ? 'Alerts on' : 'Alerts off' })} />
          </div>
          {!data.enabled ? <p className="mt-2 text-xs text-[var(--color-brand-text-muted)]">Off: no to-dos are raised and nothing is sent.</p> : null}
          <Field label="Escalation backup" hint="Told once when an escalated to-do is still open two reminders later." className="mt-4">
            <SelectField aria-label="Escalation backup role" value={data.backupRoleKey ?? ''} onChange={(v) => void run('backup', { op: 'set_backup_role', roleKey: v || null }, { success: 'Saved' })}
              items={[{ value: '', label: 'Nobody' }, ...data.roles.filter((r) => r.key !== 'owner').map((r) => ({ value: r.key, label: r.name }))]} className="h-12 w-full" />
          </Field>
        </Panel>
      ) : null}

      <Panel title="Routing" actions={changed.length ? <Button size="touch" loading={busy === 'routes'} onClick={() => void saveRoutes()}>Save {changed.length}</Button> : null}>
        <Field label="Role">
          <SelectField aria-label="Role" value={role.key} onChange={pickRole} items={data.roles.map((r) => ({ value: r.key, label: r.editable ? r.name : `${r.name} (view only)` }))} className="h-12 w-full" />
        </Field>
        <div className="mt-4 space-y-5">
          {NOTIFY_AREAS.map((area) => {
            const events = ROUTABLE.filter((e) => e.area === area.key)
            if (!events.length) return null
            return (
              <div key={area.key}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-brand-text-muted)]">{area.label}</p>
                {events.map((e) => (
                  <div key={e.key} className="flex min-h-11 items-center gap-3 border-b border-[var(--color-brand-border)] py-2 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">{e.label}</p>
                      <p className="text-xs text-[var(--color-brand-text-muted)]">{SEVERITY_LABEL[e.severity]}</p>
                    </div>
                    <label className="flex items-center gap-2 text-xs">Push<Switch size="touch" checked={current(e.key).push} disabled={!role.editable} aria-label={`${e.label}: push`} onCheckedChange={(v) => set(e.key, { push: v })} /></label>
                    <label className="flex items-center gap-2 text-xs">Email<Switch size="touch" checked={current(e.key).email} disabled={!role.editable} aria-label={`${e.label}: email`} onCheckedChange={(v) => set(e.key, { email: v })} /></label>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </Panel>

      <Panel title="Team delivery">
        {data.team.map((m) => (
          <div key={m.id} className="flex min-h-11 items-center gap-3 border-b border-[var(--color-brand-border)] py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{m.name}</p>
              <p className="text-xs text-[var(--color-brand-text-muted)]">{data.roles.find((r) => r.key === m.roleKey)?.name ?? m.roleKey}</p>
            </div>
            {m.hasPhone ? <Pill tone="good">Phone</Pill> : <Pill tone="warn">No phone</Pill>}
            <Switch size="touch" checked={m.notifyEmail} disabled={!data.isOwner || busy === `email-${m.id}`} aria-label={`${m.name}: alert emails`}
              onCheckedChange={(v) => (v ? void run(`email-${m.id}`, { op: 'set_email', staffId: m.id, enabled: true }, { success: 'Emails on' }) : setEmailOff({ id: m.id, name: m.name }))} />
          </div>
        ))}
        {!data.isOwner ? <p className="mt-2 text-xs text-[var(--color-brand-text-muted)]">Only the owner can turn someone’s alert emails off.</p> : null}
      </Panel>

      {emailOff ? (
        <AdminSheet open title={`Turn off emails for ${emailOff.name}?`} onClose={() => { setEmailOff(null); setReason('') }}>
          <div className="space-y-4">
            {!data.team.find((m) => m.id === emailOff.id)?.hasPhone ? <Notice tone="warning">They have no phone linked, so they would get no alerts at all.</Notice> : null}
            <Field label="Why"><Textarea value={reason} maxLength={300} rows={2} onChange={(e) => setReason(e.target.value)} /></Field>
            <Button size="cta-block" disabled={!reason.trim()} loading={busy === `email-${emailOff.id}`}
              onClick={() => void run(`email-${emailOff.id}`, { op: 'set_email', staffId: emailOff.id, enabled: false, reason }, { success: 'Emails off' }).then((ok) => { if (ok) { setEmailOff(null); setReason('') } })}>Turn off</Button>
          </div>
        </AdminSheet>
      ) : null}
    </>
  )
}
