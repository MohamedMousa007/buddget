'use client'

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ComponentProps, type MutableRefObject, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useDragControls, useIsPresent, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useNumpadInset } from '@/lib/ui/numpadInset'
import { useScrollLock } from '@/lib/ui/scrollLock'
import { revealFocusedField } from '@/lib/ui/revealInScroller'
import { useIosMajor } from '@/lib/native/iosVersion'
import { iosAccessoryAllowance, isSheetKeyboardUp, isViewportShrunk, visualKeyboardInset } from '@/lib/ui/sheetKeyboard'
import { releaseSheetDrag } from '@/lib/ui/sheetDrag'
import { registerBackGuard } from '@/lib/navigation/backGuard'
import { useEscapeClose } from '@/hooks/useEscapeClose'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { useT } from '@/lib/i18n'

const OVERLAY_Z = 'z-[100]'

// Ghost-click guard: the tap that opens a modal fires its compatibility `click`
// after React has already mounted the full-screen backdrop, so the click lands
// on the backdrop and instantly closes the modal (BUD-50 FAB flicker). Ignore
// dismissal events landing within this window of the modal opening.
const OPEN_GRACE_MS = 400
/** A pull that does not close the sheet springs the panel back to rest (same spring as SwipeToDelete). */
const SNAP_BACK = { type: 'spring', stiffness: 500, damping: 40 } as const

/**
 * Id ModalShell generates for its dialog title, exposed to whichever header
 * component a sheet uses so `aria-labelledby` actually resolves. A sheet with
 * no title consumer simply leaves the id unmatched — same as before this
 * existed (nameless dialog), not a regression.
 */
const ModalTitleIdContext = createContext<string | undefined>(undefined)
export function useModalTitleId() {
  return useContext(ModalTitleIdContext)
}

type DismissGuard = () => boolean
export const DismissGuardContext = createContext<MutableRefObject<DismissGuard | null> | null>(null)

/**
 * Lets a sheet's content intercept every dismissal ModalShell routes (backdrop tap, swipe down,
 * Escape, Android back), not only its own close button. The guard returns true when it handled the
 * request (e.g. opened an unsaved-changes confirm) so the sheet stays open.
 */
export function useDismissGuard(guard: DismissGuard) {
  const slotRef = useContext(DismissGuardContext)
  const latest = useRef(guard)
  useEffect(() => {
    latest.current = guard
  })
  useEffect(() => {
    if (!slotRef) return
    slotRef.current = () => latest.current()
    return () => {
      slotRef.current = null
    }
  }, [slotRef])
}

/**
 * While AnimatePresence plays the exit animation the panel is still mounted with the handlers of its last
 * render. Inert + no pointer events stop a second tap on Save from re-running that stale submit.
 */
export function ExitInertPanel({ style, inert, ...rest }: ComponentProps<typeof motion.div>) {
  const present = useIsPresent()
  return <motion.div {...rest} inert={!present || !!inert} style={present ? style : { ...style, pointerEvents: 'none' }} />
}

export function ExitInertBackdrop({ style, ...rest }: ComponentProps<typeof motion.button>) {
  const present = useIsPresent()
  return <motion.button {...rest} inert={!present} style={present ? style : { ...style, pointerEvents: 'none' }} />
}

