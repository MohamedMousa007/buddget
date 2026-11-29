'use client'

import { Children, isValidElement, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'
import { useModalTitleId } from '@/components/modals/ModalShell'
import { IconButton } from '@/components/ui/IconButton'

/**
 * Titles are 15px/700, as the approved light-touch screens render them (the mockup frame sets every sheet h2 to 15px).
 * `size="compact"` is the title for sheets whose names are long or user-typed (a subscription, a goal): it wraps to
 * two lines at most, keeps the full name on the element, and follows the text's own direction. The default is unchanged.
 */
function Title({ children, size = 'default' }: { children: ReactNode; size?: 'default' | 'compact' }) {
  const id = useModalTitleId()
  if (size === 'compact') {
    return (
      <h2 id={id} dir="auto" title={typeof children === 'string' ? children : undefined} className="line-clamp-2 break-words text-[0.9375rem] font-bold leading-snug text-[var(--color-brand-text-primary)]">
        {children}
      </h2>
    )
  }
  return <h2 id={id} className="break-words text-[0.9375rem] font-bold leading-snug text-[var(--color-brand-text-primary)]">{children}</h2>
}

/**
 * The title of a decision dialog (a confirm, a permission ask, a celebration, an instruction card): centred 15px/700 (light touch),
 * no close, because its explicit action (Cancel, Not now, Done) IS the dismissal and a second dismiss path would
 * diverge from it. Wired to the dialog's name like `Title`, so it is never left unnamed.
 */
function DialogTitle({ children, align = 'center' }: { children: ReactNode; align?: 'center' | 'start' }) {
  return (
    <h2 id={useModalTitleId()} className={cn('break-words text-[0.9375rem] font-bold leading-snug text-[var(--color-brand-text-primary)]', align === 'center' && 'text-center')}>
      {children}
    </h2>
  )
}

function Subtitle({ children }: { children: ReactNode }) {
  return <p className="mt-0.5 text-[0.8125rem] text-[var(--color-brand-text-secondary)]">{children}</p>
}

/** Slot rendered next to the close button (e.g. a "Today" date chip). */
function Extra({ children }: { children: ReactNode }) {
  return <>{children}</>
}

/** A header icon action beside the close (delete, settings, more): the same 32px circle as the close. */
function Action({ icon, label, onClick, tone = 'default' }: { icon: ReactNode; label: string; onClick: () => void; tone?: 'default' | 'danger' }) {
  return (
    <IconButton onClick={onClick} aria-label={label} variant={tone === 'danger' ? 'sheetActionDanger' : 'sheetAction'}>
      {icon}
    </IconButton>
  )
}

interface V3HeaderProps {
  onClose: () => void
  children: ReactNode
  /** Control rendered before the title (e.g. a back button). */
  leading?: ReactNode
  /** Icon actions before the close, usually `V3SheetHeader.Action`s. */
  actions?: ReactNode
}

interface TitledHeaderProps {
  /** Shorthand for a sheet inside an already padded container: same look, no horizontal inset. */
  title: string
  subtitle?: ReactNode
  onClose: () => void
  /** Control rendered before the title (e.g. a back button). */
  leading?: ReactNode
  /** Rendered next to the close (a status badge, a date chip). */
  extra?: ReactNode
  /** `compact` for long or user-typed titles. */
  titleSize?: 'default' | 'compact'
  /** Icon actions before the close, usually `V3SheetHeader.Action`s. */
  actions?: ReactNode
}

export type SheetHeaderProps = V3HeaderProps | TitledHeaderProps

/**
 * A flush header can be the first thing in a scrolling sheet, which clips the part of an icon button's 44px hit area
 * that reaches above it. So the area hangs from the button's top instead, and sits over whatever follows.
 */
const FLUSH_HIT = 'relative z-10 [&_[data-slot=icon-button]]:after:top-0 [&_[data-slot=icon-button]]:after:translate-y-0'

function Header({ onClose, children, leading, actions, flush }: { onClose: () => void; children: ReactNode; leading?: ReactNode; actions?: ReactNode; flush?: boolean }) {
  const t = useT()
  const kids = Children.toArray(children)
  const extra = kids.find((c) => isValidElement(c) && c.type === Extra)
  const hasSubtitle = kids.some((c) => isValidElement(c) && c.type === Subtitle)
  const rest = kids.filter((c) => c !== extra)

  return (
    <div className={cn('flex justify-between gap-3 pb-2', hasSubtitle ? 'items-start' : 'items-center', flush ? FLUSH_HIT : 'px-5 pt-3', hasSubtitle && !flush && 'pb-1')}>
      {leading}
      <div className="min-w-0 flex-1">{rest}</div>
      <div className="flex shrink-0 items-center gap-3">
        {extra}
        {actions}
        <IconButton
          onClick={onClose}
          aria-label={t.common.close}
          variant="sheetAction"
          className="shrink-0"
        >
          <X size={16} />
        </IconButton>
      </div>
    </div>
  )
}

/** The one sheet header: compound `Title`/`Subtitle`/`Extra` children, or the `title` shorthand for padded containers. */
function V3SheetHeaderBase(props: SheetHeaderProps) {
  if ('title' in props) {
    return (
      <Header onClose={props.onClose} leading={props.leading} actions={props.actions} flush>
        <Title size={props.titleSize}>{props.title}</Title>
        {props.subtitle ? <Subtitle>{props.subtitle}</Subtitle> : null}
        {props.extra ? <Extra>{props.extra}</Extra> : null}
      </Header>
    )
  }
  return <Header onClose={props.onClose} leading={props.leading} actions={props.actions}>{props.children}</Header>
}

export const V3SheetHeader = Object.assign(V3SheetHeaderBase, { Title, DialogTitle, Subtitle, Extra, Action })
