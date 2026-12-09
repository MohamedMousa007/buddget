'use client'

import { Loader2, Mail } from 'lucide-react'
import { cn } from '@/lib/utils'
import { inputClass, inputFocus, inputStyle } from '@/components/features/auth-modal/authModalTokens'
import { AuthFormErrorAlert } from '@/components/features/auth-modal/AuthFormErrorAlert'
import { AuthPrimaryButton } from '@/components/features/auth-modal/AuthPrimaryButton'
import { useT } from '@/lib/i18n'
import { Button } from '@/components/ui/button'

export interface AuthForgotStepProps {
  email: string
  onEmailChange: (v: string) => void
  loading: boolean
  error: string
  onSendReset: () => void
  onBackToSignIn: () => void
}

/**
 * Password reset request step: collect the email, then send a 6-digit recovery
 * code (the flow advances in-app to the OTP step — no email link, no browser).
 */
export function AuthForgotStep({
  email,
  onEmailChange,
  loading,
  error,
  onSendReset,
  onBackToSignIn,
}: AuthForgotStepProps) {
  const t = useT()
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-[var(--color-brand-text-primary)] text-center">{t.auth.forgotTitle}</h2>
      <p className="text-sm text-center text-[var(--color-brand-text-muted)]">{t.auth.forgotSubtitle}</p>
      <div>
        <label htmlFor="auth-forgot-email" className="text-xs text-[var(--color-brand-text-muted)] mb-1 block">{t.auth.forgotLabelEmail}</label>
        <div className="relative">
          <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-brand-text-muted)]" />
          <input
            id="auth-forgot-email"
            type="email"
            dir="ltr"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void onSendReset()}
            className={cn(inputClass, inputFocus, 'ps-10')}
            style={inputStyle}
            placeholder={t.auth.placeholderEmail}
          />
        </div>
      </div>
      <AuthFormErrorAlert error={error} onResendCode={() => undefined} />
      <AuthPrimaryButton disabled={loading} onClick={() => void onSendReset()}>
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : t.auth.forgotSendCode}
      </AuthPrimaryButton>
      <Button
        onClick={onBackToSignIn}
        variant="link"
        size="sm"
        className="no-underline hover:underline w-full text-[var(--color-brand-text-muted)]"
      >
        {t.auth.forgotBackToSignIn}
      </Button>
    </div>
  )
}