function wideStore(query: string) {
  return {
    subscribe: (cb: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    get: () => window.matchMedia(query).matches,
  }
}
const mdStore = wideStore('(min-width: 768px)')
const lgStore = wideStore('(min-width: 1024px)')
const coarseStore = wideStore('(pointer: coarse)')
const getWideServer = () => false

function isIPad(): boolean {
  return /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** Input types that raise a soft keyboard (or a bottom-anchored picker) on mobile. */
const TEXT_ENTRY_TYPES = new Set([
  'text', 'email', 'password', 'search', 'tel', 'url', 'number',
  'date', 'time', 'datetime-local', 'month', 'week',
])

/**
 * Whether this element is one the soft keyboard opens for.
 *
 * The focused element — not the viewport — is the cross-platform keyboard signal.
 * `visualViewport` shrinks on iOS and desktop web, but on Android the WebView itself is
 * resized, so the visual viewport matches the layout viewport and reports no inset at all.
 */
function isTextEntry(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  if (el.tagName === 'TEXTAREA') return true
  if (el.tagName !== 'INPUT') return false
  const input = el as HTMLInputElement
  return !input.readOnly && !input.disabled && TEXT_ENTRY_TYPES.has(input.type)
}

interface ModalShellProps {
  open: boolean
  onBackdropClick: () => void
  children: ReactNode
  /** Tailwind z-index classes for backdrop + panel (e.g. `z-[110]` for nested sheets). */
  zIndexClassName?: string
  /** Appended to the panel `className` (e.g. wider sheet). */
  panelClassName?: string
  /**
   * Bottom sheet: drag handle at top pulls down to dismiss; inner area scrolls
   * independently (mobile-friendly). On by default — every bottom sheet is
   * swipe-closable. Automatically disabled on desktop (centered fade).
   */
  dragToClose?: boolean
  /**
   * Adds the sheet's inner horizontal + bottom padding (`px-5 pb-5`). Set for
   * sheets whose content does NOT bring its own padding; leave off for forms
   * that already pad themselves so they aren't double-inset.
   */
  padContent?: boolean
  /**
   * The child manages its own scroll (pinned header + internal scrolling body,
   * e.g. ExpenseSheetForm). ModalShell then renders the child as a bounded flex
   * column WITHOUT its own scroll container, so there's no nested scroller.
   */
  scrollChild?: boolean
  /**
   * Wide-screen placement. `center` (default): centred card from tablet (md) up.
   * `corner`: bottom sheet until desktop (lg), then a popover anchored above the
   * bottom-end FAB; the backdrop turns into a light, non-blurring scrim there.
   */
  anchor?: 'center' | 'corner'
  /** Accessible name for a sheet whose content has no single title (multi-state flows). */
  ariaLabel?: string
  /**
   * Another sheet is stacked over this one (iOS stacked sheets): the panel scales back and dims, and stays inert
   * until the top sheet closes. Off by default.
   */
  behind?: boolean
  /**
   * This sheet opens over another open sheet whose scrim already dims the page: its own backdrop stays clear (it still
   * catches the tap that closes it), so the page is not dimmed twice. Off by default.
   */
  overSheet?: boolean
}

/**
 * Shared Framer Motion backdrop + sheet panel. Use for bottom/centered modals to avoid duplicating motion markup.
 */
export function ModalShell({
  open,
  onBackdropClick,
  children,
  zIndexClassName,
  panelClassName = '',
  dragToClose = true,
  padContent = false,
  scrollChild = false,
  anchor = 'center',
  ariaLabel,
  behind = false,
  overSheet = false,
}: ModalShellProps) {
  const dragControls = useDragControls()
  const zStack = zIndexClassName ?? OVERLAY_Z
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const t = useT()

  // Lock the background scroll while open so a touch-drag on the backdrop /
  // non-scrolling chrome can't scroll the page behind the sheet.
  useScrollLock(open)

  const openedAtRef = useRef(0)
  useEffect(() => {
    if (open) openedAtRef.current = performance.now()
  }, [open])
  const dismissGuard = useRef<DismissGuard | null>(null)
  const onBackRef = useRef(onBackdropClick)
  useEffect(() => { onBackRef.current = onBackdropClick })
  const openRef = useRef(open)
  useEffect(() => { openRef.current = open }, [open])
  /** False when the content's guard handled the request (e.g. opened an unsaved-changes confirm). */
  const requestDismiss = useCallback((): boolean => {
    if (dismissGuard.current?.()) return false
    onBackRef.current()
    return true
  }, [])
  const guardedDismiss = (): boolean => {
    if (performance.now() - openedAtRef.current < OPEN_GRACE_MS) return false
    return requestDismiss()
  }

  // Android hardware-back: the topmost open sheet consumes the press and closes
  // itself (LIFO), so back steps out one layer at a time instead of dismissing a
  // whole modal stack at once. Registered once per open using a ref for the cb.
  useEffect(() => {
    if (!open) return
    return registerBackGuard(() => { requestDismiss(); return true })
  }, [open, requestDismiss])

  // Keyboard Escape shares the same LIFO stack as Android back, so both dismiss
  // only the topmost layer — a nested sheet no longer closes the parent behind it.
  useEscapeClose(open, requestDismiss)

  useDialogFocus(open, panelRef)

  const corner = anchor === 'corner'
  const panelStaticClasses = cn(
    'fixed bottom-0 start-0 end-0 bg-[var(--color-brand-card)] rounded-t-3xl border-t border-[var(--color-brand-border)] max-h-[min(90dvh,var(--tour-sheet-max,90dvh))]',
    corner
      ? 'lg:bottom-24 lg:end-8 lg:start-auto lg:w-[360px] lg:rounded-2xl lg:border lg:max-h-[min(90dvh,640px)]'
      : 'md:bottom-auto md:top-1/2 md:start-1/2 md:end-auto md:-translate-x-1/2 md:-translate-y-1/2 md:w-[min(440px,calc(100vw-2rem))] md:rounded-2xl md:border md:max-h-[90dvh] rtl:md:translate-x-1/2',
  )
  const store = corner ? lgStore : mdStore
  const lgMotion = useSyncExternalStore(store.subscribe, store.get, getWideServer)

  // Keyboard avoidance for native + iOS Safari: when the soft keyboard rises,
  // shrink the panel so its content stays scrollable above the keyboard
  // instead of being clipped behind it.
  const [keyboardOffset, setKeyboardOffset] = useState(0)
  const iosMajor = useIosMajor()
  useEffect(() => {
    if (!open) return
    if (typeof window === 'undefined') return
    const vv = window.visualViewport
    if (!vv) return
    const update = () => {
      const inset = visualKeyboardInset(window.innerHeight, vv.height, vv.offsetTop)
      setKeyboardOffset(inset + iosAccessoryAllowance(inset, iosMajor, isIPad()))
      if (inset > 0 && panelRef.current) requestAnimationFrame(() => panelRef.current && revealFocusedField(panelRef.current))
    }
    // iOS does not always fire a visualViewport resize when focus moves between fields with different
    // keyboards (text to decimal pad) or when a field is focused while the sheet is still sliding in, which
    // left the panel with no inset (CTA under the keyboard). Re-measure once the keyboard has settled, and
    // bring the focused field into view above it.
    const timers: number[] = []
    const cancel = () => { timers.forEach(clearTimeout); timers.length = 0 }
    const settle = () => {
      cancel()
      for (const ms of [0, 120, 350, 700]) {
        timers.push(window.setTimeout(() => {
          update()
          const up = visualKeyboardInset(window.innerHeight, vv.height, vv.offsetTop) > 0
          if (up && panelRef.current) revealFocusedField(panelRef.current)
        }, ms))
      }
    }
    const panel = panelRef.current
    panel?.addEventListener('touchstart', cancel, { passive: true })
    panel?.addEventListener('wheel', cancel, { passive: true })
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    document.addEventListener('focusin', settle)
    document.addEventListener('focusout', settle)
    return () => {
      cancel()
      panel?.removeEventListener('touchstart', cancel)
      panel?.removeEventListener('wheel', cancel)
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      document.removeEventListener('focusin', settle)
      document.removeEventListener('focusout', settle)
    }
  }, [open, iosMajor])

  // Tracks whether a field the keyboard opens for currently holds focus. Deferred a frame
  // because `focusout` lands before the next `focusin`, and reading `document.activeElement`
  // in between sees <body> — moving between two inputs would flash the footer back in.
  const [textEntryFocused, setTextEntryFocused] = useState(false)
  useEffect(() => {
    let raf = 0
    const check = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setTextEntryFocused(open && isTextEntry(document.activeElement)))
    }
    check()
    if (!open) return () => cancelAnimationFrame(raf)
    document.addEventListener('focusin', check)
    document.addEventListener('focusout', check)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('focusin', check)
      document.removeEventListener('focusout', check)
    }
  }, [open])

  // Android resizes the WebView for the keyboard (adjustResize), so a shrunken window is the only reliable
  // "keyboard is really up" signal there. A focused field alone is not: back closes the keyboard but leaves
  // the focus, which used to strand the sheet with no CTA.
  const [viewportShrunk, setViewportShrunk] = useState(false)
  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    let baseH = window.innerHeight
    let baseW = window.innerWidth
    const update = () => {
      if (window.innerWidth !== baseW) { baseW = window.innerWidth; baseH = window.innerHeight }
      baseH = Math.max(baseH, window.innerHeight)
      setViewportShrunk(isViewportShrunk(baseH, window.innerHeight))
    }
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      setViewportShrunk(false)
    }
  }, [open])

  // Closing the sheet closes the keyboard with it, so the keyboard's resize never races the exit animation.
  useEffect(() => {
    if (open) return
    const el = document.activeElement
    if (el instanceof HTMLElement && panelRef.current?.contains(el) && isTextEntry(el)) el.blur()
  }, [open])

  const desktopFadePanel = lgMotion
  const reduceMotion = useReducedMotion()
  const settled = desktopFadePanel ? { opacity: 1, scale: 1 } : { y: 0 }
  const pushedBack = reduceMotion ? { ...settled, opacity: 0.55 } : { ...settled, scale: 0.94, opacity: 0.7 }

  // A focused field only means "soft keyboard up" on touch devices. With a mouse (a narrow desktop
  // window is still a bottom sheet below md) focusing an input must never remove the CTA.
  const touchPrimary = useSyncExternalStore(coarseStore.subscribe, coarseStore.get, getWideServer)

  // Lift the panel above the OS keyboard OR the glass NumberPad (same code path).
  const numpadInset = useNumpadInset()
  const bottomInset = Math.max(keyboardOffset, numpadInset)

  // Published to CSS (`data-keyboard-open`): pinned sheet footers (`.sheet-cta`) stay on screen above the
  // keyboard with a compact bottom padding (globals.css). They are never hidden, so a misread keyboard can
  // no longer strand a sheet without its CTA.
  const keyboardUp = isSheetKeyboardUp({ desktop: desktopFadePanel, bottomInset, textEntryFocused, touchPrimary, viewportShrunk })

  // Portal to <body> so the sheet's `position: fixed` always resolves against
  // the viewport — a CSS transform on any ancestor (a parent framer-drag panel,
  // an `-translate-y` wrapper) would otherwise trap it in that ancestor's box
  // and stacking context (the payment-preview overlap + narrow currency sheet).
  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <ExitInertBackdrop
            type="button"
            tabIndex={-1}
            aria-label={t.common.close}
            data-modal-backdrop
            data-modal-layer
            key="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={guardedDismiss}
            className={cn('fixed inset-0', overSheet ? 'bg-transparent' : corner ? 'bg-black/60 backdrop-blur-sm lg:bg-black/20 lg:backdrop-blur-none' : 'bg-black/60 backdrop-blur-sm', zStack)}
          />
          <ExitInertPanel
            ref={panelRef}
            data-modal-layer
            key="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={ariaLabel ? undefined : titleId}
            aria-label={ariaLabel}
            tabIndex={-1}
            data-keyboard-open={keyboardUp ? 'true' : undefined}
            initial={desktopFadePanel ? { opacity: 0, scale: 0.98 } : { y: '100%' }}
            animate={behind ? pushedBack : settled}
            exit={desktopFadePanel ? { opacity: 0, scale: 0.97 } : { y: '100%' }}
            transition={
              desktopFadePanel
                ? { duration: 0.22, ease: [0.32, 0.72, 0.34, 1] }
                : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }
            }
            drag={dragToClose && !desktopFadePanel ? 'y' : false}
            dragListener={false}
            dragControls={dragToClose ? dragControls : undefined}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={(_, info) => {
              if (!dragToClose) return
              releaseSheetDrag(
                { offsetY: info.offset.y, velocityY: info.velocity.y },
                {
                  requestClose: guardedDismiss,
                  isOpen: () => openRef.current,
                  snapBack: () => { if (panelRef.current) void animate(panelRef.current, { y: 0 }, SNAP_BACK) },
                  later: (fn, ms) => { window.setTimeout(fn, ms) },
                },
              )
            }}
            className={cn(
              panelStaticClasses,
              zStack,
              dragToClose ? 'flex flex-col overflow-hidden outline-none' : 'overflow-y-auto outline-none',
              'native-scroll',
              panelClassName
            )}
            inert={behind || undefined}
            aria-hidden={behind || undefined}
            style={{
              ...(bottomInset > 0 && !desktopFadePanel ? { paddingBottom: `${bottomInset}px` } : {}),
              ...(behind ? { transformOrigin: '50% 0%' } : {}),
            }}
          >
            <ModalTitleIdContext.Provider value={titleId}>
             <DismissGuardContext.Provider value={dismissGuard}>
              {dragToClose ? (
                <>
                  {/* Generous, misclick-safe grab strip (≥44px). Sole drag
                      initiator: it sits above all interactive content, so it can
                      never swallow a tap on a button/input. Hidden on desktop,
                      where the sheet is a centered fade with no drag. */}
                  <div
                    className={cn(
                      'flex shrink-0 items-center justify-center min-h-11 cursor-grab active:cursor-grabbing touch-none select-none',
                      corner ? 'lg:hidden' : 'md:hidden',
                    )}
                    onPointerDown={(e) => dragControls.start(e)}
                    role="presentation"
                    aria-hidden
                  >
                    <div className="h-1 w-9 rounded-full bg-[var(--color-brand-border-strong)]" />
                  </div>
                  <div
                    data-sheet-scroll={scrollChild ? undefined : ''}
                    className={cn(
                      'flex min-h-[9rem] flex-1 flex-col',
                      !scrollChild && 'overflow-y-auto overscroll-y-contain touch-pan-y',
                      corner ? 'lg:pt-4' : 'md:pt-4',
                      padContent && 'px-5 pb-5',
                    )}
                  >
                    {children}
                  </div>
                </>
              ) : (
                children
              )}
             </DismissGuardContext.Provider>
            </ModalTitleIdContext.Provider>
          </ExitInertPanel>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}
