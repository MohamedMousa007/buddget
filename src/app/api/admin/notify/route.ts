import { checkRouteEdit, isOwnerActor, type Actor } from '@/lib/admin/delegation'
import { isNotifyEventKey, notifyEvent } from '@/lib/admin/notifyEvents'
import { OWNER_ROLE } from '@/lib/admin/permissions'
import { bad, guardAdmin, json } from '@/lib/server/admin/guard'
import { notifyBody, readValidated } from '@/lib/server/admin/bodySchemas'
import { loadRoutes, loadRoutingStaff } from '@/lib/server/admin/todos'
import { UUID_RE } from '@/lib/server/admin/targets'
import type { AdminContext } from '@/lib/server/admin/guard'

const SETTING_KEYS = ['admin_notify_enabled', 'admin_notify_escalation_backup_role']

const actorOf = (ctx: AdminContext): Actor => ({ roleKey: ctx.role.key, rank: ctx.role.rank, permissions: ctx.permissions })

/** GET: routing matrix, backup role, team delivery. Needs notify.routing (the owner holds every permission). */
export async function GET(req: Request) {
  const g = await guardAdmin(req, { permission: 'notify.routing' })
  if (!g.ok) return g.res
  const { ctx } = g
  const [{ staff, roles }, routes, { data: settings }, { data: people }, { data: colors }] = await Promise.all([
    loadRoutingStaff(ctx.service),
    loadRoutes(ctx.service),
    ctx.service.from('platform_settings').select('key, value').in('key', SETTING_KEYS),
    ctx.service.from('admin_staff').select('id, display_name, email').limit(500),
    ctx.service.from('admin_roles').select('key, color').limit(200),
  ])
  const setting = (k: string) => settings?.find((s) => s.key === k)?.value
  const names = new Map((people ?? []).map((p) => [p.id, p.display_name?.trim() || p.email.split('@')[0]!]))
  const actor = actorOf(ctx)
  return json({
    enabled: setting('admin_notify_enabled') === true,
    backupRoleKey: typeof setting('admin_notify_escalation_backup_role') === 'string' ? setting('admin_notify_escalation_backup_role') || null : null,
    roles: roles
      .sort((a, b) => a.rank - b.rank)
      .map((r) => ({ key: r.key, name: r.name, rank: r.rank, color: colors?.find((c) => c.key === r.key)?.color ?? null, editable: checkRouteEdit(actor, { key: r.key, rank: r.rank }).ok })),
    routes,
    team: staff
      .filter((s) => s.status === 'active')
      .map((s) => ({ id: s.id, name: names.get(s.id) ?? '', roleKey: s.roleKey, notifyEmail: s.notifyEmail, hasPhone: !!s.userId })),
    isOwner: isOwnerActor(actor),
  })
}

/** POST {op}: set_routes (diff, per-role delegation check), set_email / set_backup_role / set_enabled (owner only). */
export async function POST(req: Request) {
  const g = await guardAdmin(req, { permission: 'notify.routing' })
  if (!g.ok) return g.res
  const { ctx } = g
  const body = await readValidated(req, notifyBody)
  if (!body) return bad('Unknown action.')
  const actor = actorOf(ctx)
  const owner = isOwnerActor(actor)

  if (body.op === 'set_routes') {
    const changes = body.changes ?? []
    if (!changes.length) return bad('Nothing to save.')
    const { data: roles } = await ctx.service.from('admin_roles').select('key, rank').limit(200)
    const rank = new Map((roles ?? []).map((r) => [r.key, r.rank]))
    for (const c of changes) {
      if (!isNotifyEventKey(c.eventKey) || notifyEvent(c.eventKey).forcedPermission) return bad(`${c.eventKey} cannot be routed.`)
      const r = rank.get(c.roleKey)
      if (r === undefined) return bad('Unknown role.')
      const v = checkRouteEdit(actor, { key: c.roleKey, rank: r })
      if (!v.ok) return bad(v.reason, 403)
    }
    const before = await loadRoutes(ctx.service)
    const now = new Date().toISOString()
    const { error } = await ctx.service
      .from('admin_notify_routes')
      .upsert(changes.map((c) => ({ event_key: c.eventKey, role_key: c.roleKey, push: c.push, email: c.email, updated_by: ctx.staff.id, updated_at: now })), { onConflict: 'event_key,role_key' })
    if (error) return bad('Could not save the routing.', 500)
    const diff = changes.map((c) => {
      const b = before.find((x) => x.event_key === c.eventKey && x.role_key === c.roleKey)
      return { event: c.eventKey, role: c.roleKey, from: b ? { push: b.push, email: b.email } : null, to: { push: c.push, email: c.email } }
    })
    await ctx.audit('notify.routes', { targetType: 'admin_notify_routes', summary: `Changed ${changes.length} notification route(s)`, metadata: { diff } })
    return json({ ok: true })
  }

  if (!owner) return bad('Only the owner can change this.', 403)

  if (body.op === 'set_email') {
    if (!body.staffId || !UUID_RE.test(body.staffId) || typeof body.enabled !== 'boolean') return bad('Pick a teammate.')
    const reason = body.reason?.trim()
    if (!body.enabled && !reason) return bad('Say why their alert emails are being turned off.')
    const { data: s } = await ctx.service.from('admin_staff').select('id, user_id, role_key, notify_email').eq('id', body.staffId).maybeSingle()
    if (!s) return bad('Unknown teammate.')
    if (s.notify_email === body.enabled) return json({ ok: true, unchanged: true })
    const { error } = await ctx.service.from('admin_staff').update({ notify_email: body.enabled }).eq('id', s.id)
    if (error) return bad('Could not save.', 500)
    await ctx.audit('notify.email', { targetType: 'admin_staff', targetId: s.id, summary: body.enabled ? 'Turned alert emails on' : 'Turned alert emails off', metadata: { reason: reason ?? null } })
    // No phone linked and no email: they would hear nothing, unless they are the owner (escalations still email him).
    return json({ ok: true, warning: !body.enabled && !s.user_id && s.role_key !== OWNER_ROLE ? 'They have no phone linked, so they will get no alerts at all.' : null })
  }

  if (body.op === 'set_backup_role') {
    const key = body.roleKey ?? null
    if (key !== null) {
      if (key === OWNER_ROLE) return bad('The owner is always told; pick another role.')
      const { data: role } = await ctx.service.from('admin_roles').select('key').eq('key', key).maybeSingle()
      if (!role) return bad('Unknown role.')
    }
    const { error } = await ctx.service.from('platform_settings').upsert({ key: 'admin_notify_escalation_backup_role', value: key ?? '', updated_by: ctx.staff.id, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (error) return bad('Could not save.', 500)
    await ctx.audit('notify.backup_role', { targetType: 'platform_settings', targetId: 'admin_notify_escalation_backup_role', summary: key ? `Backup role set to ${key}` : 'Backup role cleared' })
    return json({ ok: true })
  }

  if (typeof body.enabled !== 'boolean') return bad('On or off?')
  const { error } = await ctx.service.from('platform_settings').upsert({ key: 'admin_notify_enabled', value: body.enabled, updated_by: ctx.staff.id, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) return bad('Could not save.', 500)
  await ctx.audit('notify.enabled', { targetType: 'platform_settings', targetId: 'admin_notify_enabled', summary: body.enabled ? 'Turned admin alerts on' : 'Turned admin alerts off' })
  return json({ ok: true })
}
