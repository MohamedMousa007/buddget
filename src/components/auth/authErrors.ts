import type { Dictionary } from '@/lib/i18n'

export type OAuthFailureReason =
  | 'cancelled'
  | 'exchange_failed'
  | 'missing_code'
  | 'provider_error'
  | 'unknown'

/** Normalise callback `?reason=` values from `/auth/callback` redirects. */
export function mapOAuthCallbackReason(reason: string | null | undefined): OAuthFailureReason {
  if (!reason) return 'unknown'
  const r = reason.toLowerCase()
  if (r === 'access_denied' || r.includes('cancel')) return 'cancelled'
  if (r === 'exchange_failed') return 'exchange_failed'
  if (r === 'missing_code') return 'missing_code'
  return 'provider_error'
}

/** Log a compact support code for diagnosis without leaking it into user copy. */
function withRef(message: string, code: string): string {
  console.warn(`[auth] ${code}`)
  return message
}

/** Map OAuth start/callback failures to friendly i18n copy with a dev-reference code. */
export function mapOAuthError(
  err: unknown,
  reason: OAuthFailureReason | null,
  t: Dictionary,
): string {
  if (reason === 'cancelled') return t.auth.oauthCancelled
  if (reason === 'exchange_failed' || reason === 'missing_code')
    return withRef(t.auth.oauthFailed, 'EXCHANGE')

  const raw =
    err instanceof Error
      ? err.message
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : err
          ? String(err)
          : ''
  const m = raw.toLowerCase()

  if (m.includes('fetch') || m.includes('network') || m.includes('failed to fetch')) {
    return withRef(t.auth.errorNetwork, 'NET')
  }
  if (
    m.includes('provider is not enabled') ||
    m.includes('unsupported provider') ||
    m.includes('validation failed')
  ) {
    return withRef(t.auth.oauthUnavailable, 'PROVIDER')
  }
  if (m.includes('access_denied') || m.includes('cancel')) {
    return t.auth.oauthCancelled
  }
  if (reason === 'provider_error') return withRef(t.auth.oauthFailed, 'PROVIDER')

  // Android: Google plugin not registered in MainActivity / Credential Manager failure
  if (m.includes('main activity') || m.includes('scopes without'))
    return withRef(t.auth.oauthFailed, 'ANDROID_GOOGLE')
  // Apple: Services ID redirect URL missing from Apple Developer
  if (
    m.includes('invalid_request') ||
    m.includes('redirect_uri') ||
    m.includes('redirect url') ||
    m.includes('web redirect')
  )
    return withRef(t.auth.oauthUnavailable, 'APPLE_REDIRECT')
  // Back-button dismiss or 2-minute timeout
  if (m.includes('auth_timeout') || m.includes('sign_in_cancelled')) return t.auth.oauthCancelled
  // Plugin returned no token or stale credential
  if (m.includes('no identity token') || m.includes('credential'))
    return withRef(t.auth.oauthFailed, 'NO_TOKEN')

  return withRef(t.auth.oauthFailed, 'GENERIC')
}

/** Map Supabase / network errors to user-facing copy (AuthModal). */
export function mapAuthError(err: unknown, context: 'signin' | 'signup' | 'otp' | 'forgot' | 'resend', t: Dictionary): string {
  const raw = err instanceof Error ? err.message : String(err)
  const m = raw.toLowerCase()

  if (m.includes('fetch') || m.includes('network') || m.includes('failed to fetch')) {
    return t.auth.errorNetwork
  }
  const status = (err as { status?: unknown })?.status
  const code = (err as { code?: unknown })?.code
  if (
    status === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    m.includes('rate limit') ||
    m.includes('too many') ||
    m.includes('over_email_send_rate_limit') ||
    /only request this after \d+ seconds?/.test(m)
  ) {
    const seconds = Number(/after (\d+) seconds?/.exec(m)?.[1])
    return seconds > 0 ? t.auth.errorRateLimitWait(seconds) : t.auth.errorRateLimit
  }
  // D-1: Supabase gives the Send Email hook 5 s (fixed); a slow mail send fails the whole sign-up with this.
  if (m.includes('reach hook') || m.includes('hook_timeout') || (err as { code?: unknown })?.code === 'hook_timeout') {
    return t.auth.errorEmailHookSlow
  }
  if (m.includes('sending confirmation email') || m.includes('error sending')) {
    return t.auth.errorEmailSendFailed
  }

  if (context === 'signup') {
    if (m.includes('already registered') || m.includes('user already registered') || m.includes('already been registered')) {
      return 'EMAIL_EXISTS'
    }
  }

  if (context === 'signin') {
    if (m.includes('invalid login credentials') || m.includes('invalid credentials') || m.includes('email not confirmed')) {
      return t.auth.errorBadPassword
    }
  }

  if (context === 'otp' && (m.includes('expired') || isUnknownAccountOtpError(err))) {
    return t.auth.errorOtpExpired
  }

  if (raw) console.warn('[auth] unmapped:', raw)
  return t.auth.errorFallback
}

/** signInWithOtp(shouldCreateUser:false) for an email with no account: must look exactly like a successful send. */
export function isUnknownAccountOtpError(err: unknown): boolean {
  const m = (err instanceof Error ? err.message : String((err as { message?: unknown })?.message ?? err)).toLowerCase()
  return m.includes('signups not allowed') || m.includes('user not found')
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}
