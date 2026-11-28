import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface PageGridProps {
  primary: ReactNode
  /** Rail shown after `primary` on phone/tablet and beside it from lg. Omit for a single centred column. */
  secondary?: ReactNode
  /** Phone only: show the rail before `primary` (a rail that sits above the main column on phone). */
  railFirst?: boolean
  /** Without `secondary`, fill the wide column instead of the narrow one. */
  wide?: boolean
  /** Keep the phone order on desktop too: `secondary` stacks under `primary` in one centred `--page-max` column. */
  stack?: boolean
  /**
   * From the `rail` breakpoint (1100px): `primary` (hero included) and `secondary` side by side, top-aligned, capped at
   * `--page-max-dash` and centred. Below it `secondary` is hidden and the page is the layout it has without this flag, so
   * anything the rail moves must also sit in `primary` behind `rail:hidden`. From the breakpoint `primary` is a `@container` for its two-up grids.
   */
  dashboard?: boolean
  className?: string
}

/** Hairline colour shared by every desktop structure line. */
export const PAGE_HAIRLINE = 'border-[var(--color-hairline)]'

/** Body shell from lg: capped column, 24px gutters. BODY_PT is the one shared gap under the hero band. */
const SHELL = 'mx-auto w-full max-w-[var(--page-max)] lg:max-w-[var(--page-max-wide)] lg:px-6'
const BODY_PT = 'lg:pt-[var(--page-body-pt)]'
/** `dashboard` from 1100px: main column + 22rem rail, top-aligned, capped at 1440px. */
const DASH = 'rail:grid rail:max-w-[var(--page-max-dash)] rail:grid-cols-[minmax(0,1fr)_22rem] rail:items-start rail:gap-x-6'

/**
 * Page body below the hero band. Single column below lg (primary first, then secondary: the
 * phone order). From lg a hairline closes the hero band, primary fills and `secondary` is a
 * 22rem sticky rail split off by a vertical hairline; both start at the same y. Without
 * `secondary` (or with `stack`), one column centred at `--page-max`. Phone spacing stays with the children.
 */
export function PageGrid({ primary, secondary, railFirst, wide, stack, dashboard, className }: PageGridProps) {
  const dash = dashboard && secondary
  if (!secondary || stack || dash) {
    return (
      <div className={cn('w-full', !stack && 'lg:border-t', PAGE_HAIRLINE)}>
        <div className={cn(SHELL, BODY_PT, wide && !stack ? 'max-w-[var(--page-max)] lg:max-w-[var(--page-max-wide)]' : 'max-w-[var(--page-max)] lg:max-w-[var(--page-max)]', stack && 'flex flex-col gap-y-4', dash && DASH, className)}>
          {railFirst && secondary && !dash ? <div className="min-w-0">{secondary}</div> : null}
          <div className={cn('min-w-0', dash && 'rail:@container')}>{primary}</div>
          {dash ? <aside className="hidden min-w-0 rail:block">{secondary}</aside> : null}
          {!railFirst && secondary && !dash ? <div className="min-w-0">{secondary}</div> : null}
        </div>
      </div>
    )
  }
  return (
    <div className={cn('w-full lg:border-t', PAGE_HAIRLINE)}>
      <div
        className={cn(
          SHELL,
          'grid grid-cols-1 gap-y-4 lg:grid-cols-[minmax(0,1fr)_calc(22rem+1.5rem+1px)]',
          className,
        )}
      >
        <div className={cn('min-w-0 lg:pe-6', BODY_PT)}>{primary}</div>
        <aside className={cn('min-w-0 lg:border-s lg:ps-6', railFirst && 'max-lg:order-first', BODY_PT, PAGE_HAIRLINE)}>
          <div className="lg:sticky lg:top-[calc(var(--app-header-h-lg)+var(--page-body-pt))]">{secondary}</div>
        </aside>
      </div>
    </div>
  )
}
