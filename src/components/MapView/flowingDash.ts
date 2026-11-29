// In multiples of the line's width, as line-dasharray measures them.
const DASH = 3
const GAP = 3
const PERIOD = DASH + GAP
export const DASH_STEPS = 12

// mapbox-gl 1.x has no dash offset, so the dash moves by drawing the same pattern pushed a step further along the line.
// Each arc runs from one stop to the next, so further along is toward the destination.
export function dashAt(step: number): number[] {
  const offset = ((((step % DASH_STEPS) + DASH_STEPS) % DASH_STEPS) * PERIOD) / DASH_STEPS
  if (offset <= GAP) return [0, offset, DASH, GAP - offset]
  return [offset - GAP, GAP, PERIOD - offset, 0]
}
