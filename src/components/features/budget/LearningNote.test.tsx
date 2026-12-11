import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LearningNote } from './LearningNote'

describe('LearningNote', () => {
  it('default keeps its one sentence', () => {
    const out = renderToStaticMarkup(createElement(LearningNote))
    expect(out).toContain('First month')
    expect(out).not.toContain('<span>')
  })
  it('children replace the sentence', () => {
    const out = renderToStaticMarkup(createElement(LearningNote, null, 'Custom line'))
    expect(out).toContain('Custom line')
    expect(out).not.toContain('First month')
  })
  it('why adds a muted second line', () => {
    const out = renderToStaticMarkup(createElement(LearningNote, { why: 'Because estimates' }))
    expect(out).toContain('First month')
    expect(out).toContain('Because estimates')
  })
})
