'use client'

import { ShieldCheck, Target, TrendingUp } from 'lucide-react'
import { BuddgyHead } from '@/components/features/onboarding/BuddgyHead'
import { Button } from '@/components/ui/button'
import { useTourStartCopy } from '@/lib/i18n/tourStartCopy'
import { StartPage } from './StartPage'

const ICONS = [Target, ShieldCheck, TrendingUp] as const

/** One promise and three quiet lines before the questions. Nothing is saved here. */
export function VisionScreen({ onGo }: { onGo: () => void }) {
  const c = useTourStartCopy().vision
  return (
    <StartPage footer={<Button size="cta-block" className="rounded-full" onClick={onGo}>{c.go}</Button>}>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <BuddgyHead mood="talking" size={112} />
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-brand-primary-ink)]">{c.eyebrow}</p>
        <h1 className="mt-3 text-[2.125rem] font-bold leading-[1.06] tracking-[-0.04em] text-balance text-[var(--color-brand-text-primary)]">{c.title}</h1>
        <p className="mt-4 max-w-[32ch] text-[0.9375rem] leading-[1.55] text-balance text-[var(--color-brand-text-secondary)]">{c.body}</p>
        <ul className="mt-8 flex w-full max-w-[300px] flex-col gap-4 text-start">
          {c.lines.map((line, i) => {
            const Icon = ICONS[i]
            return (
              <li key={line} className="flex items-center gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-soft)] text-[var(--color-brand-primary-ink)]">
                  <Icon className="size-[19px]" aria-hidden />
                </span>
                <span className="text-[0.9375rem] font-semibold leading-snug text-[var(--color-brand-text-primary)]">{line}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </StartPage>
  )
}
