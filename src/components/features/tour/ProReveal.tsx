'use client'

import { useState } from 'react'
import { useAuth } from '@/components/auth/AuthProvider'
import { ProMemberCard } from '@/components/features/membership/ProMemberCard'
import { writeOnboardingRecord } from '@/components/features/onboarding/useOnboarding'
import { cardDate, plainDate } from '@/components/features/rewards/pageParts'
import { cardFinishClass } from '@/components/features/rewards/cosmetics'
import { useBillingStore } from '@/lib/billing/billingStore'
import { PRO_PACK_BONUS } from '@/lib/billing/packBonus'
import { subscriptionView } from '@/lib/billing/subscriptionView'
import { useLocale, useT } from '@/lib/i18n'
import { useRewardsCopy } from '@/lib/i18n/rewardsCopy'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import { BrandedPopup } from './BrandedPopup'

/** The Pro card shows once ever, and only to a member whose server-granted trial is running; never from a missing billing record. */
export function useProRevealDue(): boolean {
  const trial = useBillingStore((s) => subscriptionView(s.me).kind === 'trial')
  const seen = useFinanceStore((s) => !!s.profile.financialProfile?.onboarding?.proRevealSeen)
  return trial && !seen
}

/**
 * The real Pro trial card on its flip rig, at the tour's exit: `finish` ("Start using buddget", "See plans") or the
 * first `pause` ("Resume later", "What's Pro?" turns it to the benefits). A statement, never "start trial".
 */
export function ProReveal({ variant, onDone }: { variant: 'finish' | 'pause'; onDone: () => void }) {
  const copy = useTourCopy().pro
  const r = useRewardsCopy()
  const p = r.plan.card
  const t = useT()
  const { locale } = useLocale()
  const { user } = useAuth()
  const me = useBillingStore((s) => s.me)
  const name = useFinanceStore((s) => s.profile.name) || t.common.user
  const [turned, setTurned] = useState(0)
  const view = subscriptionView(me)
  const rewards = me?.rewards ?? null

  const close = () => {
    writeOnboardingRecord({ proRevealSeen: true })
    onDone()
  }
  const finish = variant === 'finish'
  // The card face keeps its embossed English date; Arabic reads its own, isolated right to left (the fact value is set ltr).
  const factDate = (iso: string | null | undefined) => {
    if (locale !== 'ar') return cardDate(iso)
    const d = plainDate(iso, locale)
    return d ? <bdi dir="rtl">{d}</bdi> : ''
  }

  return (
    <BrandedPopup
      title={finish ? copy.title : copy.saved}
      body={copy.until(plainDate(view.until, locale))}
      size="full"
      mood="happy"
      primary={{ label: finish ? copy.start : copy.resumeLater, onClick: close }}
      ghost={
        finish
          ? { label: copy.plans, onClick: () => { close(); navigate('/settings/pro') } }
          : { label: copy.whatsPro, onClick: () => setTurned((n) => n + 1) }
      }
    >
      <div className="flex w-full flex-col items-center gap-2 px-5 pt-1">
        <ProMemberCard
          key={turned}
          className={cardFinishClass(rewards?.cosmetics.cardFinish)}
          flipLabel={p.flip}
          defaultFlipped={turned > 0}
          front={{
            mark: locale === 'ar' ? r.profile.trial : p.markTrial,
            name,
            tier: rewards?.tier?.key,
            tierLabel: rewards?.tier ? r.tierLabel(r.tiers[rewards.tier.key].name) : undefined,
            planLine: p.lineTrial,
            facts: [
              { label: p.memberSince, value: factDate(view.memberSince ?? user?.created_at) || '—' },
              { label: p.trialEnds, value: factDate(view.until) || '—' },
              { label: p.member, value: rewards?.memberNumber == null ? '—' : String(rewards.memberNumber).padStart(4, '0') },
            ],
          }}
          back={{ mark: p.includedMark, included: p.included(Math.max(PRO_PACK_BONUS, rewards?.packBonusPercent ?? 0)), billing: [copy.then, p.noCharge] }}
        />
        <p className="text-center text-xs text-[var(--color-brand-text-secondary)]">{copy.tap}</p>
        <p className="text-center text-xs text-[var(--color-brand-text-muted)] [text-wrap:pretty]">{copy.fine}</p>
      </div>
    </BrandedPopup>
  )
}
