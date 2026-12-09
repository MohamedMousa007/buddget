'use client'

import { isIOS } from '@/lib/native/isNative'
import { resetViewport } from '@/lib/native/iosViewportReset'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { apiFetchAuth } from '@/lib/apiBase'
import { mapAuthError } from '@/components/auth/authErrors'
import { useAuth } from '@/components/auth/auth-context'
import { useForcedDarkStatusBar } from '@/lib/native/useForcedDarkStatusBar'
import { useT } from '@/lib/i18n'
import { useAuthSecurityCopy } from '@/lib/i18n/authSecurityCopy'
import { useSecondFactorGate } from '@/lib/auth/secondFactorGate'
import { checkThisDevice, startChallenge, trustThisDevice } from '@/lib/auth/deviceTrust'
import { AuthVerifyStep } from '@/components/features/auth-modal/AuthVerifyStep'
import { BuddgetWordmark } from '@/components/brand'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { EMAIL_OTP_LENGTH } from '@/lib/auth/otp'
import { toLatinDigits } from '@/lib/utils/formatters'

/**
 * The only owner of email 2-step. AuthProvider renders it IN PLACE of the app while the gate is open (a server refusal,
 * the boot check, or sign-in on an untrusted device): no shell, no sync, nothing of the account behind it, and no way past
 * it except the code or "Use a different email" (sign out). It wears the sign-in screen's frame and card, so the code
 * step looks the same as the one in sign-in. It checks the device first, so a trusted one closes with no email. The code
 * upgrades this same sign-in (no local data touched), the server is told, and the app mounts.
 */
export function SecondFactorGate() {
  useForcedDarkStatusBar()
  const t = useT()
  const sec = useAuthSecurityCopy()
  const { user, signOut } = useAuth()
  const email = user?.email ?? ''
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const sent = useRef(false)
  const panelRef = useRef<HTMLDivElement>(null)
  useDialogFocus(true, panelRef, true)

  const send = useCallback(async () => {
    if (!email) return { error: null }
    const { error: e } = await createClient().auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    if (e) setError(mapAuthError(e, 'resend', t))
    else setCooldown(60)
    return { error: e }
  }, [email, t])

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    setLoading(true)
    void startChallenge({ check: () => checkThisDevice(), send }).then((outcome) => {
      setLoading(false)
      if (outcome === 'trusted') useSecondFactorGate.getState().resolve()
    })
  }, [send])

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const verifyingRef = useRef(false)
  const verify = async () => {
    if (verifyingRef.current) return
    verifyingRef.current = true
    try {
      await verifyOnce()
    } finally {
      verifyingRef.current = false
    }
  }
  const verifyOnce = async () => {
    const token = toLatinDigits(otp).replace(/\D/g, '').slice(0, EMAIL_OTP_LENGTH)
    if (token.length !== EMAIL_OTP_LENGTH) {
      setError(t.auth.errorOtpIncomplete)
      return
    }
    setLoading(true)
    setError('')
    const { error: e } = await createClient().auth.verifyOtp({ email, token, type: 'email' })
    if (e) {
      setLoading(false)
      setOtp('')
      setError(sec.gateFailed)
      return
    }
    try {
      const res = await apiFetchAuth('/api/auth/second-factor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'otp' }),
      })
      if (!res.ok) throw new Error('not recorded')
    } catch {
      setLoading(false)
      setError(sec.gateFailed)
      return
    }
    await trustThisDevice()
    setLoading(false)
    if (isIOS()) resetViewport()
    useSecondFactorGate.getState().resolve()
  }

  return (
    <div className="dark lg-bg min-h-[100svh] flex items-start justify-center pt-[max(env(safe-area-inset-top),2rem)] pb-[max(env(safe-area-inset-bottom),2rem)] sm:items-center sm:pt-0 sm:pb-0">
      <style>{`
        .lg-bg {
          background:
            radial-gradient(120% 60% at 50% -6%, rgba(31,195,178,.26) 0%, rgba(31,195,178,.06) 38%, rgba(20,18,26,0) 62%),
            var(--auth-floor) !important;
        }
      `}</style>
      <main className="mx-auto w-full max-w-md px-4 py-4 sm:py-8">
        <h1 className="flex justify-center mb-6 sm:mb-8">
          <BuddgetWordmark className="h-auto w-[clamp(180px,52vw,240px)] sm:w-[clamp(240px,34vw,320px)]" />
        </h1>
        <div
          ref={panelRef}
          tabIndex={-1}
          className="w-full border rounded-2xl p-5 sm:p-6 shadow-xl space-y-4 outline-none"
          style={{ background: 'rgba(255,255,255,0.045)', borderColor: 'rgba(255,255,255,0.09)' }}
        >
          <AuthVerifyStep
            email={email}
            otp={otp}
            onOtpChange={setOtp}
            loading={loading}
            resendCooldown={cooldown}
            purpose="2fa"
            onVerify={verify}
            onResend={send}
            onUseDifferentEmail={() => void signOut()}
          />
          {error ? <p role="alert" className="text-sm text-center text-[var(--color-status-danger-fg)]">{error}</p> : null}
        </div>
      </main>
    </div>
  )
}
