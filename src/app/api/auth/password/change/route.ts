import { NextResponse } from 'next/server'
import { isAuthSessionMissingError } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { createServiceRoleClient } from '@/lib/supabase/service'
import { resolveDeviceId } from '@/lib/auth/resolveDeviceId'
import { resolveRouteUser, resolveVerifiedIdentity } from '@/lib/supabase/resolveRouteUser'
import { accessTokenOf, verifyReauth } from '@/lib/server/reauth'
import { deliverDeviceSecret, newDeviceSecret } from '@/lib/server/trustedDevice'

const bodySchema = z.object({
  newPassword: z.string().min(8).max(256),
  currentPassword: z.string().min(1).max(256).optional(),
  /** Set the one-minute "password updated" cookie: for a reset that ends signed out, not for a change from settings. */
  announce: z.boolean().optional(),
})

/** Same bar as sign-up: letters and a digit. */
const strongEnough = (p: string) => /[A-Za-z]/.test(p) && /\d/.test(p)

/**
 * Changes the password. Needs the current password, or a recovery / email-code sign-in from the last ten minutes.
 * Order matters: the biometric and trusted-device bindings go first, then the password changes, then every OTHER session
 * is revoked; revoking sessions first would let a bound device mint a fresh session through /api/biometric/signin.
 * The password update ends this device's session too, so the client signs in again; the device is re-trusted. Its biometric binding is cleared with the rest on purpose (decision: password change
 * clears every biometric binding); it re-enrols on the next biometric prompt. A failed revoke answers with an error, not ok.
 */
export async function POST(request: Request) {
  try {
    const identity = await resolveVerifiedIdentity(request)
    if (!identity) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success || !strongEnough(parsed.data.newPassword)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    const { user } = await resolveRouteUser(request)
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const admin = createServiceRoleClient()
    const verdict = await verifyReauth(admin, identity, user, parsed.data.currentPassword)
    if (verdict === 'rate_limited') return NextResponse.json({ error: 'Too many attempts, try again later' }, { status: 429 })
    if (verdict === 'wrong_password') return NextResponse.json({ error: 'Wrong password', code: 'wrong_password' }, { status: 403 })
    if (verdict === 'reauth_required') return NextResponse.json({ error: 'Confirm it is you first', code: 'reauth_required' }, { status: 403 })

    // Refused before anything is cleared: a no-op change must not cost the user their biometric and 2-step trust.
    if (parsed.data.currentPassword === parsed.data.newPassword) return NextResponse.json({ error: 'Same password', code: 'same_password' }, { status: 422 })

    const live = await admin.from('sms_ingest_tokens').select('id').eq('user_id', identity.id).eq('is_active', true)
    const liveTokenIds = (live.data ?? []).map((r) => r.id as string)

    // The non-expiring SMS ingest tokens are credentials a stolen session could have read; they end with the old password.
    const [bio, trusted, tokens] = await Promise.all([
      admin.from('biometric_devices').delete().eq('user_id', identity.id),
      admin.from('trusted_devices').delete().eq('user_id', identity.id),
      admin.from('sms_ingest_tokens').update({ is_active: false }).eq('user_id', identity.id).eq('is_active', true),
    ])
    if (bio.error || trusted.error || tokens.error) {
      console.error('[auth/password] clearing device bindings failed', bio.error?.message, trusted.error?.message, tokens.error?.message)
      return NextResponse.json({ error: 'Could not change the password' }, { status: 500 })
    }

    const updated = await admin.auth.admin.updateUserById(identity.id, { password: parsed.data.newPassword })
    if (updated.error) {
      // The password never changed, so the tokens retired above come back: only hashes are stored and a replacement could not reach the phone from here.
      if (liveTokenIds.length > 0) {
        const back = await admin.from('sms_ingest_tokens').update({ is_active: true }).in('id', liveTokenIds)
        if (back.error) console.error('[auth/password] restoring SMS ingest tokens failed', back.error.message)
      }
      const same = (updated.error as { code?: string }).code === 'same_password' || /same|different from the old/i.test(updated.error.message)
      return NextResponse.json({ error: same ? 'Same password' : 'Could not change the password', code: same ? 'same_password' : undefined }, { status: same ? 422 : 500 })
    }

    // The retired SMS tokens are not replaced here: only hashes are stored, so the app fetches a fresh one itself (next start, or when SMS settings open).

    const token = await accessTokenOf(request)
    let revokedOthers = false
    if (token) {
      for (let attempt = 0; attempt < 2 && !revokedOthers; attempt++) {
        const revoked = await admin.auth.admin.signOut(token, 'others')
        // The admin password update above already ends every session of the user, this one included, so GoTrue
        // answers `session_not_found` (an AuthSessionMissingError) here: there is nothing left to revoke.
        if (revoked.error && !isAuthSessionMissingError(revoked.error)) console.error('[auth/password] revoking other sessions failed', revoked.error.message)
        else revokedOthers = true
      }
    }

    const deviceId = await resolveDeviceId(request)
    const { secret, hash } = newDeviceSecret()
    const trust = await admin.from('trusted_devices').upsert(
      { user_id: identity.id, device_id: deviceId, secret_hash: hash, user_agent: (request.headers.get('user-agent') || '').slice(0, 500) || null, last_used_at: new Date().toISOString() },
      { onConflict: 'user_id,device_id' },
    )
    if (trust.error) console.error('[auth/password] re-trusting this device failed', trust.error.message)
    const delivered = trust.error ? {} : await deliverDeviceSecret(request, secret)

    if (!revokedOthers) {
      return NextResponse.json(
        { error: 'Password changed, but other devices could not be signed out. Try again.', code: 'sessions_not_revoked', passwordChanged: true, ...delivered },
        { status: 502 },
      )
    }

    if (parsed.data.announce) (await cookies()).set('buddget_password_updated', '1', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 })
    return NextResponse.json({ ok: true, ...delivered })
  } catch (e) {
    console.error('[auth/password] unexpected', e)
    return NextResponse.json({ error: 'Unexpected failure' }, { status: 500 })
  }
}
