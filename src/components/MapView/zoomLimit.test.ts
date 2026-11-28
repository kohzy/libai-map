import { describe, expect, it } from 'vitest'
import { ASIA, minZoomToFill } from './zoomLimit'

const TILE_SIZE = 512

function mercatorY(lat: number) {
  return Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
}

// The size Asia takes up on screen at a given zoom.
function asiaPixels(zoom: number) {
  const world = TILE_SIZE * 2 ** zoom
  return {
    width: (world * (ASIA.east - ASIA.west)) / 360,
    height:
      (world * (mercatorY(ASIA.north) - mercatorY(ASIA.south))) / (2 * Math.PI),
  }
}

describe('minZoomToFill', () => {
  it.each([
    ['a wide desktop map', 1058, 900],
    ['a tall phone map', 390, 844],
    ['a square map', 600, 600],
  ])('lets %s zoom out only until Asia fills it', (_, width, height) => {
    const asia = asiaPixels(minZoomToFill(width, height))
    expect(asia.width).toBeGreaterThanOrEqual(width - 0.5)
    expect(asia.height).toBeGreaterThanOrEqual(height - 0.5)
    expect(Math.min(asia.width - width, asia.height - height)).toBeLessThan(0.5)
  })

  it('stays within the zoom range mapbox-gl accepts when the map has no size', () => {
    expect(minZoomToFill(0, 0)).toBe(-2)
    expect(minZoomToFill(20, 20)).toBe(-2)
  })

  it('lets a larger map zoom out less far', () => {
    expect(minZoomToFill(2000, 1200)).toBeGreaterThan(minZoomToFill(1000, 600))
  })
})
