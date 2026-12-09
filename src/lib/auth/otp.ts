import { toLatinDigits } from '@/lib/utils/formatters'

/** Digits in an emailed one-time code. Must match Supabase Auth > Email OTP length. */
export const EMAIL_OTP_LENGTH = 6

/** Latin digits only, capped at the code length (accepts Arabic-Indic digits, spaces, dashes). */
export function normalizeOtp(raw: string): string {
  return toLatinDigits(raw).replace(/\D/g, '').slice(0, EMAIL_OTP_LENGTH)
}

/** Fire once per complete code (a code completed while disabled fires once enabled); an incomplete code clears the memory so an edited code submits again. */
export function nextAutoSubmit(code: string, last: string | null, disabled = false): { fire: boolean; last: string | null } {
  if (code.length < EMAIL_OTP_LENGTH) return { fire: false, last: null }
  if (disabled) return { fire: false, last }
  return code === last ? { fire: false, last } : { fire: true, last: code }
}
