// West to Turkey, east past Japan, south to Indonesia, north to Siberia.
export const ASIA = { west: 25, east: 155, south: -12, north: 75 }

// mapbox-gl renders the world as 512px tiles.
const TILE_SIZE = 512
// mapbox-gl's setMinZoom throws below this, which a collapsed map would otherwise ask for.
const MAPBOX_MIN_ZOOM = -2

function mercatorY(lat: number) {
  return Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
}

// The furthest a map of this size can zoom out while Asia still fills it edge to edge.
export function minZoomToFill(width: number, height: number): number {
  const widthShare = (ASIA.east - ASIA.west) / 360
  const heightShare =
    (mercatorY(ASIA.north) - mercatorY(ASIA.south)) / (2 * Math.PI)
  const world = Math.max(width / widthShare, height / heightShare)
  return Math.max(MAPBOX_MIN_ZOOM, Math.log2(world / TILE_SIZE))
}
