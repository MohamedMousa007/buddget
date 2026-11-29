'use client'

import type { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { BuddgetWordmark } from '@/components/brand'
import { cn } from '@/lib/utils'

/** The app sign-in's canvas (LandingGate): the dark auth floor with its teal bloom, the same in light and dark themes. */
const FLOOR = 'radial-gradient(120% 60% at 50% -6%, rgba(31,195,178,.26) 0%, rgba(31,195,178,.06) 38%, rgba(20,18,26,0) 62%), var(--auth-floor)'
const GLOW = 'radial-gradient(circle, rgba(31,195,178,.28), transparent 68%)'
const GLASS = { background: 'rgba(255,255,255,0.045)', borderColor: 'rgba(255,255,255,0.09)' }

/**
 * Every pre-portal screen (sign-in, setup, reset, invite, loading): the buddget wordmark and an "Admin portal" pill
 * over a glass card, on the app sign-in's canvas. `quiet` keeps the title for screen readers only; `footer` sits
 * under the card.
 */
export function AuthFrame({ title, subtitle, tagline, footer, quiet = false, children, wide = false }: { title: string; subtitle?: string; tagline?: string; footer?: ReactNode; quiet?: boolean; children: ReactNode; wide?: boolean }) {
  return (
    <div
      className="dark relative flex min-h-[100dvh] items-start justify-center overflow-hidden px-4 pb-8 pt-[calc(4.5rem+env(safe-area-inset-top,0px))] text-[var(--color-brand-text-primary)] safe-area-bottom sm:items-center sm:pt-10"
      style={{ background: FLOOR }}
    >
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[4%] size-[400px] -translate-x-1/2 rounded-full opacity-80 blur-[8px]" style={{ background: GLOW }} />
      <div className={cn('relative w-full', wide ? 'max-w-lg' : 'max-w-[400px]')}>
        <header className="mb-7 flex flex-col items-center gap-3 text-center">
          <BuddgetWordmark className="h-auto w-[200px]" />
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--color-brand-primary-soft)] px-3 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
            <ShieldCheck className="size-3.5" aria-hidden />Admin portal
          </span>
          {tagline ? <p className="text-sm text-[var(--color-brand-text-muted)]">{tagline}</p> : null}
        </header>
        <div className="rounded-2xl border p-6 shadow-xl" style={GLASS}>
          <div className={quiet ? 'sr-only' : 'mb-4 text-center'}>
            <h1 className="font-heading text-lg font-bold">{title}</h1>
            {subtitle ? <p className="mt-1.5 text-sm text-[var(--color-brand-text-secondary)]">{subtitle}</p> : null}
          </div>
          {children}
        </div>
        {footer ? <div className="mt-5">{footer}</div> : null}
      </div>
    </div>
  )
}
