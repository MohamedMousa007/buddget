/* eslint-disable @typescript-eslint/no-explicit-any -- test code reads untyped DOM measurements */
import { mkdirSync, appendFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

/** Where frames and the findings log go (QA_SHOTS, default under the git-ignored journeys results folder). */
export const SHOTS = process.env.QA_SHOTS ?? 'e2e/journeys/test-results/tour-shots'
mkdirSync(SHOTS, { recursive: true })

export interface Frame { name: string; url: string; vw: number; vh: number; bar: any; bubble: any; hole: any; target: any; sheetTop: number | null; issues: string[] }

/**
 * One tour frame: screenshot plus measurements of the bar, the bubble, the spotlight ring and the open sheet, and the
 * geometry rules from V5_RULES.md (bubble never over its target or the bar, inside the viewport, ring 6 px out, 12 px on +).
 */
export async function frame(page: Page, name: string, tag = ''): Promise<Frame> {
  await page.waitForTimeout(700)
  const m = await page.evaluate(() => {
    const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null }
    const vis = (q: string) => Array.from(document.querySelectorAll(q)).find((e) => e.getClientRects().length > 0) ?? null
    const bar = vis('.tour-bar')
    const say = vis('.tour-say')
    const hole = vis('[data-tour-hole]')
    const sheets = Array.from(document.querySelectorAll('[role="dialog"][data-modal-layer]'))
    const top = sheets.length ? sheets[sheets.length - 1].getBoundingClientRect().top : null
    // The spotlight's target is whatever element the hole ring surrounds: the visible [data-tour-target] nearest to it.
    const hb = box(hole)
    let target: any = null
    if (hb) {
      let best = 1e9
      for (const e of Array.from(document.querySelectorAll('[data-tour-target]'))) {
        const b = box(e); if (!b) continue
        const d = Math.abs(b.l - hb.l) + Math.abs(b.t - hb.t) + Math.abs(b.r - hb.r) + Math.abs(b.b - hb.b)
        if (d < best) { best = d; target = { id: e.getAttribute('data-tour-target'), ...b } }
      }
    }
    const barText = bar?.textContent?.replace(/\s+/g, ' ').trim() ?? null
    const sayText = say ? { title: say.querySelector('p')?.textContent ?? '', side: say.getAttribute('data-side'), text: say.textContent?.replace(/\s+/g, ' ').trim() ?? '', buttons: Array.from(say.querySelectorAll('button')).map((b) => b.textContent?.trim()) } : null
    const doc = document.documentElement
    return { url: location.pathname, vw: innerWidth, vh: innerHeight, scrollW: doc.scrollWidth, bar: bar ? { ...box(bar), text: barText } : null, bubble: say ? { ...box(say), ...sayText } : null, hole: hb, target, sheetTop: top, dir: doc.dir, theme: doc.classList.contains('dark') ? 'dark' : 'light' }
  })
  const issues: string[] = []
  const { bar, bubble: b, hole: h, vw, vh } = m
  if (m.scrollW > vw + 1) issues.push(`horizontal overflow ${m.scrollW}>${vw}`)
  if (b) {
    if (b.l < -0.5 || b.r > vw + 0.5) issues.push(`bubble outside viewport horizontally (${Math.round(b.l)}..${Math.round(b.r)} of ${vw})`)
    if (b.t < -0.5 || b.b > vh + 0.5) issues.push(`bubble outside viewport vertically (${Math.round(b.t)}..${Math.round(b.b)} of ${vh})`)
    if (bar && b.t < bar.b - 0.5) issues.push(`bubble overlaps the tour bar (bubble top ${Math.round(b.t)} < bar bottom ${Math.round(bar.b)})`)
    if (h && b.side !== 'mid') {
      const over = !(b.r <= h.l || b.l >= h.r || b.b <= h.t || b.t >= h.b)
      if (over) issues.push('bubble overlaps the highlighted target')
    }
    if (m.sheetTop !== null && b.side !== 'mid' && b.b > m.sheetTop + 0.5) issues.push(`bubble overlaps the open sheet (bubble bottom ${Math.round(b.b)} > sheet top ${Math.round(m.sheetTop)})`)
    for (const btn of (await page.locator('.tour-say button').all())) {
      const bb = await btn.boundingBox()
      if (bb && (bb.height < 43.5 || bb.width < 43.5)) issues.push(`bubble button under 44px (${Math.round(bb.width)}x${Math.round(bb.height)})`)
    }
  }
  if (bar) {
    if (Math.abs(bar.t) > 0.5) issues.push(`tour bar not at the top (t=${Math.round(bar.t)})`)
    for (const btn of (await page.locator('.tour-bar button').all())) {
      const bb = await btn.boundingBox()
      if (bb && (bb.height < 43.5 || bb.width < 43.5)) issues.push(`tour bar button under 44px (${Math.round(bb.width)}x${Math.round(bb.height)})`)
    }
  }
  if (h && m.target) {
    const t = m.target
    const out = { l: t.l - h.l, t: t.t - h.t, r: h.r - t.r, b: h.b - t.b }
    const want = t.id === 'fab' || /fab|quick/i.test(t.id) ? 12 : 6
    const bad = Object.values(out).some((v) => Math.abs((v as number) - want) > 1.5)
    if (bad) issues.push(`ring offset ${JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v as number)])))} on "${t.id}" (rule: ${want}px)`)
  }
  if (h && (h.l < -12 || h.t < -12 || h.r > vw + 12 || h.b > vh + 12)) issues.push('highlight ring runs off screen')
  const file = `${SHOTS}/${tag}${name.replace(/[^a-z0-9-]+/gi, '_')}.png`
  await page.screenshot({ path: file })
  const f: Frame = { name, url: m.url, vw, vh, bar: bar?.text ?? null, bubble: b ? { title: b.title, side: b.side, buttons: b.buttons, box: [Math.round(b.l), Math.round(b.t), Math.round(b.r), Math.round(b.b)] } : null, hole: h ? [Math.round(h.l), Math.round(h.t), Math.round(h.r), Math.round(h.b)] : null, target: m.target?.id ?? null, sheetTop: m.sheetTop === null ? null : Math.round(m.sheetTop), issues }
  appendFileSync(`${SHOTS}/${tag}frames.jsonl`, JSON.stringify({ ...f, dir: m.dir, theme: m.theme }) + '\n')
  return f
}
