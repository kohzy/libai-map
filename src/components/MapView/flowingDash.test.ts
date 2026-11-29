import { describe, expect, it } from 'vitest'
import { DASH_STEPS, dashAt } from './flowingDash'

// Where the dash begins along one repeat of the pattern, measured from the line's start.
function dashStart(pattern: number[]) {
  const period = pattern.reduce((sum, length) => sum + length, 0)
  return (pattern[0] + pattern[1]) % period
}

describe('dashAt', () => {
  it('keeps the same dash and gap at every step', () => {
    const lengths = Array.from({ length: DASH_STEPS }, (_, step) => {
      const pattern = dashAt(step)
      const dashed = pattern.filter((_, i) => i % 2 === 0)
      return {
        period: pattern.reduce((sum, length) => sum + length, 0),
        dash: dashed.reduce((sum, length) => sum + length, 0),
      }
    })
    expect(new Set(lengths.map((l) => l.period)).size).toBe(1)
    expect(new Set(lengths.map((l) => l.dash)).size).toBe(1)
  })

  it('moves the dash toward the end of the line, where the next stop is', () => {
    const period = dashAt(0).reduce((sum, length) => sum + length, 0)
    for (let step = 0; step < DASH_STEPS; step++) {
      const from = dashStart(dashAt(step))
      const to = dashStart(dashAt(step + 1))
      const moved = (to - from + period) % period
      expect(moved).toBeCloseTo(period / DASH_STEPS)
    }
  })

  it('never produces a negative length', () => {
    for (let step = 0; step < DASH_STEPS; step++)
      for (const length of dashAt(step))
        expect(length).toBeGreaterThanOrEqual(0)
  })
})
