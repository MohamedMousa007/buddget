'use client'

import { BuddgyHead } from '@/components/features/onboarding/BuddgyHead'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useLocale } from '@/lib/i18n'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { StartPage } from './StartPage'

const DEFAULT_NAMES = new Set(['', 'user', 'local'])

/** The display name from sign-in, unless it is a placeholder. */
export function signInName(name: string | null | undefined): string {
  const n = (name ?? '').trim()
  return DEFAULT_NAMES.has(n.toLowerCase()) ? '' : n
}

/** Buddgy says hello. The language is picked here once and not asked again. */
export function WelcomeScreen({ onGo, onExplore }: { onGo: () => void; onExplore: () => void }) {
  const c = useTourStartCopy()
  const { locale, setLocale } = useLocale()
  const name = signInName(useFinanceStore((s) => s.profile.name)).split(' ')[0]
  return (
    <StartPage
      aside={
        <SegmentedControl
          ariaLabel={c.language}
          fill={false}
          value={locale}
          onChange={setLocale}
          options={[{ value: 'en', label: 'EN' }, { value: 'ar', label: 'عربي' }]}
        />
      }
      footer={
        <>
          <Button size="cta-block" className="rounded-full" onClick={onGo}>{c.welcome.go}</Button>
          <Button variant="ghost" size="cta" className="w-full" onClick={onExplore}>{c.welcome.explore}</Button>
        </>
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <BuddgyHead mood="happy" size={112} />
        <h1 className="mt-8 whitespace-pre-line text-[2rem] font-bold leading-[1.08] tracking-[-0.035em] text-balance text-[var(--color-brand-text-primary)]">
          {c.welcome.title(name)}
        </h1>
        <p className="mt-3 max-w-[30ch] text-[0.9375rem] leading-normal text-balance text-[var(--color-brand-text-secondary)]">{c.welcome.body}</p>
      </div>
    </StartPage>
  )
}
