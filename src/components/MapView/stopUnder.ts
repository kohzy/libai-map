import { stops } from '@/itinerary'

type PointerFeature = {
  properties: { [name: string]: unknown } | null
  geometry: GeoJSON.Geometry | null
}

const indexByTitle = new Map(
  stops.map((stop, index) => [stop.properties.title, index])
)

// Flags can share a spot on the map, so hovering and clicking both take the topmost one under the pointer.
function stopUnder(features: PointerFeature[] | undefined) {
  const feature = features?.[0]
  const title = feature?.properties?.title
  if (typeof title !== 'string') return null
  const index = indexByTitle.get(title)
  if (index === undefined) return null
  return { index, title, position: stops[index].geometry.coordinates }
}

export { stopUnder }
