'use client'

import { useCallback, useEffect, useState } from 'react'
import { useForegroundPoll } from '@/hooks/useForegroundPoll'
import { adminFetch } from './adminClient'
import { Pill } from './ui/Pill'

const POLL_MS = 60_000

/** Open to-dos that are mine or unclaimed, next to Inbox; red while any is overdue. Same pattern as SupportDeskBadge. */
export function InboxBadge() {
  const [c, setC] = useState<{ mine: number; unclaimed: number; overdue: number } | null>(null)
  const load = useCallback(() => {
    adminFetch<{ mine: number; unclaimed: number; overdue: number }>('/api/admin/inbox/count').then(setC, () => undefined)
  }, [])
  useEffect(load, [load])
  useForegroundPoll(load, POLL_MS, true)
  const n = (c?.mine ?? 0) + (c?.unclaimed ?? 0)
  if (!n) return null
  return (
    <span className="ms-auto" aria-label={`${n} to-dos${c?.overdue ? `, ${c.overdue} overdue` : ''}`}>
      <Pill tone={c?.overdue ? 'bad' : 'neutral'}>{n}</Pill>
    </span>
  )
}
