'use client'

import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Notice } from '../ui/Panel'
import { Field } from '../ui/Field'
import { adminPost, errorMessage, setAdminToken } from '../adminClient'
import { AuthFrame } from './AuthFrame'
import { EMAIL_OTP_LENGTH } from '@/lib/auth/otp'
import { EmailCodeInput } from './EmailCodeInput'

const COPY = {
  setup: {
    endpoint: '/api/admin/auth/setup',
    title: 'Set up your access',
    subtitle: 'One-time setup for people on the buddget team. Enter the email you were invited with and we send it a code.',
    sentSubtitle: 'If this email is on the team and not set up yet, a code is on its way. Enter it and choose your admin password.',
    submit: 'Enter the portal',
    back: 'Already set up? Sign in',
  },
  reset: {
    endpoint: '/api/admin/auth/reset',
    title: 'Reset your admin password',
    subtitle: 'Enter your staff email and we send it a code. Your buddget app password is not affected.',
    sentSubtitle: 'If this email is on the team, a code is on its way. Use it within 15 minutes to choose a new admin password. This signs you out everywhere else.',
    submit: 'Set password and enter',
    back: 'Back to sign in',
  },
} as const

/**
 * A code emailed to the staff address proves it is you, then you choose an admin password of its own: first-time
 * setup, or `mode="reset"` for a forgotten password.
 */
export function SetupFlow({ onDone, onBack, mode = 'setup' }: { onDone: () => void; onBack: () => void; mode?: keyof typeof COPY }) {
  const copy = COPY[mode]
  const [step, setStep] = useState<'email' | 'finish'>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  const start = () => run(async () => {
    await adminPost(copy.endpoint, { email })
    setStep('finish')
  })

  const finish = () => run(async () => {
    if (password !== confirm) throw new Error('The two passwords do not match.')
    const done = await adminPost<{ token: string }>(`${copy.endpoint}/confirm`, { email, code, password })
    setAdminToken(done.token)
    onDone()
  })

  if (step === 'email') {
    return (
      <AuthFrame title={copy.title} subtitle={copy.subtitle}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void start() }}>
          <Field label="Staff email">
            <Input size="brand" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoFocus disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error ? <Notice tone="negative">{error}</Notice> : null}
          <Button type="submit" size="cta-block" loading={busy} disabled={!email.trim()}>Email me a code</Button>
          <Button type="button" variant="ghost" size="touch" className="w-full" disabled={busy} onClick={onBack}>{copy.back}</Button>
        </form>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Check your inbox" subtitle={copy.sentSubtitle}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void finish() }}>
        <EmailCodeInput value={code} onChange={setCode} email={email} alreadySent disabled={busy} request={copy.endpoint} body={{ email }} />
        <Field label="New admin password" hint="12+ characters with upper case, lower case and a number. Use something unique, not your buddget password.">
          <Input size="brand" type="password" autoComplete="new-password" disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Confirm admin password">
          <Input size="brand" type="password" autoComplete="new-password" disabled={busy} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        {error ? <Notice tone="negative">{error}</Notice> : null}
        <Button type="submit" size="cta-block" loading={busy} disabled={code.replace(/\D/g, '').length < EMAIL_OTP_LENGTH || !password || !confirm}><KeyRound />{copy.submit}</Button>
        <Button type="button" variant="ghost" size="touch" className="w-full" disabled={busy} onClick={onBack}>{copy.back}</Button>
      </form>
    </AuthFrame>
  )
}
