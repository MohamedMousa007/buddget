import { describe, expect, it } from 'vitest'
import { en } from '@/lib/i18n/dictionaries/en'
import { ar } from '@/lib/i18n/dictionaries/ar'
import { INSIGHTS_LT_COPY } from '@/lib/i18n/insightsLtCopy'
import { ALL_SPECS } from '@/lib/buddgy/tools/specs'

/** Every `seed` string a tap drops into Buddgy's input box (functions are called with a sample name). */
function seeds(node: unknown, path = '', out: [string, string][] = []): [string, string][] {
  if (!node || typeof node !== 'object') return out
  for (const [k, v] of Object.entries(node)) {
    const p = `${path}.${k}`
    if (k === 'seed') out.push([p, typeof v === 'function' ? String(v('Food')) : String(v)])
    else seeds(v, p, out)
  }
  return out
}

describe('Buddgy seed text', () => {
  const names = ALL_SPECS.map((s) => s.name)
  const all = [...seeds(en, 'en'), ...seeds(ar, 'ar'), ...seeds(INSIGHTS_LT_COPY.en, 'ltEn'), ...seeds(INSIGHTS_LT_COPY.ar, 'ltAr')]

  it('finds the seeds', () => expect(all.length).toBeGreaterThan(5))
  it.each(all)('%s names no tool', (_p, text) => {
    for (const n of names) expect(text).not.toContain(n)
  })
})
