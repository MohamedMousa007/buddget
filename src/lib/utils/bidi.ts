import { Children, type ReactNode } from 'react'

/** A negative amount with its code ("-5,500 EGP", "−12.5%", "-EGP 40"). A hyphen inside a date or range has a digit or letter before it. */
const NEGATIVE = /(^|[^\p{L}\p{N}⁦])([-−](?:[A-Za-z]{2,3} )?\p{Sc}?\d(?:[.,]?\d)*[KMB%]?(?: [A-Z]{3,4})?)/gu

/**
 * Wraps each negative amount in a left-to-right isolate, so the minus stays in front inside Arabic text.
 * Applied where text is drawn (toast, badge, chip, chart tip), never in formatters: their output is also compared, exported and sent to the model.
 */
export function isolateNegatives(text: string): string {
  return text.replace(NEGATIVE, '$1⁦$2⁩')
}

/** `isolateNegatives` for element children: JSX splits "−{n} EGP" into several strings, so an all-text list is joined first. */
export function isolateChildren(children: ReactNode): ReactNode {
  if (typeof children === 'string') return isolateNegatives(children)
  if (!Array.isArray(children)) return children
  if (children.every((c) => typeof c === 'string' || typeof c === 'number')) return isolateNegatives(children.join(''))
  // toArray keys the elements, so the rebuilt list does not warn.
  return Children.toArray(children).map((c) => (typeof c === 'string' ? isolateNegatives(c) : c))
}
