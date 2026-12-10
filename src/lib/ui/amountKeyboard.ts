import type { AmountSanitizeMode } from '@/lib/ui/amountSanitize'

/**
 * The attributes that bring up a numeric keypad. Some Android keyboards (Samsung, OEM) ignore `inputMode` alone and
 * fall back to QWERTY, but honour a numeric `pattern` as well; the value stays text so grouping and Arabic digits work.
 */
export function amountKeyboardAttrs(mode: AmountSanitizeMode): { inputMode: 'decimal' | 'numeric'; pattern: string } {
  return mode === 'decimal'
    ? { inputMode: 'decimal', pattern: '[0-9٠-٩۰-۹]*[.,٫]?[0-9٠-٩۰-۹]*' }
    : { inputMode: 'numeric', pattern: '[0-9٠-٩۰-۹]*' }
}
