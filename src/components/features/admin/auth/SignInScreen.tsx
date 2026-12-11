'use client'

import { useCallback, useEffect, useEffectEvent, useId, useState } from 'react'
import { Fingerprint, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AppLink } from '@/components/ui/AppLink'
import { appOrigin, usesRemoteApi } from '@/lib/apiBase'
import { useAdminTrustedDeviceCopy } from '@/lib/i18n/adminTrustedDeviceCopy'
import { adminBiometricSupported, readAdminSecretWithBiometric } from '@/lib/native/adminBiometric'
import { Notice } from '../ui/Panel'
import { Field } from '../ui/Field'
import { adminPost, errorMessage, setAdminToken } from '../adminClient'
import { AuthFrame } from './AuthFrame'
import { EMAIL_OTP_LENGTH } from '@/lib/auth/otp'
import { EmailCodeInput } from './EmailCodeInput'

interface SignedIn { token: string; expiresAt: string }

/**
 * The portal's own sign-in: staff email and admin password, then the code emailed to that address (or biometrics on
 * an enrolled phone). Being signed in to the buddget app does not open the portal.
 */
export function SignInScreen({ biometricEnrolled, sessionEnded = false, onSignedIn, onSetup, onForgot }: { biometricEnrolled: boolean; /** The portal was open in this tab and its session ran out. */ sessionEnded?: boolean; onSignedIn: () => void; onSetup: () => void; onForgot: () => void }) {
  const [step, setStep] = useState<'details' | 'code'>('details')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [canBiometric, setCanBiometric] = useState(false)
  const passwordId = useId()
  const trustCopy = useAdminTrustedDeviceCopy()
  // The remembered-device cookie only travels on the portal's own origin; native calls a cross-origin API by header.
  const canRemember = !usesRemoteApi()

  const finish = useCallback((res: SignedIn) => {
    setAdminToken(res.token)
    onSignedIn()
  }, [onSignedIn])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const sendCode = () => run(async () => {
    const res = await adminPost<{ ok: true; codeRequired?: boolean }>('/api/admin/auth/code', { email, password })
    // The server can waive the code for a while (owner password-only window): sign in straight away.
    if (res.codeRequired === false) return finish(await adminPost<SignedIn>('/api/admin/auth/login', { email, password, code: '' }))
    setCode('')
    setRemember(false)
    setStep('code')
  })

  const signIn = () => run(async () => {
    if (code.replace(/\D/g, '').length < EMAIL_OTP_LENGTH) throw new Error(`Enter the ${EMAIL_OTP_LENGTH}-digit code from the email to finish signing in.`)
    try {
      finish(await adminPost<SignedIn>('/api/admin/auth/login', { email, password, code, remember: canRemember && remember }))
    } catch (e) {
      setCode('')
      throw e
    }
  })

  const biometric = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const secret = await readAdminSecretWithBiometric()
      if (!secret) throw new Error('Biometric unlock is not set up on this device. Use your password.')
      finish(await adminPost<SignedIn>('/api/admin/auth/biometric', { secret }))
    } catch (e) {
      const msg = errorMessage(e)
      if (!/cancel/i.test(msg)) setError(msg)
    } finally {
      setBusy(false)
    }
  }, [finish])

  // Once the device says biometrics work here, ask for them straight away, once per check.
  const promptBiometric = useEffectEvent(() => void biometric())
  useEffect(() => {
    let live = true
    void adminBiometricSupported().then((ok) => {
      if (!live) return
      const can = ok && biometricEnrolled
      setCanBiometric(can)
      if (can) promptBiometric()
    })
    return () => { live = false }
  }, [biometricEnrolled])

  const backLink = (
    <AppLink href={`${appOrigin()}/`} className="flex min-h-11 items-center justify-center text-xs text-[var(--color-brand-text-muted)] hover:text-[var(--color-brand-text-secondary)]">← Back to buddget</AppLink>
  )

  if (step === 'code') {
    return (
      <AuthFrame title="Check your inbox" subtitle={`Enter the ${EMAIL_OTP_LENGTH}-digit code we sent to ${email.trim()}.`} footer={backLink}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void signIn() }}>
          <EmailCodeInput
            value={code} onChange={setCode} email={email} alreadySent disabled={busy} body={{ email, password }} hideIntro
            between={<>
              {canRemember ? (
                <label className="flex min-h-11 cursor-pointer select-none items-start gap-3 py-2 text-sm text-[var(--color-brand-text-secondary)]">
                  <input type="checkbox" checked={remember} disabled={busy} onChange={(e) => setRemember(e.target.checked)} className="mt-0.5 size-4 shrink-0 rounded border-[var(--color-brand-border)] accent-[var(--color-brand-primary)]" />
                  <span><span className="block text-[var(--color-brand-text-primary)]">{trustCopy.rememberLabel}</span><span className="block text-xs text-[var(--color-brand-text-muted)]">{trustCopy.rememberHint}</span></span>
                </label>
              ) : null}
              {error ? <Notice tone="negative">{error}</Notice> : null}
              <Button type="submit" size="cta-block" loading={busy} loadingText="Signing in…" disabled={code.replace(/\D/g, '').length < EMAIL_OTP_LENGTH}><Lock />Sign in</Button>
            </>}
            resendStart={<Button type="button" variant="ghost" size="touch" disabled={busy} onClick={() => { setStep('details'); setError(null) }}>Change email</Button>}
          />
        </form>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Sign in to the portal" quiet tagline="Staff only. Separate from your buddget app sign-in." footer={backLink}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void sendCode() }}>
        {sessionEnded && !error ? <Notice tone="info">Your session ended. Sign in again to continue.</Notice> : null}
        {canBiometric ? (
          <>
            <Button type="button" variant="outline" size="cta-block" onClick={() => void biometric()} disabled={busy}><Fingerprint />Sign in with biometrics</Button>
            <p className="text-center text-xs text-[var(--color-brand-text-muted)]">or use your password</p>
          </>
        ) : null}
        <Field label="Staff email">
          <Input size="brand" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" placeholder="you@buddget.app" autoFocus={!canBiometric} disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={passwordId} className="text-xs font-medium text-[var(--color-brand-text-secondary)]">Admin password</label>
            <Button type="button" variant="link" size="sm" className="min-h-11 px-0" disabled={busy} onClick={onForgot}>Forgot password?</Button>
          </div>
          <Input id={passwordId} size="brand" type="password" autoComplete="current-password" disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error ? <Notice tone="negative">{error}</Notice> : null}
        <Button type="submit" size="cta-block" loading={busy} loadingText="Sending code…" disabled={!email.trim() || !password}>Continue</Button>
        <p className="text-center text-xs text-[var(--color-brand-text-muted)]">Next, we email you a {EMAIL_OTP_LENGTH}-digit code.</p>
        <div className="h-px bg-[var(--color-brand-border)]" aria-hidden />
        <Button type="button" variant="outline" size="touch" className="w-full" disabled={busy} onClick={onSetup}>First time here? Set up your access</Button>
      </form>
    </AuthFrame>
  )
}
