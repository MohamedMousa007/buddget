import { CalendarClock, House, Landmark, MessageSquare, PiggyBank, RotateCw, SlidersHorizontal, Target, Wallet, type LucideIcon } from 'lucide-react'
import type { TourStopId } from '@/lib/store/types'

/** One map for every Finish setup surface (Flow card, setup sheet): each tour stop's icon and the page it opens. */
export const TOUR_STOP_MAP: Record<TourStopId, { icon: LucideIcon; href: string }> = {
  flow: { icon: House, href: '/flow' },
  accounts: { icon: Wallet, href: '/accounts' },
  sms: { icon: MessageSquare, href: '/settings/sms' },
  income: { icon: CalendarClock, href: '/paydays' },
  subs: { icon: RotateCw, href: '/subscriptions' },
  savings: { icon: PiggyBank, href: '/wealth' },
  debts: { icon: Landmark, href: '/debts' },
  goals: { icon: Target, href: '/goals' },
  budget: { icon: SlidersHorizontal, href: '/budget-setup' },
}
