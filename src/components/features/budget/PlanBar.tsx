'use client'

import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { PlanMode } from '@/lib/budget/planView.types'
import { useBudgetChromeCopy } from './useBudgetCopy'

export interface PlanBarProps {
  mode: PlanMode
  onModeChange: (mode: PlanMode) => void
}

/** Light touch `page-budget`: the Month | Plan switch across the full width. */
export function PlanBar({ mode, onModeChange }: PlanBarProps) {
  const c = useBudgetChromeCopy().planBar
  return (
    <SegmentedControl
      ariaLabel={c.modeLabel}
      value={mode}
      onChange={onModeChange}
      options={[
        { value: 'month', label: c.month },
        { value: 'plan', label: c.plan },
      ]}
    />
  )
}
