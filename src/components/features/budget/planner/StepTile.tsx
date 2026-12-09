'use client'

import { CalendarDays, CreditCard, House, Landmark, Layers, ShieldCheck, ShoppingBasket, Sprout, Target, Wallet, type LucideIcon } from 'lucide-react'
import { STEP_CAT } from '@/lib/planner/review/steps'
import { TintedTile } from '../TintedTile'

const ICON: Record<string, LucideIcon> = {
  needs: House, known: CalendarDays, owed: Landmark, living: ShoppingBasket, catchup: CalendarDays, starter: ShieldCheck, costly: CreditCard,
  reserve: ShieldCheck, goals: Target, longterm: Sprout, held: Layers, free: Wallet,
}

/** A step's glyph, for a row that draws its own tile. */
export function StepIcon({ tier }: { tier: string }) {
  const Icon = ICON[tier] ?? Layers
  return <Icon />
}

/** A step's tinted tile: its icon on its colour slot (`--color-cat-N`). */
export function StepTile({ tier, size = 36 }: { tier: string; size?: 36 | 44 | 52 }) {
  return <TintedTile cat={STEP_CAT[tier] ?? 1} size={size}><StepIcon tier={tier} /></TintedTile>
}
