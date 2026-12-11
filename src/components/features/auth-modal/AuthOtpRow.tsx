'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'
import { useOtpAutofill } from '@/hooks/useOtpAutofill'
import { EMAIL_OTP_LENGTH, nextAutoSubmit, normalizeOtp } from '@/lib/auth/otp'
import { inputStyle } from '@/components/features/auth-modal/authModalTokens'

export interface AuthOtpRowProps {
  value: string
  onChange: (six: string) => void
  disabled?: boolean
  /** Called once when the code is complete (and again only after it changes). */
  onComplete?: () => void
}

/**
 * Email OTP entry: one real input (so fast typing, paste and one-time-code autofill all land in a single
 * field and no focus hops between renders) drawn as six boxes.
 */
export function AuthOtpRow({ value, onChange, disabled, onComplete }: AuthOtpRowProps) {
  const a = useT().a11y
  const [focused, setFocused] = useState(false)
  const digits = normalizeOtp(value)
  const lastSubmitted = useRef<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const wasDisabled = useRef(false)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete })

  useEffect(() => {
    const r = nextAutoSubmit(digits, lastSubmitted.current, !!disabled)
    lastSubmitted.current = r.last
    if (r.fire) onCompleteRef.current?.()
  }, [digits, disabled])

  // A rejected code clears the field while the verify call ends; put the caret back so the user can retype.
  useEffect(() => {
    if (wasDisabled.current && !disabled && digits.length === 0) inputRef.current?.focus()
    wasDisabled.current = !!disabled
  }, [disabled, digits])

  // Android: pull a freshly-copied code from the clipboard on resume.
  useOtpAutofill((code) => onChange(code), digits.length < EMAIL_OTP_LENGTH)

  const active = Math.min(digits.length, EMAIL_OTP_LENGTH - 1)

  return (
    <div role="group" aria-label={a.otpCode} dir="ltr" className="relative flex justify-center gap-2 sm:gap-2.5">
      {Array.from({ length: EMAIL_OTP_LENGTH }).map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          data-otp-box
          className={cn(
            'w-12 h-14 sm:w-12 rounded-md border flex items-center justify-center text-2xl transition-colors',
            disabled && 'opacity-50',
            // Set on the box itself: inside the auth screen's `.dark` scope the inherited ink is still the light theme's.
            'text-[var(--color-brand-text-primary)]',
            focused && i === active && 'ring-2 ring-[var(--color-brand-focus)]'
          )}
          style={{ ...inputStyle, fontFamily: 'var(--font-mono), ui-monospace, monospace' }}
        >
          {digits[i] ?? ''}
        </div>
      ))}
      <input
        ref={inputRef}
        value={digits}
        onChange={(e) => onChange(normalizeOtp(e.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        aria-label={a.otpCode}
        disabled={disabled}
        className="absolute inset-0 h-full w-full cursor-text opacity-0 text-transparent caret-transparent outline-none"
      />
    </div>
  )
}
