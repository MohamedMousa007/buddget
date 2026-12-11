'use client'

import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'

/** A row that opens its details in place: a title, a one-line summary, and the body below when open. */
export function ReviewFold({ id, title, summary, children }: { id: string; title: string; summary?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Card padding="none" data-fold={id}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2 text-start" data-raw-button-ok="a fold toggle, a full-width row">
        <span className="flex min-w-0 flex-col">
          <b className="text-[0.9375rem]">{title}</b>
          {summary ? <small className="text-xs text-[var(--color-brand-text-secondary)]">{summary}</small> : null}
        </span>
        {open ? <ChevronDown className="size-4 shrink-0" aria-hidden /> : <ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden />}
      </button>
      {open ? <div className="flex flex-col gap-2 border-t border-[var(--color-brand-border)] px-3.5 py-3">{children}</div> : null}
    </Card>
  )
}

/** A label and its value on one line, the value sitting at the end. */
export function Kv({ label, children, onClick }: { label: ReactNode; children?: ReactNode; onClick?: () => void }) {
  const body = (
    <>
      <span dir="auto" className="min-w-0 flex-1 text-start text-sm">{label}</span>
      <span dir="auto" className="shrink-0 text-end text-sm text-[var(--color-brand-text-secondary)]">{children}</span>
    </>
  )
  return onClick ? (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center justify-between gap-3 text-start" data-raw-button-ok="a row that opens the sheet of the line behind it">{body}</button>
  ) : (
    <div className="flex items-center justify-between gap-3">{body}</div>
  )
}
