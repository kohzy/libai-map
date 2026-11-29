import { describe, expect, it } from 'vitest'
import { stops } from '@/itinerary'
import { stopUnder } from './stopUnder'

const feature = (n: number) => ({
  properties: { title: stops[n].properties.title },
  geometry: stops[n].geometry,
})

describe('stopUnder', () => {
  it('picks the topmost flag when several are under the pointer', () => {
    expect(stopUnder([feature(12), feature(3)])).toEqual({
      index: 12,
      title: stops[12].properties.title,
      position: stops[12].geometry.coordinates,
    })
  })

  it('finds nothing when no flag is under the pointer', () => {
    expect(stopUnder(undefined)).toBeNull()
    expect(stopUnder([])).toBeNull()
  })

  it('finds nothing for a feature that is not a stop', () => {
    expect(
      stopUnder([{ properties: { title: 'Nowhere' }, geometry: null }])
    ).toBeNull()
  })
})
