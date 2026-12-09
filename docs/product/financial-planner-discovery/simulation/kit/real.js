// The app's class strings, per hook. The screens write short hook classes (so smoke.mjs reads and checks them fast);
// realize() swaps each hook for the class string of the real component it reproduces, read from origin/main and
// resolved the way cn()/tailwind-merge resolves it. Every entry names its source. app.js paints realize(renderPhone())
// so the page's DOM carries the components' own classes, styled by kit/app.css (the app's compiled CSS).
// A few hooks stay on the element as well (KEEP): app.js and the frame glue in styles.css find elements by them.

const V = (x) => `var(--color-brand-${x})`
const C = (x) => `[var(--color-brand-${x})]`
// src/lib/ui/hitArea.ts
const HIT = "relative after:absolute after:left-1/2 after:top-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:min-h-[44px] after:min-w-[44px] after:content-['']"
// ui/buttonVariants.ts: base (rounded-lg and text-sm dropped where a size overrides them), variants, sizes.
const B0 = 'group/button inline-flex shrink-0 items-center justify-center border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0'
const BV = {
  primary: `bg-primary text-primary-foreground [a]:hover:bg-primary/80 disabled:bg-${C('elevated')} disabled:text-${C('text-muted')} disabled:opacity-100`,
  outline: 'border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
  ghost: 'hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50',
  link: 'text-primary underline-offset-4 hover:underline',
  onBand: 'border-[var(--flow-band-mix)] bg-[var(--flow-band-mix)] text-[var(--flow-band-fg)] hover:bg-[color-mix(in_oklab,var(--flow-band-fg)_30%,transparent)]',
}
const BS = {
  touch: "h-11 gap-2 rounded-xl px-4 text-[0.9375rem] [&_svg:not([class*='size-'])]:size-[18px]",
  ctaBlock: "h-12 w-full gap-2 rounded-xl px-5 text-[0.9375rem] [&_svg:not([class*='size-'])]:size-[18px]",
  sm: `${HIT} h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5`,
}
const button = (v, s, extra = '') => `${B0} ${BS[s]} ${BV[v]} ${extra}`.trim()
// ui/IconButton.tsx (variant outlined, md; sheetAction = tinted sm round, V3SheetHeader's close)
const IB0 = `relative inline-flex shrink-0 items-center justify-center bg-clip-padding border transition-colors outline-none select-none ${HIT.replace('relative ', '')} focus-visible:ring-3 focus-visible:ring-${C('focus')} focus-visible:border-${C('focus')} disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:relative [&_svg]:z-[1]`
const ICONBTN = `${IB0} size-11 [&_svg:not([class*='size-'])]:size-5 rounded-xl border-${C('border')} bg-${C('card')} text-${C('text-primary')} hover:bg-${C('elevated')}`
const SHEET_X = `${IB0} border-transparent bg-${C('elevated')} text-${C('text-primary')} hover:bg-${C('sunken')} size-8 [&_svg:not([class*='size-'])]:size-4 rounded-full shrink-0`
// ui/card.tsx
const CARD = (pad = 'p-4', extra = '') => `border bg-clip-padding transition-colors border-${C('border')} bg-${C('card')} ${pad} rounded-2xl ${extra}`.trim()
const DIVIDE = `divide-y divide-${C('border')}`
// ui/microLabelStyle.ts
const MICRO = `font-semibold text-[0.625rem] tracking-[.08em] uppercase text-${C('text-muted')}`
// ui/badge.tsx (size sm) and its tones
const BADGE = 'group/badge [unicode-bidi:plaintext] inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent whitespace-nowrap transition-all [&>svg]:pointer-events-none [&>svg]:size-3! px-2.5 py-1 text-[0.6875rem] font-bold'
const TONE = { brand: `bg-${C('primary-soft')} text-${C('primary-ink')}`, good: `bg-${C('green-soft')} text-${C('green')}`, warn: `bg-${C('amber-soft')} text-${C('amber')}`, bad: `bg-${C('red-soft')} text-${C('red')}`, soft: `bg-${C('elevated')} text-${C('text-secondary')}` }
// ui/OptionChip.tsx (md; sm for chips inside rows)
const CHIP = `inline-flex shrink-0 items-center justify-center gap-1.5 border font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-${C('focus')} disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 ${HIT} h-10 rounded-full px-3.5 text-[0.8125rem]`
const CHIP_ON = `border-${C('primary')} bg-${C('primary-soft')} text-${C('primary-ink')}`
const CHIP_OFF = `border-${C('border')} text-${C('text-secondary')} bg-${C('elevated')} hover:bg-${C('sunken')}`
// ui/SelectableCard.tsx, as QuestionControl lays it out (row, card surface)
const SC = `relative flex w-full border text-start transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-${C('focus')} disabled:pointer-events-none disabled:opacity-50 min-h-[52px] items-center rounded-2xl p-3.5 min-h-12 gap-2 px-3.5 py-2.5`
const SC_ON = `border-${C('primary')} bg-${C('primary-soft')}`
const SC_OFF = `border-${C('border')} bg-${C('card')} hover:bg-${C('elevated')}`
// ui/SegmentedControl.tsx
const SEG = `${HIT} inline-flex min-w-0 items-center justify-center gap-1.5 text-[0.84375rem] font-semibold transition-colors outline-none px-4 h-9 rounded-[9px] focus-visible:ring-2 focus-visible:ring-${C('focus')} flex-1`
// ui/PickerRow.tsx
const ROW = 'flex min-h-[52px] w-full items-center gap-3 px-4 text-start'
const ROW_L = `w-[112px] shrink-0 text-[0.84375rem] text-${C('text-secondary')}`
const ROW_V = `flex min-w-0 flex-1 items-center justify-end gap-2 text-[0.9375rem] font-medium text-${C('text-primary')}`
// A two-span row (label, value): PickerRow's static row, its label and value tokens applied to the two spans.
const KV = `flex min-h-11 w-full items-center justify-between gap-3 py-1 text-start [&>span:first-child]:min-w-0 [&>span:first-child]:flex-1 [&>span:first-child]:text-[0.84375rem] [&>span:first-child]:text-${C('text-secondary')} [&>span:last-child]:shrink-0 [&>span:last-child]:max-w-[55%] [&>span:last-child]:text-end [&>span:last-child]:text-[0.9375rem] [&>span:last-child]:font-medium [&>span:last-child]:text-${C('text-primary')} [&_small]:block [&_small]:text-xs [&_small]:font-normal [&_small]:text-${C('text-muted')}`
// budget/LedgerRow.tsx row (a tappable line with its figure)
const LEDGER = 'flex min-h-[52px] w-full items-center gap-3 py-2 text-start'
// ui/PromptBanner.tsx, inline, by tone
const BANNER = (tone) => `${CARD('p-4')} flex flex-col gap-1 ${{ good: `border-transparent bg-${C('green-soft')}`, warn: `border-transparent bg-${C('amber-soft')}`, bad: `border-transparent bg-${C('red-soft')}`, brand: `border-transparent bg-${C('primary-soft')}` }[tone]} [&>b]:text-[0.84375rem] [&>b]:font-semibold [&>b]:leading-snug [&>b]:text-${C('text-primary')} [&>span]:text-xs [&>span]:leading-snug [&>span]:text-${C('text-secondary')}`
// ui/AmountHero.tsx
const DIGITS = `font-mono-numbers text-[2.5rem] font-semibold leading-none tracking-[-0.04em] tabular-nums text-${C('text-primary')}`
const UNIT = `font-mono-numbers text-[1.625rem] font-semibold leading-none tracking-[-0.03em] text-${C('text-muted')}`
// modals/ModalShell.tsx panel (fixed to the viewport in the app; absolute to the phone frame here)
const PANEL = `relative w-full bg-${C('card')} rounded-t-3xl border-t border-${C('border')} max-h-[90%] flex flex-col overflow-hidden outline-none native-scroll`
// ui/PillButton.tsx Pill
const PILL = `inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-${C('elevated')} px-3 text-[0.875rem] font-medium text-${C('text-primary')} [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`

