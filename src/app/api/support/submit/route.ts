import { NextResponse } from 'next/server'
import { z } from 'zod'
import { gateOutdatedClient } from '@/lib/server/clientGate'
import { resolveApiUserId } from '@/lib/auth/resolveApiUser'
import { suggestPriority, triage, type Chosen } from '@/lib/support/triage'
import { getUserEntitlements } from '@/lib/entitlements/server'
import { emitAdminEvent } from '@/lib/server/adminEvents'
import { isRateLimited } from '@/lib/server/rateLimit'
import { createServiceRoleClient } from '@/lib/supabase/service'
import type { Json } from '@/lib/supabase/database.types'
import { ownAttachments } from '@/lib/support/attachments'
import { verifyAttachments } from '@/lib/server/supportAttachments'
import { deriveSubject, TOPIC_CHOICE } from '@/lib/support/topics'

const PER_HOUR = 10

// Two shapes: the v1 form (topic + one message, subject derived) and the older Bug/Idea/Question form that installed
// native builds still send (chosen + title + description).
const bodySchema = z.object({
  topic: z.enum(['problem', 'question', 'idea', 'billing']).optional(),
  message: z.string().trim().min(10).max(5000).optional(),
  chosen: z.enum(['bug', 'idea', 'question']).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(5000).default(''),
  context: z
    .object({
      route: z.string().max(80).optional(),
      locale: z.string().max(10).optional(),
      appVersion: z.string().max(20).optional(),
      platform: z.enum(['ios', 'android', 'web']).optional(),
      device: z.string().max(60).optional(),
      osVersion: z.string().max(30).optional(),
      timezone: z.string().max(60).optional(),
    })
    .default({}),
  attachments: z.unknown().optional(),
})

/**
 * Support, bug reports and ideas from inside the app. One request creates the ticket and its first message; staff
 * read them in the admin portal. Escalation to Linear is postponed (QA-57), so nothing is queued for it.
 */
export async function POST(request: Request) {
  const outdated = await gateOutdatedClient(request)
  if (outdated) return outdated
  const uid = await resolveApiUserId(request)
  if (!uid) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const { context } = parsed.data
  const isV1 = !!parsed.data.topic
  if (isV1 ? !parsed.data.message : !(parsed.data.chosen && parsed.data.title)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const chosen: Chosen = isV1 ? TOPIC_CHOICE[parsed.data.topic!].chosen : parsed.data.chosen!
  const description = isV1 ? parsed.data.message! : parsed.data.description
  const title = isV1 ? (parsed.data.title ?? deriveSubject(description)) : parsed.data.title!
  const attachments = ownAttachments(uid, parsed.data.attachments)
  if (!attachments) return NextResponse.json({ error: 'Invalid attachment' }, { status: 400 })

  const service = createServiceRoleClient()
  if (await isRateLimited(service, `support-submit:${uid}`, 3600, PER_HOUR)) return NextResponse.json({ error: 'Too many requests, try again later' }, { status: 429 })

  // The signed-in address is verified; the profile email is a field the user can type anything into, so it is only a fallback.
  const { data: authUser, error: authError } = await service.auth.admin.getUserById(uid)
  // S8C-05: a deleted account's unexpired token must not reach the insert (it failed on the user foreign key with a 500).
  if (!authUser?.user && (authError?.status === 404 || authError?.code === 'user_not_found')) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const { data: profile } = authUser?.user?.email ? { data: null } : await service.from('profiles').select('email').eq('id', uid).maybeSingle()
  const requesterEmail = authUser?.user?.email ?? profile?.email ?? ''
  const t = triage({ chosen, title, body: description })
  const kind = isV1 ? (TOPIC_CHOICE[parsed.data.topic!].kind ?? t.kind) : t.kind
  // A paying user's report counts a step higher; a failed lookup just means no bump.
  const isPro = await getUserEntitlements(service, uid).then((e) => e.planKey !== 'free' && (e.status === 'active' || e.status === 'trialing'), () => false)
  const suggestion = suggestPriority({ kind, text: `${title}\n${description}`, isPro })
  const platform = context.platform ?? (['ios', 'android', 'web'].includes(request.headers.get('x-app-platform') ?? '') ? request.headers.get('x-app-platform') : null)
  const version = context.appVersion ?? request.headers.get('x-app-version')

  // Created at normal priority so it always has SLA due times; the rules' suggestion waits for a person to accept it.
  const { data, error } = await service.rpc('support_submit_v2', {
    p_user: uid,
    p_email: requesterEmail,
    p_kind: kind,
    p_subject: title,
    p_body: description || title,
    p_area: t.area ?? '',
    p_severity: t.severity,
    p_state: t.state,
    p_confidence: t.confidence,
    p_platform: platform ?? '',
    p_version: version ?? '',
    p_context: { route: context.route, locale: context.locale, device: context.device, osVersion: context.osVersion, timezone: context.timezone },
    p_suggested: suggestion.priority,
    p_reasons: suggestion.reasons,
  })
  const row = data?.[0]
  if (error || !row) {
    console.error('[support/submit] failed', error?.message)
    return NextResponse.json({ error: 'Could not send that. Try again.' }, { status: 500 })
  }
  // support_submit takes no attachments: they go on its first message right after. The ticket stands either way,
  // so a failure here is reported to the client instead of being hidden behind ok.
  let attachmentsSaved: boolean | undefined
  await emitAdminEvent('support.ticket_new', row.ticket_id)
  if (attachments.length) {
    const verified = await verifyAttachments(service, attachments)
    const { data: saved, error: attachError } = await service
      .from('support_ticket_messages')
      .update({ attachments: verified as unknown as Json })
      .eq('ticket_id', row.ticket_id)
      .eq('author_type', 'user')
      .select('id')
    attachmentsSaved = !attachError && (saved?.length ?? 0) > 0 && verified.length === attachments.length
    if (!attachmentsSaved) console.error('[support/submit] attachments not saved', attachError?.message)
  }
  return NextResponse.json({ ok: true, number: row.ticket_number, ...(attachmentsSaved === undefined ? {} : { attachmentsSaved }) })
}
