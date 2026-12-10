'use client'

import { useEffect, useRef, useState } from 'react'
import { accountTitle, moneyFlex } from '@/components/features/accounts/accountDisplay'
import { PillButton } from '@/components/ui/PillButton'
import { isSetUpAccount } from '@/lib/accounts/kinds'
import { useAccounts } from '@/lib/accounts/useAccounts'
import { useTourCopy, type TourCopy } from '@/lib/i18n/tourCopy'
import { navigate } from '@/lib/navigation/navigate'
import { lockBack } from '@/lib/navigation/navLock'
import { useNavPath } from '@/lib/navigation/navStore'
import { accountsBeat } from '@/lib/onboarding/accountsBeat'
import { nextTourStop } from '@/lib/onboarding/tour'
import { useTourSession } from '@/lib/onboarding/tourSession'
import { useFinanceStore } from '@/lib/store/useFinanceStore'
import type { PaymentMethod } from '@/lib/store/types'
import { holeBox } from './geometry'
import { TourBubble, type TourBubbleProps } from './TourBubble'
import { TourSpotlight } from './TourSpotlight'
import { usePresentTarget } from './usePresentTarget'
import { useTourLayout, type TourLayout } from './useTourLayout'

const ACCOUNTS = '/accounts'
/** The empty state's Bank account row; with a card already saved the page is no longer empty, so its Add account. */
const ADD_IDS = ['accounts-bank', 'accounts-add'] as const
/** The add-account flow's sheets, topmost first, each with its one line. */
const SHEETS: readonly [string, keyof TourCopy['accountsSheet']][] = [
  ['provider-picker', 'provider'],
  ['add-account-card', 'card'],
  ['add-account-account', 'account'],
]
const SHEET_IDS = SHEETS.map(([id]) => id)
const SAVED_PILL_MS = 1600

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Data appears: the list the new account landed in pops once. */
function pop(method: PaymentMethod) {
  if (reduceMotion()) return
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-tour-target="${method.type === 'wallet' ? 'accounts-wallets' : 'accounts-banks'}"]`)
    if (!el) return
    el.classList.add('tour-pop')
    el.addEventListener('animationend', () => el.classList.remove('tour-pop'), { once: true })
  })
}

/**
 * The Accounts stop: the tab, the page with example data, the real empty state with the ring on Bank account, the real
 * add-account sheets untouched (one line above each), then the saved account. "Add more" is free practice inside
 * Accounts with the other tabs locked. `quiet` keeps its state but draws nothing (the pause question is showing).
 */
export function AccountsStop({ quiet }: { quiet: boolean }) {
  const copy = useTourCopy()
  const path = useNavPath()
  const arrived = useTourSession((s) => s.accountsArrived)
  const free = useTourSession((s) => s.accountsFree)
  const setAccounts = useTourSession((s) => s.setAccounts)
  const setExample = useTourSession((s) => s.setAccountsExample)
  const setNavLock = useTourSession((s) => s.setNavLock)
  const newest = useFinanceStore((s) => s.paymentMethods.filter(isSetUpAccount).at(-1))
  const sheetAt = usePresentTarget(SHEET_IDS)
  const addAt = usePresentTarget(ADD_IDS)
  const [sheetTop, setSheetTop] = useState<number | null>(null)
  const beat = accountsBeat({ onAccounts: path === ACCOUNTS, arrived, free, hasAccount: !!newest, sheetOpen: sheetTop !== null || sheetAt !== null })
  const layout = useTourLayout(beat === 'go' ? 'accounts' : beat === 'do' ? addAt : null)
  if (layout && layout.sheetTop !== sheetTop) setSheetTop(layout.sheetTop)
  const hole = layout?.target ? holeBox(layout.target, 6, layout.vw, layout.vh) : null

  const backToGuide = () => {
    setAccounts({ accountsArrived: false, accountsFree: false })
    nextTourStop()
  }
  const backRef = useRef(backToGuide)
  useEffect(() => {
    backRef.current = backToGuide
  })

  useEffect(() => {
    setExample(beat === 'arrive')
    return () => setExample(false)
  }, [beat, setExample])

  useEffect(() => {
    if (beat !== 'free') return
    setNavLock(ACCOUNTS)
    const off = lockBack(() => backRef.current())
    return () => {
      off()
      setNavLock(null)
    }
  }, [beat, setNavLock])

  const prevBeat = useRef(beat)
  useEffect(() => {
    if (beat === 'see' && prevBeat.current === 'sheet' && newest) pop(newest)
    prevBeat.current = beat
  }, [beat, newest])

  if (quiet) return null
  if (beat === 'free') {
    if (sheetTop !== null || sheetAt !== null) return null
    return (
      <div className="tour-pill pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px)+12px)] flex justify-center lg:bottom-6">
        <PillButton className="pointer-events-auto h-11 px-4 font-semibold shadow-[var(--shadow-md)]" onClick={backToGuide}>{copy.backToGuide}</PillButton>
      </div>
    )
  }
  if (!layout) return null
  if (beat === 'see' && newest) {
    return (
      <>
        <TourSpotlight hole={null} sheetOpen={layout.sheetOpen} />
        <SeeBubble method={newest} layout={layout} onNext={backToGuide} onMore={() => setAccounts({ accountsFree: true })} />
      </>
    )
  }

  const bubble = ((): Omit<TourBubbleProps, 'hole' | 'sheetTop' | 'vh'> | null => {
    if (beat === 'go') return { ...copy.accountsGo, primary: { label: copy.accountsGo.cta, onClick: () => navigate(ACCOUNTS) } }
    if (beat === 'arrive') return { ...copy.accountsArrive, mode: 'fixed' as const, primary: { label: copy.accountsArrive.cta, onClick: () => setAccounts({ accountsArrived: true }) } }
    if (beat === 'do') {
      if (!addAt) return null
      const press = () => {
        const el = document.querySelector<HTMLElement>(`[data-tour-target="${addAt}"]`)
        ;(el?.matches('button') ? el : el?.querySelector('button'))?.click()
      }
      return { title: copy.accountsDo.title, text: addAt === 'accounts-bank' ? copy.accountsDo.text : undefined, primary: { label: copy.accountsDo.cta, onClick: press } }
    }
    const line = SHEETS.find(([id]) => id === sheetAt)?.[1]
    return line ? { title: copy.accountsSheet[line] } : null
  })()
  if (!bubble) return null

  return (
    <>
      <TourSpotlight hole={hole} dim={beat !== 'arrive'} sheetOpen={layout.sheetOpen} />
      <TourBubble {...bubble} hole={hole} sheetTop={layout.sheetTop} vh={layout.vh} />
    </>
  )
}

/** "CIB is in: 44,199 EGP." Buddgy plays done, then happy. */
function SeeBubble({ method, layout, onNext, onMore }: { method: PaymentMethod; layout: TourLayout; onNext: () => void; onMore: () => void }) {
  const copy = useTourCopy().accountsSee
  const next = useTourCopy().next
  const view = useAccounts().accounts.find((a) => a.method.id === method.id)
  const [happy, setHappy] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setHappy(true), SAVED_PILL_MS)
    return () => clearTimeout(t)
  }, [])
  const cur = String(method.currency)
  const money = view?.balance ? copy.money(moneyFlex(view.balance.balance, cur), cur) : null
  return (
    <TourBubble
      title={copy.title(accountTitle(method), money)}
      text={copy.text}
      mood={happy ? 'happy' : 'done'}
      primary={{ label: next, onClick: onNext }}
      ghost={{ label: copy.more, onClick: onMore }}
      hole={null}
      sheetTop={layout.sheetTop}
      vh={layout.vh}
      mode="fixed"
    />
  )
}