export const REAL = {
  // ---- frame (glue: the phone frame, the status bar from the onboarding kit, the app's page background) ----
  frame: `frame ph-device relative flex h-full flex-col overflow-hidden bg-${C('bg')} text-${C('text-primary')}`,
  statusbar: 'ob-status',
  'sb-time': 'font-semibold',
  appbar: `appbar relative z-40 shrink-0 bg-${C('bg')} pt-[var(--st)]`,
  screen: 'screen min-h-0 flex-1 overflow-y-auto overscroll-y-contain',
  // layout/DesktopHeaderBar.tsx (mobile row) + BudgetHeaderButton.tsx (brand variant on a budget route) + avatar
  hdr: `flex h-14 shrink-0 items-center gap-2.5 px-5 border-b border-${C('border')}`,
  'hdr-logo': 'shrink-0 py-2.5',
  'hdr-div': `h-4 w-px shrink-0 max-[359px]:hidden bg-${C('border')}`,
  'hdr-title': `min-w-0 truncate max-[359px]:hidden text-sm font-semibold text-${C('text-secondary')}`,
  'hdr-end': 'ms-auto flex shrink-0 items-center gap-1',
  'hdr-btn-wrap': 'relative inline-flex size-11 items-center justify-center',
  'hdr-budget': `flex size-9 items-center justify-center rounded-full bg-${C('primary-soft')} text-${C('primary-ink')}`,
  'hdr-avatar': `flex size-9 items-center justify-center rounded-full border-2 border-${C('primary')} text-${C('text-secondary')}`,
  // layout/BottomNav.tsx
  tabbar: `relative z-50 shrink-0 bg-${C('card')} border-t border-${C('border')} pb-[var(--sb)]`,
  'tabbar-grid': 'mx-auto grid h-16 max-w-md grid-cols-5 items-center',
  'nav-cell': 'flex justify-center',
  'nav-tab': `flex h-16 min-w-14 flex-col items-center justify-center gap-1 transition-colors duration-200 font-medium text-${C('text-muted')}`,
  'nav-ic': 'flex [&_svg]:size-6',
  'nav-l': 'text-[0.65625rem]',
  'nav-fab': `flex items-center justify-center h-[54px] w-[54px] -mt-[26px] rounded-[18px] bg-${C('primary')} text-${C('on-primary')} shadow-[0_0_0_4px_var(--color-brand-card),var(--shadow-md)]`,

  // ---- page body: layout/PageContainer.tsx PageBody (narrow, the Budget page), and the type scale it uses ----
  page: 'mx-auto w-full px-4 pt-4 pb-6 max-w-[var(--page-max)] space-y-4',
  h2: `text-[22px] font-bold leading-tight tracking-[-0.02em] text-${C('text-primary')}`,
  h3: `${MICRO} px-1 pt-2`,
  lead: `text-[0.84375rem] text-${C('text-secondary')}`,
  fine: `text-xs leading-relaxed text-${C('text-muted')}`,
  'fine center': `text-center text-[0.8125rem] text-${C('text-secondary')}`,
  'fine reviewer': `text-xs text-${C('text-muted')}`,
  'fine est-basis': `block text-xs font-normal text-${C('text-muted')}`,
  'fine wait': `text-center text-xs font-medium text-${C('text-muted')}`,
  label: `${MICRO} px-1 pt-2`,
  sublabel: `${MICRO} pt-2`,
  micro: MICRO,
  meta: `text-xs leading-snug text-${C('text-secondary')}`,
  err: `text-xs text-${C('red-text')}`,
  num: 'font-mono-numbers',
  neg: `text-${C('red-text')}`,
  row: 'flex flex-wrap items-center gap-2',
  'row dock': 'dock flex flex-wrap items-center gap-2',
  'row end': 'flex items-center justify-end gap-2',
  stack: `flex h-3 gap-0.5 overflow-hidden rounded-md bg-${C('elevated')}`,
  'seg-part': 'block h-full rounded',
  'seg-part free': 'block h-full rounded',
  top: `flex items-start justify-between gap-3 [&>b]:min-w-0 [&>b]:text-[0.9375rem] [&>b]:font-semibold [&>b]:text-${C('text-primary')}`,
  center: 'text-center',
  'sr-only': 'sr-only',
  // budget/BudgetLinesList + LedgerRow surfaces
  card: CARD('p-4', 'flex flex-col gap-3'),
  'card crit': CARD('p-4', `flex flex-col gap-3 border-${C('amber')}`),
  'card sim': `${CARD('p-4', 'flex flex-col gap-3 border-dashed')}`,
  'card lowest': CARD('p-4', `flex flex-col gap-2 border-${C('amber')}`),
  'card note-line': CARD('p-4', 'flex flex-col gap-2'),
  'card lib': CARD('p-0', 'overflow-hidden'),
  'card rowcard': CARD('p-4', 'relative flex flex-col gap-3'),
  'card form': CARD('p-4', 'flex flex-col gap-4'),
  'card answer': `flex flex-col gap-2 rounded-2xl bg-${C('primary-soft')} p-3 text-[0.8125rem] leading-snug text-${C('text-primary')} [&>b]:font-semibold`,
  rows: CARD('p-0', `${DIVIDE} overflow-hidden`),
  kv: KV,
  'kv stack': KV.replace('items-center justify-between gap-3', 'flex-col items-start justify-center gap-0.5').replace('[&>span:last-child]:max-w-[55%]', '[&>span:last-child]:max-w-full').replace('[&>span:last-child]:text-end', '[&>span:last-child]:text-start'),
  'kv charged': KV,
  'kv hold': KV,
  // A record's row: the value and its Edit sit on one line (the figure may be long: "EGP 32,000 a month").
  'kv rec-row': KV.replace('[&>span:last-child]:max-w-[55%]', '[&>span:last-child]:max-w-[72%] [&>span:last-child]:flex [&>span:last-child]:items-center [&>span:last-child]:justify-end [&>span:last-child]:gap-1'),
  'kv tell-row': `${KV} flex-wrap`,
  'kv tap-kv': `${KV} rounded-xl transition-colors hover:bg-${C('elevated')}`,
  line: `${LEDGER} justify-between [&>span:first-child]:min-w-0 [&>span:first-child]:flex-1 [&>span:first-child]:text-[0.9375rem] [&>span:first-child]:font-semibold [&>span:first-child]:text-${C('text-primary')} [&>span:last-child]:tabular-nums [&>span:last-child]:text-[0.9375rem] [&>span:last-child]:font-semibold`,
  'line total': `${LEDGER} justify-between border-t border-${C('border')} pt-3 [&>span:first-child]:text-[0.9375rem] [&>span:first-child]:font-semibold [&>span:last-child]:tabular-nums [&>span:last-child]:text-[0.9375rem] [&>span:last-child]:font-semibold`,
  'line tap': `${LEDGER} justify-between px-4 transition-colors hover:bg-${C('elevated')} [&>span:first-child]:min-w-0 [&>span:first-child]:flex-1 [&>span:first-child]:text-[0.9375rem] [&>span:first-child]:font-semibold [&>span:first-child]:text-${C('text-primary')} [&>span:last-child]:shrink-0 [&>span:last-child]:text-end [&>span:last-child]:tabular-nums [&>span:last-child]:text-[0.9375rem] [&>span:last-child]:font-semibold [&_small]:block [&_small]:text-xs [&_small]:font-normal [&_small]:text-${C('text-secondary')}`,
  'line tap total': `${LEDGER} justify-between px-4 transition-colors hover:bg-${C('elevated')} [&>span:first-child]:text-[0.9375rem] [&>span:first-child]:font-semibold [&>span:last-child]:tabular-nums [&>span:last-child]:text-[0.9375rem] [&>span:last-child]:font-semibold`,
  // budget/LedgerRow.tsx and TintedTile.tsx (size 36)
  'ledger-row': `flex min-h-[52px] w-full items-center gap-3 px-3.5 py-2 text-start transition-colors hover:bg-${C('elevated')}`,
  'lr-tile': 'flex shrink-0 items-center justify-center size-9 rounded-xl [&_svg]:size-[18px]',
  'lr-tile lg': 'flex shrink-0 items-center justify-center size-[52px] rounded-2xl [&_svg]:size-6',
  'lr-t': 'flex min-w-0 flex-1 flex-col',
  'lr-name': `flex min-w-0 flex-wrap items-center gap-1.5 text-[0.9375rem] font-semibold leading-tight text-${C('text-primary')} [&_small]:block [&_small]:w-full [&_small]:text-xs [&_small]:font-normal [&_small]:text-${C('text-muted')}`,
  'lr-sub': `flex min-w-0 items-center gap-1 text-xs font-medium leading-snug text-${C('text-secondary')}`,
  'lr-fig': 'flex shrink-0 flex-col items-end text-end',
  'lr-amt': `font-mono-numbers text-[0.9375rem] font-semibold leading-tight text-${C('text-primary')}`,
  'lr-of': `font-mono-numbers text-xs text-${C('text-secondary')}`,
  // budget/PlanFlow.tsx review: the header row, the summary Card, the sticky footer; BudgetHero.tsx SplitBar legend
  'pf-head': 'flex items-center gap-2',
  'pf-title': `flex-1 truncate text-lg font-bold text-${C('text-primary')}`,
  'banner good review': `${CARD('p-4', 'flex flex-col gap-3')} [&>b]:flex [&>b]:items-center [&>b]:gap-1.5 [&>b]:text-base [&>b]:font-semibold [&>b]:text-${C('text-primary')} [&>span]:text-sm [&>span]:text-${C('text-secondary')}`,
  'banner warn review': `${CARD('p-4', 'flex flex-col gap-3')} [&>b]:flex [&>b]:items-center [&>b]:gap-1.5 [&>b]:text-base [&>b]:font-semibold [&>b]:text-${C('amber')} [&>span]:text-sm [&>span]:text-${C('text-secondary')}`,
  'banner bad review': `${CARD('p-4', 'flex flex-col gap-3')} [&>b]:flex [&>b]:items-center [&>b]:gap-1.5 [&>b]:text-base [&>b]:font-semibold [&>b]:text-${C('red-text')} [&>span]:text-sm [&>span]:text-${C('text-secondary')}`,
  legend: 'flex flex-col gap-1.5',
  'lg-i': `flex w-full items-center gap-2 text-xs text-${C('text-secondary')}`,
  'lg-dot': 'size-2 shrink-0 rounded-full',
  'lg-t': 'min-w-0 flex-1',
  'lg-p': `ms-auto shrink-0 font-mono-numbers font-semibold text-${C('text-primary')}`,
  'pf-foot': `sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 bg-${C('bg')} px-4 pb-3 pt-2`,
  // budget/SegmentPage.tsx block card (in a sheet here) and budget/sheets/ActivateSheet.tsx
  'seg-card': CARD('p-4', 'flex flex-col gap-3'),
  'seg-top': 'flex items-center gap-3',
  'seg-name': `min-w-0 flex-1 truncate text-xl font-bold leading-tight text-${C('text-primary')}`,
  'seg-fig': 'flex items-end justify-between gap-3',
  'seg-figl': 'flex flex-col',
  'seg-cap': `text-xs text-${C('text-secondary')}`,
  'seg-big': `font-mono-numbers whitespace-nowrap text-[32px] font-semibold leading-none tracking-[-0.02em] text-${C('text-primary')}`,
  'seg-of': `font-mono-numbers pb-1 text-end text-xs text-${C('text-secondary')}`,
  'seg-info': `flex items-start gap-2 rounded-xl bg-${C('elevated')} p-3 text-sm text-${C('text-secondary')} [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0`,
  'act-card': `border bg-clip-padding transition-colors border-${C('border')} bg-${C('elevated')} rounded-2xl ${DIVIDE} overflow-hidden`,
  'act-head': `grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2 text-[0.625rem] font-semibold uppercase tracking-wider text-${C('text-muted')} [&>span]:truncate [&>span:last-child]:text-end`,
  'act-row': 'px-4 py-3',
  'act-l': `text-xs text-${C('text-secondary')}`,
  'act-vals': 'mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2',
  // .font-mono-numbers sets direction: ltr, so in Arabic the cell's own start and end are left and right: mirrored here.
  'act-v': `font-mono-numbers text-lg font-semibold rtl:text-right text-${C('text-primary')}`,
  'act-v new': `text-end font-mono-numbers text-lg font-semibold rtl:text-left text-${C('green')}`,
  'act-note': `flex gap-3 rounded-2xl bg-${C('primary-soft')} p-3.5 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-${C('primary-ink')} [&_b]:block [&_b]:text-sm [&_b]:font-semibold [&_b]:text-${C('text-primary')} [&_p]:text-sm [&_p]:text-${C('text-secondary')}`,
  'act-hint': `text-xs text-${C('text-muted')}`,
  'btn outline-block': button('outline', 'ctaBlock'),
  // budget/sheets/MonthCloseSheet.tsx "Worth fixing" proposals (the suggested trims)
  'prop-card': CARD('p-4', 'flex flex-col gap-3'),
  'prop-row': 'flex items-center gap-3',
  'prop-t': `min-w-0 flex-1 text-sm text-${C('text-primary')}`,
  'btn apply': button('primary', 'touch'),
  // the owed list: LedgerRow parts with the reorder handle and IconButtons
  'rank-row': 'flex items-center gap-3',
  'rank-moves': 'flex shrink-0 items-center gap-1',
  'icon-tap mv': ICONBTN,
  // budget/sheets/LineSheet.tsx Buddgy note (BuddgyIcon on primary-soft)
  bnote: `flex items-start gap-3 rounded-2xl bg-${C('primary-soft')} p-3 [&_p]:min-w-0 [&_p]:flex-1 [&_p]:text-[0.8125rem] [&_p]:leading-snug [&_p]:text-${C('text-primary')} [&_b]:font-semibold`,
  // ai-chat/AIChatComposer.tsx: the textarea and the mic IconButton (recording: red soft, the stop square)
  composer: `relative flex flex-col gap-1 rounded-xl border border-${C('border')} bg-${C('elevated')} p-2 [&_textarea]:min-h-28 [&_textarea]:resize-none [&_textarea]:border-0 [&_textarea]:bg-transparent [&_textarea]:px-1.5 [&_textarea]:shadow-none [&_textarea]:focus-visible:ring-0 [&_label]:sr-only`,
  'composer-bar': 'flex items-center justify-between gap-2',
  'icon-tap mic': `${IB0} size-11 [&_svg:not([class*='size-'])]:size-5 rounded-xl border-transparent text-${C('text-secondary')} hover:bg-${C('card')} hover:text-${C('text-primary')}`,
  'icon-tap mic on': `${IB0} size-11 [&_svg:not([class*='size-'])]:size-5 rounded-xl border-transparent bg-${C('red-soft')} text-${C('red')} [&_svg]:fill-current`,
  'line-hero': 'flex flex-col items-center pt-2 text-center',
  'line-big': DIGITS,
  dot: 'me-2 inline-block size-2 rounded-full align-middle',
  'dot free': `me-2 inline-block size-2 rounded-full align-middle bg-${C('sunken')}`,
  'banner good': BANNER('good'),
  'banner warn': BANNER('warn'),
  'banner bad': BANNER('bad'),
  'banner brand': BANNER('brand'),
  level: `flex flex-col gap-0.5 rounded-xl bg-${C('elevated')} p-3 [&>b]:text-sm [&>b]:font-semibold [&>b]:text-${C('text-primary')} [&>span]:text-xs [&>span]:text-${C('text-secondary')}`,
  // ui/badge.tsx
  chip: `${BADGE} ${TONE.soft}`,
  'chip good': `${BADGE} ${TONE.good}`,
  'chip warn': `${BADGE} ${TONE.warn}`,
  'chip bad': `${BADGE} ${TONE.bad}`,
  'chip brand': `${BADGE} ${TONE.brand}`,
  'draft-row': 'flex px-4 py-1',
  'draft-chip': `${BADGE} ${TONE.warn}`,
  // ui/button.tsx
  btn: button('outline', 'touch'),
  'btn primary': button('primary', 'ctaBlock'),
  'btn ghost': button('ghost', 'touch'),
  'btn tiny': button('outline', 'touch'),
  'btn ghost tiny': button('ghost', 'touch', `text-${C('primary-ink')}`),
  'btn ghost tiny link': button('link', 'touch', 'h-auto min-h-11 gap-1.5 px-0 font-semibold no-underline'),
  'btn quiet': button('link', 'touch', 'h-auto min-h-11 gap-1.5 self-center whitespace-normal font-semibold no-underline'),
  'btn helper': button('outline', 'touch', 'border-dashed text-[0.8125rem]'),
  'btn ghost tiny unit-b': `${HIT} inline-flex min-h-11 items-center gap-0.5 hover:text-${C('text-secondary')} ${UNIT}`,
  'btn ghost tiny skip-b': button('ghost', 'touch', `px-3 text-${C('text-secondary')}`),
  'btn pill': `${CHIP} ${CHIP_OFF}`,
  'btn pill on': `${CHIP} ${CHIP_ON}`,
  'btn pill suggest': `${CHIP} ${CHIP_OFF}`,
  pick: 'flex flex-wrap gap-2',
  'pick lib-chips': 'flex flex-wrap gap-2 px-4 pb-4',
  'skip-b': 'w-11 shrink-0',
  // ui/IconButton.tsx
  'icon-tap hdr-test': `${IB0} size-11 [&_svg:not([class*='size-'])]:size-5 rounded-xl border-transparent text-${C('text-secondary')} hover:bg-${C('elevated')} hover:text-${C('text-primary')}`,
  'icon-tap': ICONBTN,
  'icon-tap tell-b': `${ICONBTN} w-auto gap-0.5 px-2.5`,
  'sh-x': SHEET_X,

  // ---- the question card: studio/StudioPage.tsx top bar, StudioHeading.tsx, QuestionControl.tsx ----
  'qbar-row': 'flex items-center gap-2 px-4 pt-2',
  'qbar-mid': 'min-w-0 flex-1',
  'ch-name': `${MICRO} block truncate`,
  segs: 'mt-1 flex gap-1',
  seg: `h-1 flex-1 rounded-full bg-${C('elevated')}`,
  'seg on': `h-1 flex-1 rounded-full bg-${C('primary')}`,
  'seg done': `h-1 flex-1 rounded-full bg-${C('primary')}`,
  'seg done just': `h-1 flex-1 rounded-full bg-${C('primary')}`,
  'qbar-sub': `flex items-center gap-2 px-4 pb-2 pt-1.5`,
  'known-n': 'ms-auto',
  'known-chip': `${B0} ${BS.touch} ${BV.ghost} h-11 gap-1.5 rounded-full px-2.5 font-mono-numbers text-xs text-${C('text-secondary')}`,
  'left-fig good': `flex min-w-0 items-baseline gap-1.5 whitespace-nowrap text-xs text-${C('text-secondary')} [&_small]:min-w-0 [&_small]:truncate [&_small]:text-[0.6875rem] [&_b]:tabular-nums [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_b]:text-${C('green')} [&_s]:tabular-nums [&_s]:text-${C('text-muted')}`,
  'left-fig warn': `flex min-w-0 items-baseline gap-1.5 whitespace-nowrap text-xs text-${C('text-secondary')} [&_small]:min-w-0 [&_small]:truncate [&_small]:text-[0.6875rem] [&_b]:tabular-nums [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_b]:text-${C('amber')} [&_s]:tabular-nums [&_s]:text-${C('text-muted')}`,
  'left-fig bad': `flex min-w-0 items-baseline gap-1.5 whitespace-nowrap text-xs text-${C('text-secondary')} [&_small]:min-w-0 [&_small]:truncate [&_small]:text-[0.6875rem] [&_b]:tabular-nums [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_b]:text-${C('red-text')} [&_s]:tabular-nums [&_s]:text-${C('text-muted')}`,
  moved: 'inline-flex shrink-0 items-baseline gap-1.5',
  'q-body': 'q-body flex flex-col gap-5',
  'q-head': 'flex flex-col gap-1.5',
  'q-mark': 'flex items-end gap-3',
  'q-mark-l': `${MICRO} pb-1 flex-1`,
  'q-icons': 'flex shrink-0 items-center gap-1',
  'q-title': `text-[22px] font-bold leading-tight tracking-[-0.02em] text-${C('text-primary')}`,
  insight: `text-[0.8125rem] leading-snug text-${C('text-secondary')}`,
  'why-text': `flex flex-col gap-1 text-[0.84375rem] text-${C('text-secondary')}`,
  answer: 'flex flex-col gap-3',
  'quiet-row': '-mt-2 flex justify-center',
  // Two columns; on a 320 px phone one, so a label such as "streaming" is never broken inside a word.
  tiles: 'grid grid-cols-2 gap-2 max-[359px]:grid-cols-1',
  'tiles one': 'grid grid-cols-1 gap-2',
  tile: `${SC} ${SC_OFF}`,
  'tile on': `${SC} ${SC_ON}`,
  'tile none-tile': `${SC} ${SC_OFF} col-span-2`,
  'tile-ic': `flex size-8 shrink-0 items-center justify-center rounded-lg bg-${C('elevated')} text-${C('primary-ink')} [&_svg]:size-[18px]`,
  'tile-l': `min-w-0 flex-1 text-[0.90625rem] font-semibold leading-snug text-${C('text-primary')} [&_small]:block [&_small]:text-xs [&_small]:font-normal [&_small]:text-${C('text-secondary')}`,
  tick: `flex size-5 shrink-0 items-center justify-center rounded-full border border-${C('border')}`,
  'tick on': `flex size-5 shrink-0 items-center justify-center rounded-full border-${C('primary')} bg-${C('primary')} text-${C('on-primary')} [&_svg]:size-3.5`,
  fld: 'flex flex-col gap-1.5',
  'fld-l': 'flex items-center gap-2 text-sm leading-none font-medium select-none',
  'fld-h': `text-xs text-${C('text-secondary')}`,
  // ui/input.tsx size="brand"
  input: `w-full min-w-0 border bg-${C('elevated')} transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 border-${C('border')} h-12 rounded-xl px-3.5 text-base`,
  // ui/textarea.tsx
  textarea: 'flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring min-h-36 text-[0.9375rem]',
  // ui/AmountHero.tsx: the one-amount question; the field itself is AmountTextInput in the digits
  'amount-hero': 'flex flex-col items-center pb-2 pt-2 text-center',
  'ah-row': 'flex items-baseline justify-center gap-1.5 mt-1',
  'ah-label': `flex items-baseline ${DIGITS}`,
  'ah-box': 'relative inline-block',
  'ah-mirror': 'invisible inline-block min-w-11 whitespace-pre text-center',
  'ah-input': `absolute inset-0 w-full min-w-0 bg-transparent outline-none placeholder:text-${C('text-muted')} text-center`,
  'ah-unit': UNIT,
  'ah-line': `mt-2 min-h-5 text-[0.8125rem] text-${C('text-secondary')}`,
  // ui/AmountField.tsx (glass look); its box is inline style, as in the app
  'amount-field': 'flex flex-col gap-1.5',
  'af-input': 'min-w-0 flex-1 border-0 bg-transparent p-0 outline-none self-stretch text-start placeholder:opacity-50',
  // ui/PickerRow.tsx
  'picker-row': `${ROW} transition-colors hover:bg-${C('elevated')}`,
  'pr-label': ROW_L,
  'pr-value': ROW_V,
  'pr-chev': `size-4 shrink-0 text-${C('text-muted')}`,
  'pr-empty': `text-${C('text-muted')}`,
  pill: PILL,
  // ui/SegmentedControl.tsx
  segmented: `inline-flex gap-0.5 border border-${C('border')} bg-${C('elevated')} p-[3px] rounded-xl w-full`,
  'seg-b': `${SEG} text-${C('text-secondary')} hover:text-${C('text-primary')}`,
  'seg-b on': `${SEG} bg-${C('card')} text-${C('text-primary')} shadow-[var(--shadow-sm)]`,
  // density="compact": px-2 so four or five short labels fit a phone (the label still truncates, never wraps)
  'seg-b dense': `${SEG.replace('px-4', 'px-2')} text-${C('text-secondary')} hover:text-${C('text-primary')}`,
  'seg-b dense on': `${SEG.replace('px-4', 'px-2')} bg-${C('card')} text-${C('text-primary')} shadow-[var(--shadow-sm)]`,
  'seg-t': 'truncate',
  // budget/LearningNote.tsx
  learn: `flex items-start gap-2 px-1 text-[0.8125rem] leading-snug text-${C('text-secondary')} [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0`,
  why: `mt-1 text-[0.8125rem] text-${C('text-secondary')}`,
  // the onboarding kit's speech bubble: kit.css styles .ob-say-av, .ob-say-bub, .ob-g-title and .ob-g-text itself
  'say-row': 'flex items-start gap-2.5',
  'ob-say-av': 'ob-say-av flex items-center justify-center',
  'ob-say-bub': 'ob-say-bub',
  'ob-g-title': 'ob-g-title',
  'ob-g-text': 'ob-g-text',
  // ui/EmptyState.tsx (section size)
  empty: `flex flex-col items-center rounded-3xl border border-${C('border')} bg-${C('card')} px-6 py-6 text-center [&>b]:mt-4 [&>b]:text-[0.9375rem] [&>b]:font-bold [&>b]:text-${C('text-primary')} [&>p]:mt-1 [&>p]:max-w-[30ch] [&>p]:text-[0.84375rem] [&>p]:leading-snug [&>p]:text-${C('text-secondary')}`,
  'bhead': `flex shrink-0 items-center justify-center text-${C('text-primary')}`,
  'title-row': 'flex items-end gap-3',
  // ui/progress (two labels): a bill's money set aside
  fill: 'mt-2 flex flex-col gap-1',
  'fill-track': `relative h-1.5 w-full overflow-hidden rounded-full bg-${C('elevated')}`,
  'fill-bar': `block h-full rounded-full bg-${C('primary')}`,
  'fill-labels': `flex justify-between text-[0.6875rem] text-${C('text-muted')}`,
  skel: `h-14 animate-pulse rounded-2xl bg-${C('elevated')}`,
  'skel short': `h-8 w-2/3 animate-pulse rounded-2xl bg-${C('elevated')}`,

  // ---- the Budget page (builder/CreateChooser.tsx) ----
  'cc-top': 'flex items-center gap-2',
  'cc-time': `ms-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-${C('elevated')} px-3 text-xs font-semibold text-${C('text-secondary')} [&_svg]:size-3`,
  'cc-head': 'flex items-end gap-3',
  'cc-head-t': 'flex min-w-0 flex-col gap-1 pb-1',
  'cc-title': `text-xl font-bold leading-tight tracking-[-0.02em] text-${C('text-primary')}`,
  intents: 'flex flex-col gap-3',
  'intent-card': `${B0} rounded-2xl ${HIT} px-2.5 h-auto min-h-[84px] w-full justify-start gap-3.5 py-3.5 text-start text-sm ${BV.outline}`,
  'intent-card on': `${B0} rounded-2xl ${HIT} px-2.5 h-auto min-h-[84px] w-full justify-start gap-3.5 py-3.5 text-start text-sm border-${C('primary')} bg-${C('primary-soft')}`,
  'tint-tile': 'flex shrink-0 items-center justify-center size-[52px] rounded-2xl [&_svg]:size-6',
  'intent-text': 'flex min-w-0 flex-1 flex-col gap-0.5',
  'intent-name': 'text-[17px] font-semibold',
  'intent-sub': `whitespace-normal text-[0.8125rem] font-normal text-${C('text-secondary')}`,
  'or-line': 'flex items-center gap-3 pt-1',
  'or-rule': `h-px flex-1 bg-${C('border')}`,
  'or-text': `text-xs text-${C('text-muted')}`,
  'build-own': 'grid grid-cols-3 gap-2',
  'btn tiny own': button('outline', 'touch', 'px-2'),

  // ---- the plan: hero/HeroBand.tsx, budget/BudgetHero.tsx (SplitBar), FreeCapsule.tsx ----
  hero: 'text-[var(--flow-band-fg)] overflow-hidden rounded-3xl bg-[linear-gradient(120deg,var(--flow-band-a)_0%,var(--flow-band-b)_100%)]',
  'hero-in': 'px-[18px] pb-3 pt-2.5',
  'hero-top': 'flex items-center justify-between gap-2 h-[22px]',
  'hero-label': 'min-w-0 flex-1 truncate whitespace-nowrap text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[var(--flow-band-fg-2)]',
  'hero-chip': `${BADGE} bg-white/20 text-inherit`,
  'hero-num': 'mt-1.5 flex min-w-0 items-baseline gap-1.5',
  'hero-big': 'font-mono-numbers whitespace-nowrap text-[32px] font-semibold leading-none tracking-[-0.03em]',
  'hero-unit': 'truncate text-[0.8125rem] text-[var(--flow-band-fg-2)]',
  'hero-bar': 'mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[var(--flow-band-mix)]',
  'hero-cells': 'hero-cells grid h-[66px] grid-cols-3 border-t border-[var(--flow-band-mix)] bg-[var(--flow-band-deep)]',
  'hero-cell': 'min-w-0 pb-[11px] pe-2.5 ps-[18px] pt-2.5',
  'hero-cell next': 'min-w-0 pb-[11px] pe-2.5 ps-[18px] pt-2.5 border-s border-[var(--flow-band-mix)]',
  'hero-cell-l': 'flex h-4 items-center gap-1.5 whitespace-nowrap text-[0.65625rem] font-bold uppercase tracking-[0.06em] text-[var(--flow-band-fg-2)] [&>span]:min-w-0 [&>span]:truncate',
  'hero-cell-v': 'hero-cell-v mt-1 h-6 whitespace-nowrap font-mono-numbers font-bold leading-6',
  'band-seg': 'block h-full',
  capsule: CARD('p-4', 'flex flex-col gap-3 shadow-md'),
  'cap-top': 'flex items-end justify-between gap-3',
  'cap-l': 'flex min-w-0 flex-col gap-1',
  'cap-word': MICRO,
  'cap-big good': `font-mono-numbers text-[28px] font-semibold leading-none tracking-[-0.02em] text-${C('green')}`,
  'cap-big warn': `font-mono-numbers text-[28px] font-semibold leading-none tracking-[-0.02em] text-${C('amber')}`,
  'cap-big bad': `font-mono-numbers text-[28px] font-semibold leading-none tracking-[-0.02em] text-${C('red-text')}`,
  'cap-move': `text-end text-xs font-semibold text-${C('text-secondary')} font-mono-numbers`,
  'cap-bar': `flex h-2.5 gap-0.5 overflow-hidden rounded-md bg-${C('elevated')}`,
  'tap fold-b': `${LEDGER} justify-between rounded-xl px-1 transition-colors hover:bg-${C('elevated')} [&_b]:block [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_b]:text-${C('text-primary')} [&_small]:block [&_small]:text-xs [&_small]:text-${C('text-secondary')}`,
  chev: `font-mono-numbers text-lg text-${C('text-muted')}`,
  'fold-body': `flex flex-col gap-1 border-s-2 border-${C('border')} ps-3`,
  moves: `${CARD('p-0', `${DIVIDE} overflow-hidden`)}`,
  'move-row': `flex items-start gap-3 px-4 py-3 text-[0.84375rem] text-${C('text-secondary')} [&_b]:font-semibold [&_b]:text-${C('text-primary')} [&>svg]:mt-0.5 [&>svg]:shrink-0 [&>svg]:text-${C('text-muted')}`,
  'scen': 'grid grid-cols-1 gap-2',
  'scen-b': `${SC.replace('min-h-[52px] items-center', 'flex-col items-start')} ${SC_OFF} [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_small]:text-xs [&_small]:text-${C('text-secondary')}`,
  'scen-b on': `${SC.replace('min-h-[52px] items-center', 'flex-col items-start')} ${SC_ON} [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_small]:text-xs [&_small]:text-${C('text-secondary')}`,
  'trim-bars': `flex flex-col gap-1 text-[0.6875rem] text-${C('text-muted')}`,
  'bandbar mini': `flex h-2 gap-0.5 overflow-hidden rounded-md bg-${C('elevated')}`,
  topics: 'flex flex-col',
  // the owed list (SplitSavingsSheet's Reorder rows)
  'rank-list': 'flex flex-col gap-2',
  'card rank': `${CARD('p-4', 'flex flex-col gap-2')} touch-none`,
  grip: `grip flex text-${C('text-muted')}`,
  'tap row-b': `${ROW} justify-between py-3 [&_b]:text-[0.9375rem] [&_b]:font-semibold [&_small]:text-xs [&_small]:text-${C('text-secondary')}`,
  'card-b': `text-[0.9375rem] font-semibold text-${C('text-primary')}`,

  // ---- sheets: modals/ModalShell.tsx + savings-v3/V3SheetHeader.tsx ----
  sheet: 'sheet absolute inset-0 z-[100] flex flex-col justify-end',
  'sheet cheer': 'sheet absolute inset-0 z-[100] flex flex-col justify-end',
  scrim: 'absolute inset-0 bg-black/60 backdrop-blur-sm',
  panel: PANEL,
  'panel tall': `${PANEL} h-[calc(100%-56px)]`,
  grab: 'flex shrink-0 items-center justify-center min-h-11 select-none',
  'grab-bar': `h-1 w-9 rounded-full bg-${C('border-strong')}`,
  'sh-head': `flex justify-between gap-3 pb-2 items-center px-5`,
  'sh-head sub': `flex justify-between gap-3 pb-1 items-start px-5`,
  'sh-ht': 'min-w-0 flex-1',
  'sh-title': `break-words text-[0.9375rem] font-bold leading-snug text-${C('text-primary')}`,
  'sh-title center': `break-words text-[0.9375rem] font-bold leading-snug text-${C('text-primary')} text-center`,
  'sh-sub': `mt-0.5 text-[0.8125rem] text-${C('text-secondary')}`,
  'sh-actions': 'flex shrink-0 items-center gap-3',
  'sh-body': 'native-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4 pt-1 [&>*]:shrink-0',
  'sh-cta': `sheet-cta flex shrink-0 flex-col gap-2 border-t border-${C('border')} px-5 pb-[calc(16px+var(--sb))] pt-3`,
  'sh-note': `flex items-start gap-3 rounded-2xl bg-${C('primary-soft')} p-3 text-[0.8125rem] leading-snug text-${C('text-primary')} [&>svg]:mt-0.5 [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-${C('primary-ink')}`,
  'cheer-body': `flex flex-col items-center gap-2 px-5 pb-2 text-center [&>p]:text-[0.84375rem] [&>p]:text-${C('text-secondary')}`,
  'cheer-title': `text-lg font-bold text-${C('text-primary')}`,
  // SheetGroup (debts/lt/SheetParts): a micro label, a divided card, a note
  'sg': 'flex flex-col',
  'sg-l': `${MICRO} mb-2 px-1`,
  'sg-card': CARD('p-0', `${DIVIDE} overflow-hidden`),
  'sg-body': `px-4 py-3 text-[0.8125rem] leading-relaxed text-${C('text-secondary')}`,
  'ans-row': `flex min-h-[52px] items-center gap-3 px-4 py-2.5`,
  'ans-t': 'flex min-w-0 flex-1 flex-col gap-0.5',
  'ans-q': `text-xs text-${C('text-secondary')}`,
  'ans-a': `break-words text-[0.9375rem] font-semibold text-${C('text-primary')}`,
  'tell-row': `flex flex-col gap-2 py-3 first:pt-0 last:pb-0 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-${C('border')}`,
  'tell-q': `text-[0.9375rem] text-${C('text-primary')} [&_b]:tabular-nums [&_b]:font-semibold`,
  'sg-note': `mt-2 px-1 text-xs text-${C('text-secondary')}`,
  // PickerRow-shaped field row with an input (InputRow / TextRow)
  'in-row': 'flex min-h-[52px] items-center gap-3 px-4',
  // A row whose control needs the whole width (two long choices): the label above, the control under it.
  'in-row stack': 'flex min-h-[52px] flex-col items-stretch gap-2 px-4 py-3',
  'in-row-l': ROW_L,
  'in-row-v': `min-w-0 flex-1 bg-transparent text-end text-[0.9375rem] font-medium text-${C('text-primary')} outline-none placeholder:font-normal placeholder:text-${C('text-muted')}`,
  'in-row-v amt': `min-w-0 flex-1 bg-transparent text-end text-[0.9375rem] font-medium text-${C('text-primary')} outline-none placeholder:font-normal placeholder:text-${C('text-muted')} font-mono-numbers`,
  // ui/HeroNameField.tsx
  'hn-label': 'mx-auto flex h-11 max-w-full items-center justify-center gap-1.5 text-[1.0625rem] mt-3',
  'hn-input': `w-full min-w-0 border-0 border-b-[1.5px] bg-transparent px-0.5 text-center font-semibold text-${C('text-primary')} outline-none placeholder:font-normal placeholder:text-${C('text-muted')} ltr:placeholder:italic border-dashed border-${C('border-strong')} focus:border-solid focus:border-${C('primary')}`,
  'hn-shown': `font-semibold text-${C('text-primary')}`,
  'hn-pen': `size-4 shrink-0 text-${C('primary')}`,
  // record sheet tiles (AmountHero top slot: type tile)
  'sub-tile': `flex items-center justify-center size-[72px] rounded-[20px] bg-${C('elevated')} text-xl font-bold tracking-wide text-${C('primary-ink')}`,
  'prov kind': `${SC.replace('min-h-[52px] items-center rounded-2xl p-3.5 min-h-12 gap-2 px-3.5 py-2.5', 'flex-col gap-2 rounded-2xl p-3.5')} ${SC_OFF.replace(`bg-${C('card')} hover:bg-${C('elevated')}`, `bg-${C('elevated')} hover:bg-${C('sunken')}`)}`,
  'prov kind on': `${SC.replace('min-h-[52px] items-center rounded-2xl p-3.5 min-h-12 gap-2 px-3.5 py-2.5', 'flex-col gap-2 rounded-2xl p-3.5')} ${SC_ON}`,
  'rec-tile': 'flex size-16 items-center justify-center rounded-[19px] [&_svg]:size-7',
  'rec-hero': 'flex w-full flex-col items-center',
  'rec-chips': 'hide-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1',
  'oc': `${CHIP.replace('h-10 rounded-full px-3.5', 'h-9 rounded-full px-3')} ${CHIP_OFF.replace(`bg-${C('elevated')} hover:bg-${C('sunken')}`, `bg-${C('card')} hover:bg-${C('elevated')}`)}`,
  'oc on': `${CHIP.replace('h-10 rounded-full px-3.5', 'h-9 rounded-full px-3')} ${CHIP_ON}`,
  'h3-sec': `px-1 pb-2 pt-3 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-${C('text-muted')}`,
  // ui/OptionSheet.tsx rows (the add-a-debt chooser, the pickers)
  'opt-list': `${DIVIDE} overflow-hidden rounded-2xl border border-${C('border')} bg-${C('card')}`,
  'pick-opt': `flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start transition-colors hover:bg-${C('elevated')}`,
  'pick-opt on': `flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-start transition-colors bg-${C('primary-soft')}`,
  'opt-ic': 'flex size-9 shrink-0 items-center justify-center rounded-[11px] [&_svg]:size-[18px]',
  'opt-t': 'min-w-0 flex-1',
  'opt-title': `block text-[0.9375rem] font-semibold text-${C('text-primary')}`,
  'opt-sub': `block text-xs text-${C('text-secondary')}`,
  'opt-tick': `flex size-[22px] shrink-0 items-center justify-center border-2 rounded-full border-${C('border-strong')}`,
  'opt-tick on': `flex size-[22px] shrink-0 items-center justify-center border-2 rounded-full border-${C('primary')}`,
  'opt-dot': `size-2.5 rounded-full bg-${C('primary')}`,
  'pick-list': 'flex flex-col',
  // ui/DayOfMonthSheet.tsx, ui/UnifiedDatePicker.tsx (day grid), ui/NumberPickerSheet.tsx
  'pick-big': `font-mono-numbers text-center text-[2.5rem] font-semibold leading-none tracking-[-0.04em] text-${C('text-primary')}`,
  daygrid: `grid grid-cols-7 gap-1 rounded-2xl border border-${C('border')} bg-${C('card')} p-2`,
  numgrid: 'grid grid-cols-4 gap-2',
  'numgrid months-grid': 'grid grid-cols-3 gap-2.5',
  day: `flex h-11 items-center justify-center rounded-md font-mono-numbers text-sm font-semibold transition-colors bg-${C('elevated')} text-${C('text-secondary')} hover:bg-${C('border')}`,
  'day on': `flex h-11 items-center justify-center rounded-md font-mono-numbers text-sm font-semibold transition-colors bg-${C('primary')} text-${C('on-primary')}`,
  dow: `text-center text-[0.625rem] font-bold tracking-[.04em] text-${C('text-muted')} py-px`,
  'cal-head': 'flex items-center justify-between gap-2 [&>b]:text-sm [&>b]:font-bold',
  stepper: 'flex items-center justify-center gap-6',
  'cat-tiles': 'flex flex-wrap gap-2',
  'cat-tile': `${CHIP} ${CHIP_OFF}`,
  'cat-tile on': `${CHIP} ${CHIP_ON}`,
  'prov-list': 'grid grid-cols-2 gap-2',
  prov: `${SC} ${SC_OFF}`,
  'prov on': `${SC} ${SC_ON}`,
  initial: `relative inline-flex size-6 shrink-0 items-center justify-center rounded-[7.68px] bg-${C('primary')} text-[0.6875rem] font-bold text-${C('on-primary')}`,
  // the Test menu (tester only, never the product)
  'menu-row': 'flex flex-col gap-2',
  'helper-row': 'flex',
  'who-list': 'flex flex-col gap-2',
  'who-card': `${SC} ${SC_OFF} items-start`,
  who: 'flex min-w-0 flex-1 flex-col gap-1 [&>b]:text-[0.9375rem] [&>b]:font-semibold [&>small]:text-xs [&>small]:text-[var(--color-brand-text-secondary)]',
  'lang-toggle': 'w-full',
  'frame-state': 'flex flex-col gap-3',
  quote: `text-[0.84375rem] text-${C('text-secondary')}`,
  tell: 'flex flex-col gap-2',
  'goal-rows': 'flex flex-col gap-2',
  // ui/CurrencyList.tsx: the search with its icon, the grid of common currencies and the A to Z rows
  'cur-search': 'relative shrink-0',
  'cur-search-i': `pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2 text-${C('text-muted')} [&_svg]:size-[18px]`,
  'cur-grid': 'grid grid-cols-3 gap-1.5',
  'cur-tile': `flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-colors border-${C('border')} hover:bg-${C('elevated')}`,
  'cur-tile on': `flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-colors border-${C('primary')} bg-${C('primary-soft')}`,
  'cur-code': `font-mono-numbers text-[0.625rem] font-semibold text-${C('text-muted')}`,
  'cur-list': 'flex flex-col',
  'cur-row': `flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start transition-colors hover:bg-${C('elevated')}`,
  'cur-row on': `flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start transition-colors bg-${C('primary-soft')} [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-${C('primary-ink')}`,
  'cur-badge': `flex w-10 shrink-0 items-center justify-center text-[22px] font-bold leading-none text-${C('text-primary')}`,
  'cur-badge on': `flex w-10 shrink-0 items-center justify-center text-[22px] font-bold leading-none text-${C('primary-ink')}`,
  'cur-badge code': `flex w-10 shrink-0 items-center justify-center text-[0.8125rem] font-bold leading-none text-${C('text-primary')}`,
  'cur-badge on code': `flex w-10 shrink-0 items-center justify-center text-[0.8125rem] font-bold leading-none text-${C('primary-ink')}`,
  'cur-badge sm': `flex h-5 w-auto items-center justify-center text-lg font-bold leading-none text-${C('text-primary')}`,
  'cur-badge on sm': `flex h-5 w-auto items-center justify-center text-lg font-bold leading-none text-${C('primary-ink')}`,
  'cur-badge code sm': `flex h-5 w-auto items-center justify-center text-[0.8125rem] font-bold leading-none text-${C('text-primary')}`,
  'cur-badge on code sm': `flex h-5 w-auto items-center justify-center text-[0.8125rem] font-bold leading-none text-${C('primary-ink')}`,
  'cur-name': `flex min-w-0 flex-1 flex-col [&>b]:overflow-hidden [&>b]:text-ellipsis [&>b]:whitespace-nowrap [&>b]:text-[0.9375rem] [&>b]:font-semibold [&>b]:text-${C('text-primary')} [&>small]:text-xs [&>small]:font-medium [&>small]:text-${C('text-muted')}`,
  'row-del': 'flex justify-end -mb-1',
  'held': `text-xs text-${C('text-muted')}`,
  'confetti': 'pointer-events-none absolute inset-0 z-[90] overflow-hidden',
  'goal-confetti': 'goal-confetti absolute -top-3 block size-2 rounded-sm',
}

