import { z } from 'zod'
import { readJson } from '@/lib/server/admin/guard'

/** Parses the JSON body against `schema`; null when it is missing, malformed or the wrong shape. */
export async function readValidated<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S> | null> {
  const parsed = schema.safeParse(await readJson(req))
  return parsed.success ? parsed.data : null
}

const text = z.string().max(20000)

export const ticketCreateBody = z.object({
  subject: text.optional(),
  message: text.optional(),
  userId: z.string().optional(),
  email: z.string().optional(),
  category: z.string().optional(),
  priority: z.string().optional(),
})

export const ticketUpdateBody = z.object({
  op: z.enum(['reply', 'update', 'board', 'delete', 'assign', 'triage_accept', 'linear_draft', 'linear_link', 'linear_unlink']).optional(),
  /** After a public reply: wait for the user (default), keep in progress, or resolve. */
  then: z.enum(['wait', 'progress', 'resolve']).optional(),
  role: z.enum(['owner', 'collaborator', 'remove']).optional(),
  targetId: z.string().nullable().optional(),
  ref: z.string().max(300).optional(),
  boardState: z.string().optional(),
  boardTitle: z.string().optional(),
  boardSummary: z.string().optional(),
  message: text.optional(),
  internal: z.boolean().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  category: z.string().optional(),
  assigneeId: z.string().nullable().optional(),
  tags: z.array(z.string()).max(50).optional(),
})

export const staffBody = z.object({
  op: z.string().optional(),
  id: z.string().optional(),
  code: z.string().optional(),
  stepUpPassword: z.string().optional(),
  confirmed: z.boolean().optional(),
  email: z.string().optional(),
  displayName: z.string().optional(),
  department: z.string().optional(),
  roleKey: z.string().optional(),
  extraPermissions: z.array(z.string()).max(200).optional(),
  sendEmail: z.boolean().optional(),
  role: z.object({
    key: z.string(),
    name: z.string(),
    description: z.string().optional(),
    permissions: z.array(z.string()).max(200),
    rank: z.number().optional(),
    color: z.string().max(8).nullable().optional(),
  }).optional(),
  /** set_role_color: a category token (cat-1..6), or null for none. */
  color: z.string().max(8).nullable().optional(),
  key: z.string().optional(),
  changes: z.array(z.object({ key: z.string(), permissions: z.array(z.string()).max(200), version: z.string().max(64).optional() })).max(40).optional(),
  /** The role's updated_at as loaded by the editor (lost-update guard for upsert_role). */
  version: z.string().max(64).optional(),
  /** The member's extras and denies as loaded by the editor (lost-update guard for update). */
  base: z.object({ extraPermissions: z.array(z.string()).max(200), deniedPermissions: z.array(z.string()).max(200) }).optional(),
  deniedPermissions: z.array(z.string()).max(200).optional(),
  fromKey: z.string().optional(),
})

export const inboxBody = z.object({
  op: z.literal('create'),
  title: z.string().max(160),
  body: z.string().max(500).optional(),
  severity: z.enum(['urgent', 'high', 'normal', 'low']),
  dueHours: z.number().min(0.25).max(24 * 30),
  assigneeStaffId: z.string().nullable().optional(),
})

export const inboxItemBody = z.object({
  op: z.enum(['claim', 'assign', 'snooze', 'done', 'reopen', 'dismiss', 'comment']),
  staffId: z.string().nullable().optional(),
  snooze: z.enum(['1h', '4h', 'tomorrow', 'next_week', 'custom']).optional(),
  until: z.string().max(40).optional(),
  reason: z.string().max(300).optional(),
  note: z.string().max(500).optional(),
})

export const notifyBody = z.object({
  op: z.enum(['set_routes', 'set_email', 'set_backup_role', 'set_enabled']),
  changes: z.array(z.object({ eventKey: z.string(), roleKey: z.string(), push: z.boolean(), email: z.boolean() })).max(500).optional(),
  staffId: z.string().optional(),
  enabled: z.boolean().optional(),
  reason: z.string().max(300).optional(),
  roleKey: z.string().nullable().optional(),
})

export const flagsBody = z.object({
  op: z.string().optional(),
  key: z.string().optional(),
  flag: z.object({
    key: z.string(),
    description: z.string().optional(),
    enabled: z.boolean().optional(),
    rolloutPct: z.number().optional(),
    planKeys: z.array(z.string()).max(50).optional(),
    platforms: z.array(z.string()).max(10).optional(),
  }).optional(),
})
