import { canManageRole, checkMemberOverrides, checkRank, checkRoleAssignment, checkRolePermissions, checkRouteEdit, defaultNewRoleRank, type Actor } from '@/lib/admin/delegation'
import { routedEventCounts } from '@/lib/admin/roleEditor'
import { OWNER_EMAIL, OWNER_ROLE, PERMISSIONS, can, isPermission, outranks, OWNER_ONLY } from '@/lib/admin/permissions'
import { bad, guardAdmin, json, type AdminContext } from '@/lib/server/admin/guard'
import { readValidated, staffBody } from '@/lib/server/admin/bodySchemas'
import { allowAttempt } from '@/lib/server/admin/credentials'
import { sendStaffInviteEmail } from '@/lib/server/admin/inviteEmail'
import { STEP_UP_ERROR, stepUp } from '@/lib/server/admin/stepUp'
import { revokeAllAdminSessions } from '@/lib/server/admin/session'
import { revokeTrustedDevices } from '@/lib/server/admin/trustedDevice'
import { UUID_RE } from '@/lib/server/admin/targets'
import { holdsAllPermissions } from '@/lib/server/admin/staffActionGuards'

const KEY_RE = /^[a-z][a-z0-9_]{1,31}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function GET(req: Request) {
  const g = await guardAdmin(req, { permission: 'staff.view' })
  if (!g.ok) return g.res
  const { service, role } = g.ctx
  const [staff, roles, creds, sessions, routes] = await Promise.all([
    service.from('admin_staff').select('id, email, user_id, display_name, department, role_key, extra_permissions, denied_permissions, notify_email, status, created_at, last_login_at').order('created_at'),
    service.from('admin_roles').select('key, name, description, rank, permissions, is_system, color, updated_at').order('rank'),
    service.from('admin_credentials').select('user_id, setup_completed_at'),
    service.from('admin_sessions').select('user_id').is('revoked_at', null).gt('expires_at', new Date().toISOString()),
    // Small table (roles x events); only the counts leave the server, for the roles list's Notifications column.
    service.from('admin_notify_routes').select('role_key, event_key, push, email').limit(2000),
  ])
  const secured = new Set((creds.data ?? []).filter((c) => c.setup_completed_at).map((c) => c.user_id))
  const live = new Map<string, number>()
  for (const s of sessions.data ?? []) live.set(s.user_id, (live.get(s.user_id) ?? 0) + 1)
  return json({
    staff: (staff.data ?? []).map((s) => ({ ...s, secured: !!s.user_id && secured.has(s.user_id), liveSessions: s.user_id ? (live.get(s.user_id) ?? 0) : 0, isOwner: s.role_key === OWNER_ROLE })),
    roles: roles.data ?? [],
    routeCounts: routedEventCounts((roles.data ?? []).map((r) => r.key), routes.data ?? []),
    permissions: PERMISSIONS,
    ownerOnly: OWNER_ONLY,
    actorRank: role.rank,
    ownerEmail: OWNER_EMAIL,
    actorIsOwner: g.ctx.role.key === OWNER_ROLE,
    actorRoleKey: g.ctx.role.key,
    actorPermissions: [...g.ctx.permissions],
  })
}

/** Sends the sign-in link, within limits that stop the mailer being used to spam someone. */
async function emailInvite(ctx: AdminContext, email: string): Promise<boolean> {
  const allowed =
    (await allowAttempt(ctx.service, `admin-invite-by:${ctx.staff.id}`, 3600, 30)) &&
    (await allowAttempt(ctx.service, `admin-invite-to:${email}`, 3600, 5))
  const sent = allowed && (await sendStaffInviteEmail(ctx.service, email, { inviterName: ctx.staff.display_name ?? undefined }))
  await ctx.audit(sent ? 'staff.invite_email' : 'staff.invite_email_failed', { targetType: 'staff', targetId: email, summary: sent ? `Emailed an invite to ${email}` : `Could not email ${email}` })
  return sent
}

async function roleRank(ctx: AdminContext, key: string): Promise<{ rank: number; permissions: string[] } | null> {
  const { data } = await ctx.service.from('admin_roles').select('rank, permissions').eq('key', key).maybeSingle()
  return data
}

/** A non-owner can only hand out permissions they hold themselves. */
function heldBy(ctx: AdminContext, perms: readonly string[]): boolean {
  return ctx.role.key === OWNER_ROLE || perms.every((p) => isPermission(p) && can(ctx.permissions, p))
}

/** Changing what roles can do needs roles.manage (the owner hands it out); everything else keeps needing staff.manage. */
const ROLE_OPS = new Set(['set_role_permissions', 'duplicate_role', 'upsert_role', 'set_role_color'])
const COLOR_RE = /^cat-[1-6]$/

