import { describe, expect, it } from 'vitest'

import { TAG_COLORS, colorFor, stageColor } from './tag'

describe('colorFor', () => {
  it('gives the same category the same color every time', () => {
    expect(colorFor('Urgente')).toBe(colorFor('Urgente'))
  })

  it('keeps gray for "nothing here"', () => {
    for (const seed of ['a', 'Vendas', 'Suporte', 'Financeiro', 'x'.repeat(40)]) {
      expect(colorFor(seed)).not.toBe('gray')
      expect(TAG_COLORS).toContain(colorFor(seed))
    }
  })
})

describe('stageColor', () => {
  it('walks the stages in order and wraps around', () => {
    expect(stageColor(0)).toBe('gray')
    expect(stageColor(8)).toBe(stageColor(0))
  })
})
