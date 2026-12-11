'use client'

import { useMemo } from 'react'
import { addDays, format, subMonths } from 'date-fns'
import { SubscriptionGroups } from '@/components/features/subscriptions/SubscriptionGroups'
import { SubscriptionsHero } from '@/components/features/subscriptions/SubscriptionsHero'
import { PageHero } from '@/components/layout/PageHero'
import { Badge } from '@/components/ui/badge'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useT } from '@/lib/i18n'
import { useTourCopy } from '@/lib/i18n/tourCopy'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { Currency, Subscription } from '@/lib/store/types'
import { heroNumbers } from '@/lib/subscriptions/subscriptionForecast'
import { buildHomeLists, buildRow, type Segment } from '@/lib/subscriptions/subscriptionRows'

const none = () => {}

/** The v5 example (Vodafone Home 270, Spotify 79, Shahid VIP 99), due a few days from today, in the user's own currency. */
function exampleSubs(base: Currency, today: Date): Subscription[] {
  const sub = (key: string, name: string, amount: number, inDays: number): Subscription => {
    const due = addDays(today, inDays)
    return {
      id: `tour-example-${key}`, name, brandKey: key, planName: null, planId: null, catalogRegion: null, pendingPlanId: null, pendingAmount: null,
      amount, currency: base, billingCycle: 'monthly', billingDay: due.getDate(), startDate: format(subMonths(due, 1), 'yyyy-MM-dd'),
      nextBillingDate: format(due, 'yyyy-MM-dd'), paymentMethodId: null, expenseCategory: 'Subscriptions', linkedRecurringExpenseId: null,
      status: 'active', notes: null, createdAt: today.toISOString(), cancelledAt: null,
    }
  }
  return [sub('vodafone_eg', 'Vodafone Home', 270, 2), sub('spotify', 'Spotify', 79, 9), sub('shahid_vip', 'Shahid VIP', 99, 12)]
}

/** Subscriptions as it looks with a few in it: the real hero and list on fake plans, marked Example. Inert. */
export function SubscriptionsExample() {
  const ui = useT().subscriptions.ui
  const copy = useTourCopy()
  const base = useFinanceStore((s) => s.settings.baseCurrency)
  const { hero, groups } = useMemo(() => {
    const today = new Date()
    const subs = exampleSubs(base, today)
    const rows = subs.map((s) => buildRow(s, [], today, base, {}))
    return { hero: heroNumbers(subs, [], today, base, {}), groups: buildHomeLists('upcoming', rows, (r) => r.amount, today).groups }
  }, [base])

  return (
    <div inert>
      <PageHero inset>
        <div className="relative">
          <SubscriptionsHero hero={hero} base={base} loading={false} />
          <Badge tone="onBrand" size="sm" bordered={false} className="absolute end-[18px] top-2.5 text-[var(--flow-band-fg)]">{copy.accountsArrive.example}</Badge>
        </div>
      </PageHero>
      <div className="flex min-w-0 flex-col gap-3.5 px-4 pb-4 pt-4 lg:px-0">
        <SegmentedControl<Segment>
          ariaLabel={ui.segments.label}
          value="upcoming"
          onChange={none}
          options={[
            { value: 'upcoming', label: ui.segments.upcoming },
            { value: 'all', label: ui.segments.all },
            { value: 'ended', label: ui.segments.ended },
          ]}
        />
        <SubscriptionGroups groups={groups} onOpen={none} onAdd={none} />
      </div>
    </div>
  )
}
