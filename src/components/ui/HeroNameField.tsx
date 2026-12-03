'use client'

import type { ComponentProps } from 'react'
import { Pencil } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type Props = Omit<ComponentProps<'input'>, 'value' | 'size'> & { value: string; containerClassName?: string }

/**
 * The editable name under the tile of a money sheet (item, goal, income, expense).
 * Bare centred text gave no sign it can be typed in, so a pen sits right after the text and an empty field shows a
 * muted, lighter hint (dashed underline, italic in Latin scripts) that reads as a draft. The field is as wide as its
 * text (a hidden mirror sizes it), so the pen always hugs the end of the name; tapping the pen focuses the input.
 * Inherits the app font; the pen follows the text direction.
 */
export function HeroNameField({ value, placeholder, className, containerClassName, ...rest }: Props) {
  const t = useT()
  const hint = placeholder ?? t.common.typeNameHere
  const empty = value.length === 0
  return (
    <label className={cn('mx-auto flex h-11 max-w-full items-center justify-center gap-1.5 text-[1.0625rem]', containerClassName)}>
      <span className="relative inline-grid min-w-0 max-w-[calc(100%-1.75rem)]">
        <span aria-hidden dir="auto" className="invisible col-start-1 row-start-1 min-w-[6ch] overflow-hidden whitespace-pre px-0.5 font-semibold">
          {empty ? hint : value}
        </span>
        <input
          {...rest}
          value={value}
          placeholder={hint}
          dir="auto"
          className={cn(
            'col-start-1 row-start-1 w-full min-w-0 border-0 border-b-[1.5px] border-transparent bg-transparent px-0.5 text-center font-semibold text-[var(--color-brand-text-primary)] outline-none',
            'placeholder:font-normal placeholder:text-[var(--color-brand-text-muted)] ltr:placeholder:italic',
            empty && 'border-dashed border-[var(--color-brand-border-strong)] focus:border-solid focus:border-[var(--color-brand-primary)]',
            className,
          )}
        />
      </span>
      <Pencil aria-hidden className="size-4 shrink-0 text-[var(--color-brand-primary)]" />
    </label>
  )
}