/** Returned when the row changed after the editor loaded it (lost-update guard). Nothing is written. */
const STALE_ROLE = 'Someone else changed this role while you were editing. Reload to see their changes, then try again.'
const STALE_MEMBER = 'Someone else changed this person’s access while you were editing. Reload, then try again.'

const grantable = (perms: readonly string[]) => [...new Set(perms.filter(isPermission).filter((p) => !(OWNER_ONLY as readonly string[]).includes(p)))]
const sameSet = (a: readonly string[], b: readonly string[]) => { const x = new Set(a); const y = new Set(b); return x.size === y.size && [...x].every((p) => y.has(p)) }

export async function POST(req: Request) {
  const g = await guardAdmin(req, { permission: ['staff.manage', 'roles.manage'] })
  if (!g.ok) return g.res
  const { ctx } = g
  const body = await readValidated(req, staffBody)
  if (!body?.op) return bad('Unknown action.')
  if (!can(ctx.permissions, ROLE_OPS.has(body.op) ? 'roles.manage' : 'staff.manage')) return bad('Your role does not allow this.', 403)
  const actor: Actor = { roleKey: ctx.role.key, rank: ctx.role.rank, permissions: ctx.permissions }

  if (body.op === 'invite') {
    const email = body.email?.trim().toLowerCase()
    if (!email || !EMAIL_RE.test(email)) return bad('Enter a valid email address.')
    if (email === OWNER_EMAIL) return bad('That account is already the owner.')
    const target = body.roleKey ? await roleRank(ctx, body.roleKey) : null
    if (!target || body.roleKey === OWNER_ROLE) return bad('Pick a role.')
    if (!outranks(ctx.role.rank, target.rank)) return bad('You can only assign roles below your own.', 403)
    if (!holdsAllPermissions(ctx, target.permissions)) return bad('You can only assign a role whose permissions you hold yourself.', 403)
    const extra = (body.extraPermissions ?? []).filter(isPermission).filter((p) => !(OWNER_ONLY as readonly string[]).includes(p))
    if (!heldBy(ctx, extra)) return bad('You can only grant permissions you hold.', 403)
    const { error } = await ctx.service.from('admin_staff').insert({
      email,
      display_name: body.displayName?.trim().slice(0, 60) || null,
      department: body.department?.trim().slice(0, 40) || null,
      role_key: body.roleKey!,
      extra_permissions: extra,
      invited_by: ctx.staff.id,
    })
    if (error) return bad(error.code === '23505' ? 'That person is already on the team.' : 'Could not add them.', error.code === '23505' ? 409 : 500)
    await ctx.audit('staff.invite', { targetType: 'staff', targetId: email, summary: `Added ${email} as ${body.roleKey}` })
    if (body.sendEmail === false) return json({ ok: true, emailSent: false })
    return json({ ok: true, emailSent: await emailInvite(ctx, email) })
  }

  if (body.op === 'upsert_role') {
    const r = body.role
    if (!r || !KEY_RE.test(r.key) || r.key === OWNER_ROLE) return bad('Role keys use lowercase letters, numbers and underscores.')
    if (!r.name?.trim()) return bad('Give the role a name.')
    if (r.color != null && !COLOR_RE.test(r.color)) return bad('Pick one of the role colours.')
    const { data: existing } = await ctx.service.from('admin_roles').select('is_system, rank, permissions, updated_at').eq('key', r.key).maybeSingle()
    if (existing?.is_system) return bad('System roles cannot be edited.', 403)
    // DECISIONS Q5: only the owner sets a rank value; a delegate keeps the stored rank (or the default for a new role).
    const rk = checkRank(actor, existing?.rank ?? null, r.rank, defaultNewRoleRank(ctx.role.rank))
    if (!rk.ok) return bad(rk.reason, 403)
    const rank = rk.rank
    if (!outranks(ctx.role.rank, rank)) return bad('A custom role must rank below your own.', 403)
    // Bounded by the diff against what is stored: a delegate may save a lower role holding a key they lack, untouched.
    const v = checkRolePermissions(actor, { key: r.key, rank: existing?.rank ?? rank }, existing?.permissions ?? [], [...new Set(r.permissions ?? [])])
    if (!v.ok) return bad(v.reason, 403)
    if (existing && body.version !== existing.updated_at) return bad(STALE_ROLE, 409)
    if (!(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    const perms = grantable(r.permissions ?? [])
    const row = { name: r.name.trim().slice(0, 40), description: (r.description ?? '').slice(0, 200), rank, permissions: perms, ...(r.color !== undefined ? { color: r.color } : {}) }
    if (existing) {
      const { data: saved, error } = await ctx.service.from('admin_roles').update(row).eq('key', r.key).eq('updated_at', existing.updated_at).select('key')
      if (error) return bad('Could not save the role.', 500)
      if (!saved?.length) return bad(STALE_ROLE, 409)
      const { data: holders } = await ctx.service.from('admin_staff').select('user_id').eq('role_key', r.key)
      for (const h of holders ?? []) if (h.user_id) await revokeAllAdminSessions(ctx.service, h.user_id)
    } else {
      const { error } = await ctx.service.from('admin_roles').insert({ key: r.key, ...row, is_system: false })
      if (error) return bad(error.code === '23505' ? 'A role with that key exists.' : 'Could not save the role.', error.code === '23505' ? 409 : 500)
    }
    await ctx.audit('staff.role_upsert', { targetType: 'role', targetId: r.key, summary: `Saved role ${r.key}`, metadata: { added: v.added, removed: v.removed, permissions: perms, rank, before: existing ? { permissions: existing.permissions, rank: existing.rank } : null } })
    return json({ ok: true })
  }

  if (body.op === 'set_role_permissions') {
    const changes = (body.changes ?? []).filter((c) => c && typeof c.key === 'string' && Array.isArray(c.permissions))
    if (changes.length === 0 || changes.length > 40) return bad('Nothing to change.')
    if (changes.some((c) => c.key === OWNER_ROLE)) return bad('The owner role cannot be changed.', 403)
    if (new Set(changes.map((c) => c.key)).size !== changes.length) return bad('List each role once.')
    const { data: roles } = await ctx.service.from('admin_roles').select('key, rank, permissions, updated_at').in('key', changes.map((c) => c.key))
    if ((roles ?? []).length !== changes.length) return bad('Unknown role.', 404)
    // Strictly downward; only the keys that change are bounded by what the actor holds.
    for (const c of changes) {
      const role = roles!.find((r) => r.key === c.key)!
      const v = checkRolePermissions(actor, { key: role.key, rank: role.rank }, role.permissions, [...new Set(c.permissions)])
      if (!v.ok) return bad(`${c.key}: ${v.reason}`, 403)
      if (c.version !== role.updated_at) return bad(STALE_ROLE, 409)
    }
    if (!(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    for (const c of changes) {
      const before = roles!.find((r) => r.key === c.key)!
      const perms = grantable(c.permissions)
      // The stamp check is in the write itself, so an edit that lands between the read above and here still wins.
      const { data: saved, error } = await ctx.service.from('admin_roles').update({ permissions: perms }).eq('key', c.key).eq('updated_at', before.updated_at).select('key')
      if (error) return bad('Could not save a role. Nothing after it was changed.', 500)
      if (!saved?.length) return bad(STALE_ROLE, 409)
      const { data: holders } = await ctx.service.from('admin_staff').select('user_id').eq('role_key', c.key)
      for (const h of holders ?? []) if (h.user_id) await revokeAllAdminSessions(ctx.service, h.user_id)
      await ctx.audit('staff.role_permissions', { targetType: 'role', targetId: c.key, summary: `Changed what ${c.key} can do`, metadata: { added: perms.filter((p) => !before.permissions.includes(p)), removed: before.permissions.filter((p) => !(perms as string[]).includes(p)), permissions: perms, before: { permissions: before.permissions } } })
    }
    return json({ ok: true })
  }

  if (body.op === 'duplicate_role') {
    const r = body.role
    if (!body.fromKey || !r || !KEY_RE.test(r.key) || r.key === OWNER_ROLE) return bad('Role keys use lowercase letters, numbers and underscores.')
    if (!r.name?.trim()) return bad('Give the role a name.')
    const { data: src } = await ctx.service.from('admin_roles').select('key, rank, permissions, description, color').eq('key', body.fromKey).maybeSingle()
    if (!src || src.key === OWNER_ROLE) return bad('Unknown role.', 404)
    // DECISIONS Q5: a delegate's copy takes the server's rank; only the owner may pick one.
    const rk = checkRank(actor, null, r.rank, Math.max(src.rank, ctx.role.rank + 1))
    if (!rk.ok) return bad(rk.reason, 403)
    const rank = rk.rank
    const perms = [...new Set(src.permissions.filter(isPermission).filter((p) => !(OWNER_ONLY as readonly string[]).includes(p)))]
    const v = checkRolePermissions(actor, { key: r.key, rank }, [], perms)
    if (!v.ok) return bad(v.reason, 403)
    if (v.needsStepUp && !(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    const { error } = await ctx.service.from('admin_roles').insert({ key: r.key, name: r.name.trim().slice(0, 40), description: (r.description ?? src.description ?? '').slice(0, 200), rank, permissions: perms, is_system: false, color: src.color })
    if (error) return bad(error.code === '23505' ? 'A role with that key exists.' : 'Could not copy the role.', error.code === '23505' ? 409 : 500)
    const { data: srcRoutes } = await ctx.service.from('admin_notify_routes').select('event_key, push, email').eq('role_key', src.key).limit(100)
    // Routing decides what the copy sees in the Inbox, so it is copied only by someone who may edit that role's routing.
    if (srcRoutes?.length && checkRouteEdit(actor, { key: r.key, rank }).ok) await ctx.service.from('admin_notify_routes').insert(srcRoutes.map((x) => ({ ...x, role_key: r.key, updated_by: ctx.staff.id })))
    await ctx.audit('staff.role_duplicate', { targetType: 'role', targetId: r.key, summary: `Copied ${src.key} to ${r.key}`, metadata: { permissions: perms, rank } })
    return json({ ok: true })
  }

  if (body.op === 'set_role_color') {
    const color = body.color ?? null
    if (!body.key || (color !== null && !COLOR_RE.test(color))) return bad('Pick one of the role colours.')
    const { data: role } = await ctx.service.from('admin_roles').select('key, rank, color').eq('key', body.key).maybeSingle()
    if (!role) return bad('Unknown role.', 404)
    // Cosmetic, so no step-up, but still strictly downward like every other role edit. System roles included.
    if (!canManageRole(actor, role)) return bad('You can only change roles ranked below your own.', 403)
    if (role.color === color) return json({ ok: true, unchanged: true })
    const { error } = await ctx.service.from('admin_roles').update({ color }).eq('key', role.key)
    if (error) return bad('Could not save the colour.', 500)
    await ctx.audit('staff.role_color', { targetType: 'role', targetId: role.key, summary: `Changed the colour of ${role.key}`, metadata: { color, before: { color: role.color } } })
    return json({ ok: true })
  }

  if (body.op === 'delete_role' && body.key) {
    const { data: role } = await ctx.service.from('admin_roles').select('is_system, rank').eq('key', body.key).maybeSingle()
    if (!role || role.is_system) return bad('System roles cannot be deleted.', 403)
    if (!outranks(ctx.role.rank, role.rank)) return bad('You cannot delete a role at or above your level.', 403)
    const { count } = await ctx.service.from('admin_staff').select('id', { count: 'exact', head: true }).eq('role_key', body.key)
    if (count) return bad(`${count} staff member(s) hold this role.`)
    if (!(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    const { error: deleteError } = await ctx.service.from('admin_roles').delete().eq('key', body.key)
    if (deleteError) return bad('Could not delete the role.', 500)
    await ctx.audit('staff.role_delete', { targetType: 'role', targetId: body.key, summary: `Deleted role ${body.key}` })
    return json({ ok: true })
  }

  if (!body.id || !UUID_RE.test(body.id)) return bad('Unknown staff member.')
  const { data: member } = await ctx.service.from('admin_staff').select('id, email, user_id, role_key, extra_permissions, denied_permissions, status, updated_at').eq('id', body.id).maybeSingle()
  if (!member) return bad('Staff member not found.', 404)
  if (member.role_key === OWNER_ROLE) return bad('The owner account cannot be changed.', 403)
  const memberRole = await roleRank(ctx, member.role_key)
  if (!memberRole || !outranks(ctx.role.rank, memberRole.rank)) return bad('That person is at or above your level.', 403)
  const target = { targetType: 'staff', targetId: member.email }

  if (body.op === 'resend_invite') {
    if (member.status !== 'active') return bad('Restore this person before inviting them again.')
    return json({ ok: true, emailSent: await emailInvite(ctx, member.email) })
  }

  if (body.op === 'update') {
    const patch: { role_key?: string; extra_permissions?: string[]; denied_permissions?: string[]; display_name?: string | null; department?: string | null } = {}
    let dangerGrant = false
    if (body.roleKey !== undefined && body.roleKey !== member.role_key) {
      const next = await roleRank(ctx, body.roleKey)
      if (!next || body.roleKey === OWNER_ROLE) return bad('Pick a role.')
      const v = checkRoleAssignment(actor, { key: member.role_key, rank: memberRole.rank }, { key: body.roleKey, rank: next.rank, permissions: next.permissions })
      if (!v.ok) return bad(v.reason, 403)
      patch.role_key = body.roleKey
    }
    const touchesArrays = body.extraPermissions !== undefined || body.deniedPermissions !== undefined
    if (touchesArrays) {
      const extraAfter = body.extraPermissions !== undefined ? [...new Set(body.extraPermissions)] : member.extra_permissions
      const deniedAfter = body.deniedPermissions !== undefined ? [...new Set(body.deniedPermissions)] : member.denied_permissions
      // Bounded by the diff: adding an extra or lifting a deny is a grant, so the actor must hold the key.
      const v = checkMemberOverrides(actor, { key: member.role_key, rank: memberRole.rank }, { extraBefore: member.extra_permissions, extraAfter, deniedBefore: member.denied_permissions, deniedAfter })
      if (!v.ok) return bad(v.reason, 403)
      // Lost-update guard: the editor sends the arrays it loaded; any other change to them since then is a conflict.
      // Compared by content, not by updated_at, which also moves on sign-in and other unrelated writes.
      if (!body.base || !sameSet(body.base.extraPermissions, member.extra_permissions) || !sameSet(body.base.deniedPermissions, member.denied_permissions)) return bad(STALE_MEMBER, 409)
      if (body.extraPermissions !== undefined) patch.extra_permissions = extraAfter.filter(isPermission)
      if (body.deniedPermissions !== undefined) patch.denied_permissions = deniedAfter.filter(isPermission)
      dangerGrant = v.needsStepUp
    }
    if (body.displayName !== undefined) patch.display_name = body.displayName.trim().slice(0, 60) || null
    if (body.department !== undefined) patch.department = body.department.trim().slice(0, 40) || null
    if (Object.keys(patch).length === 0) return bad('Nothing to change.')
    if ((patch.role_key || patch.extra_permissions || dangerGrant) && !(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    // When the arrays change, the write also matches the stamp read above, so nothing can slip in between.
    let write = ctx.service.from('admin_staff').update(patch).eq('id', member.id)
    if (touchesArrays) write = write.eq('updated_at', member.updated_at)
    const { data: saved, error } = await write.select('id')
    if (error) return bad('Could not update.', 500)
    if (!saved?.length) return bad(STALE_MEMBER, 409)
    if (patch.role_key || patch.extra_permissions || patch.denied_permissions) {
      if (member.user_id) await revokeAllAdminSessions(ctx.service, member.user_id)
    }
    await ctx.audit('staff.update', { ...target, summary: `Updated ${member.email}`, metadata: { ...patch, before: { role_key: member.role_key, extra_permissions: member.extra_permissions, denied_permissions: member.denied_permissions } } })
    return json({ ok: true })
  }

  if (body.op === 'suspend' || body.op === 'restore') {
    const status = body.op === 'suspend' ? 'suspended' : 'active'
    const { error: statusError } = await ctx.service.from('admin_staff').update({ status }).eq('id', member.id)
    if (statusError) return bad(`Could not ${body.op} them.`, 500)
    if (status === 'suspended' && member.user_id) {
      await revokeAllAdminSessions(ctx.service, member.user_id)
      await revokeTrustedDevices(ctx.service, member.user_id)
    }
    await ctx.audit(`staff.${body.op}`, { ...target, summary: `${body.op === 'suspend' ? 'Suspended' : 'Restored'} ${member.email}`, metadata: { before: { status: member.status } } })
    return json({ ok: true })
  }

  if (body.op === 'reset_credentials') {
    if (!(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    if (member.user_id) {
      await revokeAllAdminSessions(ctx.service, member.user_id)
      await ctx.service.from('admin_credentials').delete().eq('user_id', member.user_id)
      await ctx.service.from('admin_biometric_devices').delete().eq('user_id', member.user_id)
      await revokeTrustedDevices(ctx.service, member.user_id)
    }
    await ctx.audit('staff.reset_credentials', { ...target, summary: `Reset security for ${member.email}; they must set up again` })
    return json({ ok: true })
  }

  if (body.op === 'remove') {
    if (!(await stepUp(ctx, body))) return bad(STEP_UP_ERROR, 401)
    if (member.user_id) {
      await revokeAllAdminSessions(ctx.service, member.user_id)
      await ctx.service.from('admin_credentials').delete().eq('user_id', member.user_id)
      await ctx.service.from('admin_biometric_devices').delete().eq('user_id', member.user_id)
      await revokeTrustedDevices(ctx.service, member.user_id)
    }
    await ctx.service.from('admin_staff').delete().eq('id', member.id)
    await ctx.audit('staff.remove', { ...target, summary: `Removed ${member.email} from the team` })
    return json({ ok: true })
  }

  return bad('Unknown action.')
}

