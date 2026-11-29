'use client'

import { useLayoutEffect, useMemo } from 'react'
import { Landmark } from 'lucide-react'
import { PendingRow } from '@/components/ui/PendingRow'
import { useDetectedAccounts } from '@/hooks/useDetectedAccounts'
import { keysForSlot, usePendingSeating, type PendingSlot } from '@/lib/alerts/pendingSeating'
import { useT } from '@/lib/i18n'
import { usePendingSmsStore } from '@/lib/store/usePendingSmsStore'
import { MergePromptRows, mergeRowKey, useMergePrompts } from './MergePromptRows'
import { TopUpPendingRows, topUpRowKey } from './TopUpSheet'

const FOUND_KEY = 'found'

/**
 * Every pending row on Accounts (held top-ups, merge prompts, accounts found), in one order. The `top` slot seats the
 * rows present at first paint; rows that arrive later render in the `late` slot below the lists (pendingSeating), so
 * nothing already on screen moves. Mount `top` above the lists and `late` below them; each row shows in one of the two.
 */
export function AccountsPendingRows({ slot, onFound }: { slot: PendingSlot; onFound: () => void }) {
  const all = useT()
  const topUps = usePendingSmsStore((s) => s.topUps)
  const merges = useMergePrompts()
  const found = useDetectedAccounts().length
  const keys = useMemo(
    () => [...topUps.map((h) => topUpRowKey(h.id)), ...merges.map(({ p }) => mergeRowKey(p.id)), ...(found > 0 ? [FOUND_KEY] : [])],
    [topUps, merges, found],
  )
  const seated = usePendingSeating((s) => s.seated)
  const seat = usePendingSeating((s) => s.seat)
  const clear = usePendingSeating((s) => s.clear)
  // Before the first paint, so the rows that exist now never jump to the other slot.
  /* eslint-disable-next-line react-hooks/exhaustive-deps -- seats once per visit: what was there when the page appeared */
  useLayoutEffect(() => { if (slot === 'top') { seat(keys); return clear } }, [slot])
  const only = useMemo(() => new Set(keysForSlot(keys, seated, slot)), [keys, seated, slot])
  if (slot === 'late' && seated === null) return null
  return (
    <>
      <TopUpPendingRows only={only} />
      <MergePromptRows only={only} />
      {only.has(FOUND_KEY) ? (
        <PendingRow tone="teal" icon={Landmark} title={all.notifications.accountsLabel(found)} subtitle={all.notifications.accountsHint} onPress={onFound} />
      ) : null}
    </>
  )
}
