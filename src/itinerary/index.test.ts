import { describe, expect, it } from 'vitest'
import {
  activeSegment,
  bearingFor,
  route,
  routeBounds,
  routeUpTo,
  segmentBounds,
  step,
  stops,
} from './index'

const last = stops.length - 1

describe('step', () => {
  it('moves forward with next', () => {
    expect(step(0, 'next')).toBe(1)
    expect(step(37, 'next')).toBe(38)
  })

  it('wraps to the first stop after the last one', () => {
    expect(last).toBe(38)
    expect(step(last, 'next')).toBe(0)
  })

  it('moves back with prev and stays at the first stop', () => {
    expect(step(5, 'prev')).toBe(4)
    expect(step(0, 'prev')).toBe(0)
  })

  it('returns to the first stop with start', () => {
    expect(step(20, 'start')).toBe(0)
  })
})

describe('activeSegment', () => {
  it('is the segment arriving at the stop, or the first segment at the start', () => {
    expect(activeSegment(0)).toBe(route.features[0])
    expect(activeSegment(1)).toBe(route.features[0])
    expect(activeSegment(2)).toBe(route.features[1])
    expect(activeSegment(38)).toBe(route.features[37])
  })
})

describe('route', () => {
  it('has one arc between each pair of consecutive stops', () => {
    expect(route.features).toHaveLength(38)
  })

  it('starts each arc at its origin stop and ends at its destination', () => {
    route.features.forEach((segment, n) => {
      const coords = segment.geometry.coordinates
      expect(coords[0]).toEqual(stops[n].geometry.coordinates)
      expect(coords[coords.length - 1]).toEqual(
        stops[n + 1].geometry.coordinates
      )
    })
  })
})

describe('bearingFor', () => {
  it("uses the stop's own bearing when present", () => {
    expect(bearingFor(stops[0])).toBe(27)
  })

  it('falls back to a bearing of 30 like the original map', () => {
    expect(stops[20].properties.mapbox_bearing).toBeUndefined()
    expect(bearingFor(stops[20])).toBe(30)
  })
})

describe('segmentBounds', () => {
  const contains = (
    [[west, south], [east, north]]: [[number, number], [number, number]],
    [lon, lat]: number[]
  ) => lon >= west && lon <= east && lat >= south && lat <= north

  it('frames both ends of the segment shown at every stop', () => {
    stops.forEach((stop, n) => {
      const bounds = segmentBounds(activeSegment(n))
      const from = n === 0 ? stop : stops[n - 1]
      const to = n === 0 ? stops[1] : stop
      expect(contains(bounds, from.geometry.coordinates), `stop ${n}`).toBe(
        true
      )
      expect(contains(bounds, to.geometry.coordinates), `stop ${n}`).toBe(true)
    })
  })

  it('frames every point along the arc', () => {
    for (const segment of route.features) {
      const bounds = segmentBounds(segment)
      for (const point of segment.geometry.coordinates)
        expect(contains(bounds, point)).toBe(true)
    }
  })

  it('frames Suyab to Qinglian at the first stop', () => {
    const [[west], [east]] = segmentBounds(activeSegment(0))
    expect(west).toBe(stops[0].geometry.coordinates[0])
    expect(east).toBe(stops[1].geometry.coordinates[0])
  })
})

describe('routeBounds', () => {
  it('spans from Suyab in the west to Hangzhou in the east', () => {
    const [[west, south], [east, north]] = routeBounds()
    expect(west).toBe(stops[0].geometry.coordinates[0])
    expect(east).toBe(stops[20].geometry.coordinates[0])
    for (const stop of stops) {
      const [lon, lat] = stop.geometry.coordinates
      expect(lon).toBeGreaterThanOrEqual(west)
      expect(lon).toBeLessThanOrEqual(east)
      expect(lat).toBeGreaterThanOrEqual(south)
      expect(lat).toBeLessThanOrEqual(north)
    }
  })
})

describe('stops', () => {
  it('keeps optional camera values optional', () => {
    expect(stops[0].properties.mapbox_zoom).toBe(5)
    expect(stops[1].properties.mapbox_zoom).toBeUndefined()
  })
})

describe('routeUpTo', () => {
  const pointCount = (fraction: number) =>
    routeUpTo(fraction).features.reduce(
      (sum, feature) => sum + feature.geometry.coordinates.length,
      0
    )

  it('draws nothing at the start and the whole route at the end', () => {
    expect(routeUpTo(0).features).toHaveLength(0)
    expect(routeUpTo(1)).toEqual(route)
  })

  it('draws the journey in order, starting from the first stop', () => {
    const partial = routeUpTo(0.5)
    expect(partial.features.length).toBeGreaterThan(0)
    expect(partial.features.length).toBeLessThan(route.features.length)
    partial.features.slice(0, -1).forEach((feature, n) => {
      expect(feature).toEqual(route.features[n])
    })
    const tip = partial.features[partial.features.length - 1]
    expect(tip.geometry.coordinates[0]).toEqual(
      route.features[partial.features.length - 1].geometry.coordinates[0]
    )
  })

  it('only grows as the fraction grows', () => {
    const counts = [0.1, 0.3, 0.6, 0.9].map(pointCount)
    counts.slice(1).forEach((count, n) => {
      expect(count).toBeGreaterThan(counts[n])
    })
  })
})
