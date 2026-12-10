'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BuddgyIcon, type BuddgyMood } from '@/components/ai/BuddgyIcon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { BAR_GAP, bubblePlacement, sheetMaxHeight, type BubbleMode, type HoleBox } from './geometry'

export interface TourAction {
  label: string
  onClick: () => void
}

export interface TourBubbleProps {
  title: string
  text?: string
  mood?: BuddgyMood
  /** One primary action at most. */
  primary?: TourAction
  /** One ghost action at most. */
  ghost?: TourAction
  /** Not needed with `mode="inline"`. */
  hole?: HoleBox | null
  sheetTop?: number | null
  vh?: number
  /** `inline` sits in the page flow (no fixed position, no placement); the rest place it over the page. */
  mode?: BubbleMode | 'inline'
}

/** Shrinks the bubble to its longest wrapped line, so a short line gives a short bubble; undone if any line would rewrap. */
function hug(bub: HTMLElement) {
  bub.style.width = ''
  const before = bub.offsetHeight
  const lines: { l: number; r: number; t: number; b: number }[] = []
  const add = (r: DOMRect) => {
    if (!r.width) return
    const line = lines.find((x) => r.top < x.b - 2 && r.bottom > x.t + 2)
    if (line) Object.assign(line, { l: Math.min(line.l, r.left), r: Math.max(line.r, r.right), t: Math.min(line.t, r.top), b: Math.max(line.b, r.bottom) })
    else lines.push({ l: r.left, r: r.right, t: r.top, b: r.bottom })
  }
  const walker = document.createTreeWalker(bub, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent?.trim()) continue
    range.selectNodeContents(n)
    Array.from(range.getClientRects()).forEach(add)
  }
  bub.querySelectorAll('button, svg').forEach((e) => add(e.getBoundingClientRect()))
  if (!lines.length) return
  const cs = getComputedStyle(bub)
  const scale = bub.getBoundingClientRect().width / bub.offsetWidth || 1
  const widest = Math.max(...lines.map((x) => x.r - x.l)) / scale
  bub.style.width = `${Math.ceil(widest + bub.offsetWidth - bub.clientWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 1)}px`
  if (bub.offsetHeight > before + 1) bub.style.width = ''
}

/** Buddgy speaking: the avatar beside a content-width bubble, placed beside its target and never over it. */
export function TourBubble({ title, text, mood = 'awake', primary, ghost, hole = null, sheetTop = null, vh = 0, mode = 'auto' }: TourBubbleProps) {
  const inline = mode === 'inline'
  const wrapRef = useRef<HTMLDivElement>(null)
  const bubRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  const [barBottom, setBarBottom] = useState(0)

  useLayoutEffect(() => {
    if (bubRef.current) hug(bubRef.current)
  }, [title, text, primary?.label, ghost?.label, vh])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const bar = document.querySelector<HTMLElement>('.tour-bar')
    const ro = new ResizeObserver(() => {
      setHeight(wrap.offsetHeight)
      setBarBottom(bar ? bar.getBoundingClientRect().bottom : 0)
    })
    ro.observe(wrap)
    if (bar) ro.observe(bar)
    return () => ro.disconnect()
  }, [])

  const sheetAnchored = mode === 'auto' && sheetTop !== null
  useEffect(() => {
    const root = document.documentElement
    const applied = parseFloat(root.style.getPropertyValue('--tour-sheet-max')) || null
    const max = sheetAnchored ? sheetMaxHeight({ vh, barBottom, bubbleHeight: height, sheetTop, applied }) : null
    if (max === null) root.style.removeProperty('--tour-sheet-max')
    else root.style.setProperty('--tour-sheet-max', `${max}px`)
  }, [sheetAnchored, vh, barBottom, height, sheetTop])
  useEffect(
    () => () => {
      document.documentElement.style.removeProperty('--tour-sheet-max')
    },
    [],
  )

  const place = inline ? null : bubblePlacement({ mode: mode as BubbleMode, hole, sheetTop, vh, bubbleHeight: height, minTop: barBottom ? barBottom + BAR_GAP : 0 })
  const above = place ? place.side !== 'below' : false

  return (
    <div
      ref={wrapRef}
      role="status"
      {...(place ? { 'data-tour-layer': '', 'data-side': place.side } : { 'data-inline': '' })}
      className={cn('flex gap-2', place ? cn('tour-say fixed start-3 end-3', above ? 'items-end' : 'items-start') : 'items-start')}
      style={
        !place
          ? undefined
          : place.side === 'mid'
            ? { top: '50%', transform: 'translateY(-50%)' }
            : place.top !== undefined
              ? { top: place.top }
              : { bottom: place.rest ? `calc(${place.bottom}px + env(safe-area-inset-bottom, 0px))` : place.bottom }
      }
    >
      <BuddgyIcon mood={mood} size={40} filled alive className="shrink-0 text-[var(--color-brand-text-primary)]" />
      <div
        ref={bubRef}
        className={cn(
          'min-w-0 max-w-full flex-[0_1_auto] rounded-[20px] border border-[var(--color-brand-border)] bg-[var(--color-brand-card)] px-3.5 pt-3 pb-3.5 text-[var(--color-brand-text-primary)] shadow-[var(--shadow-md)] dark:border-[var(--color-brand-border-strong)] dark:bg-[var(--color-brand-elevated)]',
          above ? 'rounded-es-md' : 'rounded-ss-md',
        )}
      >
        <p className="text-[1.03125rem] font-semibold leading-[1.3] tracking-[-0.012em]">{title}</p>
        {text ? <p className="mt-1 text-sm leading-[1.45] text-[var(--color-brand-text-secondary)]">{text}</p> : null}
        {primary || ghost ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {primary ? (
              <Button size="touch" className="rounded-full" onClick={primary.onClick}>
                {primary.label}
              </Button>
            ) : null}
            {ghost ? (
              <Button variant="ghost" size="touch" className="rounded-full" onClick={ghost.onClick}>
                {ghost.label}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