// Pieces are joined the way cn() joins a component's base, variant and className: the later class wins. tailwind-merge
// does that in the app; here the same rule for the groups these strings use (build-css.mjs checks the result against
// the app's own tailwind-merge and stops on any difference).
const GROUPS = [[/^border-(transparent|border|input|\[var\(--color)/, 'border-color'], [/^bg-/, 'bg'], [/^min-h-/, 'min-h'], [/^h-/, 'h'], [/^gap-/, 'gap'], [/^px-/, 'px'], [/^py-/, 'py'], [/^p-/, 'p'],
  [/^rounded(-(none|sm|md|lg|xl|2xl|3xl|4xl|full|\[[^\]]*\]))?$/, 'rounded'], [/^text-((xs|sm|base|lg|\d?xl)|\[[\d.]+(rem|px)\])$/, 'text-size'], [/^text-(\[var|primary|foreground|inherit|destructive)/, 'text-color'],
  [/^font-(normal|medium|semibold|bold|extrabold)$/, 'font-weight'], [/^justify-/, 'justify'], [/^items-/, 'items'], [/^whitespace-/, 'whitespace'], [/^leading-/, 'leading'], [/^opacity-/, 'opacity']]
const groupOf = (tk) => {
  const cut = tk.lastIndexOf(':', tk.indexOf('[') < 0 ? tk.length : tk.indexOf('['))
  const variant = cut < 0 ? '' : tk.slice(0, cut + 1)
  const u = tk.slice(cut + 1)
  const g = GROUPS.find(([re]) => re.test(u))
  return g ? variant + g[1] : null
}
export function merge(str) {
  const tokens = str.split(/\s+/).filter(Boolean)
  const last = new Map()
  tokens.forEach((tk, i) => { const g = groupOf(tk); if (g) last.set(g, i) })
  return [...new Set(tokens.filter((tk, i) => { const g = groupOf(tk); return !g || last.get(g) === i }))].join(' ')
}
for (const k of Object.keys(REAL)) REAL[k] = merge(REAL[k])

/** Hooks kept on the element next to the component classes: app.js and the frame glue find elements by them. */
const KEEP = new Set(['dock', 'hero-cell-v', 'hero-cell-l', 'frame', 'sheet', 'cheer', 'screen', 'appbar', 'q-body', 'grip', 'goal-confetti'])

const norm = (s) => s.replace(/\s+/g, ' ').trim()
/** Swaps every hook class for the real component's classes: the whole class attribute when it is a hook (or a hook
 * combination), else each hook token in it (Tailwind classes written in place stay as they are). smoke.mjs checks that
 * every class the phone renders is either a hook here or a class the compiled CSS defines. */
export function realize(html) {
  return html.replace(/ class="([^"]*)"/g, (m, raw) => {
    const k = norm(raw)
    const real = REAL[k]
    if (real !== undefined) {
      const keep = k.split(' ').filter((x) => KEEP.has(x) && !real.split(' ').includes(x))
      return ` class="${[...keep, real].join(' ')}"`
    }
    return ` class="${k.split(' ').map((x) => (REAL[x] !== undefined ? (KEEP.has(x) && !REAL[x].split(' ').includes(x) ? `${x} ${REAL[x]}` : REAL[x]) : x)).join(' ')}"`
  })
}
