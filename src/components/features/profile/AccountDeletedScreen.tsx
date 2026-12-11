'use client'

import { CheckCircle2 } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

export function AccountDeletedScreen() {
  const t = useT()

  const handleHome = async () => {
    // Clear the local Supabase session before hard-reloading. scope:'local' has
    // no network round-trip (the auth user is already gone server-side), so this
    // is instant. Without it, getSession() on the next app init finds a stale
    // token, tries a token refresh, gets a 400, and fires SIGNED_OUT mid-load.
    try {
      await createClient().auth.signOut({ scope: 'local' })
    } catch {
      /* user already deleted — safe to ignore */
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload drops every in-memory store of the deleted account
    window.location.assign('/')
  }

  return (
    <div
      className="fixed inset-0 z-[var(--z-dialog)] flex flex-col items-center justify-center bg-[var(--color-brand-bg)] px-6 text-center"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)', paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-brand-green-soft)] mb-6">
        <CheckCircle2 className="h-8 w-8 text-[var(--color-status-ok-fg)]" aria-hidden />
      </div>
      <h1 className="text-xl font-bold text-[var(--color-brand-text-primary)] mb-3 leading-snug max-w-xs">
        {t.profile.deleteAccountSuccessTitle}
      </h1>
      <p className="text-sm text-[var(--color-brand-text-secondary)] leading-relaxed max-w-sm mb-8">
        {t.profile.deleteAccountSuccessBody}
      </p>
      <Button size="cta" onClick={() => void handleHome()} className="rounded-2xl px-8 text-sm font-semibold">
        {t.profile.deleteAccountSuccessButton}
      </Button>
    </div>
  )
}
