'use client'

import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { AppLink as Link } from '@/components/ui/AppLink'
import { EdgeSwipeBack } from '@/components/layout/EdgeSwipeBack'
import { Button } from '@/components/ui/button'
import { navigate } from '@/lib/navigation/navigate'
import { useIsNativeClient } from '@/lib/native/useIsNativeClient'
import { BuddgetWordmark } from '@/components/brand'
import { HIT_AREA } from '@/lib/ui/hitArea'
import { legalPath } from '@/lib/legal/paths'
import { LegalLabel, useLegalLocale, useLegalLocaleIsExplicit } from '@/components/legal/LegalLocale'

/**
 * Leaves a legal page in the apps: back to the screen that opened it (the Pro panel, Settings, sign-in), or to Flow
 * when the page was the first one loaded. Legal pages render outside the shell, so the shell's back does not reach them.
 */
export function leaveLegalPage(): void {
  if (typeof window === 'undefined') return
  if (window.history.length > 1) window.history.back()
  else navigate('/flow', { replace: true })
}

/**
 * Shared frame for all legal pages (Terms, Privacy Policy): a minimal branded header and a max-width prose container.
 * No AppShell nav chrome: legal pages must be accessible pre-auth. In the apps the header clears the status bar and
 * carries a Back button, and the iOS edge swipe goes back too (BUD-137: the page had no way out).
 */
export function LegalFrame({ children }: { children: ReactNode }) {
  const native = useIsNativeClient()
  const locale = useLegalLocale()
  const explicit = useLegalLocaleIsExplicit()
  const own = explicit ? locale : 'en'
  const terms = legalPath('terms', own)
  const privacy = legalPath('privacy', own)
  const homeLabel = locale === 'ar' ? 'الصفحة الرئيسية لبادجت' : 'buddget home'
  return (
    <div className="min-h-screen bg-[var(--color-brand-bg)] text-[var(--color-brand-text-primary)]">
      {/* Minimal header */}
      <header className="sticky top-0 z-10 border-b border-white/5 backdrop-blur-md bg-[var(--color-brand-bg)]/80 pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          {native ? (
            <Button type="button" variant="ghost" size="touch" onClick={leaveLegalPage} className="-ms-3 gap-1.5 text-sm font-medium">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
              <LegalLabel en="Back" ar="رجوع" />
            </Button>
          ) : (
            <Link href={explicit ? `/${locale}` : '/'} aria-label={homeLabel} className={`flex items-center gap-2 outline-none ${HIT_AREA} focus-visible:ring-2 focus-visible:ring-[var(--color-brand-focus)] rounded-sm`}>
              <BuddgetWordmark height={24} />
            </Link>
          )}
          <nav className="flex items-center gap-4 text-xs text-[var(--color-brand-text-muted)]">
            <Link href={terms} className="hover:text-[var(--color-brand-text-primary)] transition-colors">
              <LegalLabel en="Terms" ar="الشروط" />
            </Link>
            <Link href={privacy} className="hover:text-[var(--color-brand-text-primary)] transition-colors">
              <LegalLabel en="Privacy" ar="الخصوصية" />
            </Link>
          </nav>
        </div>
      </header>

      {native ? <EdgeSwipeBack onBack={leaveLegalPage} /> : null}

      {/* Prose container */}
      <main className="max-w-3xl mx-auto px-4 py-10 lg:py-16">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 mt-8">
        <div className="max-w-3xl mx-auto px-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--color-brand-text-muted)]">
          <span>© {new Date().getFullYear()} <LegalLabel en="buddget. All rights reserved." ar="بادجت. جميع الحقوق محفوظة." /></span>
          <div className="flex gap-4">
            <Link href={terms} className="hover:text-[var(--color-brand-primary-ink)] transition-colors">
              <LegalLabel en="Terms of Service" ar="شروط الخدمة" />
            </Link>
            <Link href={privacy} className="hover:text-[var(--color-brand-primary-ink)] transition-colors">
              <LegalLabel en="Privacy Policy" ar="سياسة الخصوصية" />
            </Link>
            <a href="mailto:support@buddget.app" className="hover:text-[var(--color-brand-primary-ink)] transition-colors">
              <LegalLabel en="Contact" ar="اتصل بنا" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
