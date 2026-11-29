import mapboxgl from 'mapbox-gl'
import type { AnyLayer, GeoJSONSource } from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useEffect, useRef } from 'react'
import { matchesQuery } from '@/hooks/useMediaQuery'
import {
  bearingFor,
  route,
  routeBounds,
  routeUpTo,
  segmentBounds,
  stopCollection,
} from '@/itinerary'
import type { Segment, Stop } from '@/itinerary'
import { DASH_STEPS, dashAt } from './flowingDash'
import styles from './MapView.module.css'
import { useStopTooltip } from './StopTooltip'
import { stopUnder } from './stopUnder'
import { minZoomToFill } from './zoomLimit'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_API_TOKEN as string | undefined
const MAP_STYLE = 'mapbox://styles/kohzy/ckbwr93pu1e4a1hmw0mltc38t'
const EASE_DURATION_MS = 5000
const ROUTE_PADDING = 64
const SEGMENT_MAX_ZOOM = 9
const INTRO_DURATION_MS = 2500
// How long the dashes take to move one full dash and gap.
const FLOW_PERIOD_MS = 1200
const FLOWING_LAYERS = ['route', 'activeRoute']
// The embassy-15 flag drawn at icon-size 1.5.
const FLAG_SIZE_PX = 22
const JOURNEY_COUNTRIES = ['CN', 'KG']
const NO_SEGMENT: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
}

const layers: AnyLayer[] = [
  {
    id: 'elsewhere',
    type: 'fill',
    source: 'countries',
    'source-layer': 'country_boundaries',
    filter: [
      'all',
      // Disputed areas come once per worldview, listed like "IN,JP,US"; keep a single one.
      [
        'any',
        ['==', ['get', 'worldview'], 'all'],
        ['in', 'US', ['get', 'worldview']],
      ],
      ['!=', ['get', 'disputed'], 'true'],
      ['!', ['match', ['get', 'iso_3166_1'], JOURNEY_COUNTRIES, true, false]],
    ],
    paint: {
      'fill-color': 'hsl(197, 48%, 6%)',
      'fill-opacity': 0.78,
    },
  },
  {
    id: 'route',
    type: 'line',
    source: 'route',
    paint: {
      'line-width': 1.5,
      'line-color': 'rgba(243, 130, 0, 0.5)',
      'line-dasharray': dashAt(0),
    },
  },
  {
    id: 'activeRoute',
    type: 'line',
    source: 'activeRoute',
    paint: {
      'line-width': 8,
      'line-color': '#F38200',
      'line-dasharray': dashAt(0),
    },
  },
  {
    id: 'points',
    type: 'symbol',
    source: 'libaistops',
    layout: {
      'icon-image': 'embassy-15',
      'icon-size': 1.5,
    },
  },
]

type MapViewProps = {
  stop: Stop
  segment: Segment
  started: boolean
  covered: number
  onSelectStop: (index: number) => void
}

type FrameProps = Omit<MapViewProps, 'onSelectStop'>

function paddingFor(
  map: mapboxgl.Map,
  covered: number
): mapboxgl.PaddingOptions {
  const hidden = covered * map.getContainer().clientHeight
  return {
    top: ROUTE_PADDING,
    right: ROUTE_PADDING,
    bottom: ROUTE_PADDING + hidden,
    left: ROUTE_PADDING,
  }
}

function frameView(map: mapboxgl.Map, view: FrameProps, duration: number) {
  const padding = paddingFor(map, view.covered)
  if (view.started)
    map.fitBounds(segmentBounds(view.segment), {
      padding,
      bearing: bearingFor(view.stop),
      // fitBounds in mapbox-gl 1.x frames the map as if it were flat, so a tilt could push a segment's far end off screen.
      pitch: 0,
      maxZoom: SEGMENT_MAX_ZOOM,
      duration,
    })
  else map.fitBounds(routeBounds(), { padding, bearing: 0, pitch: 0, duration })
}

function showView(map: mapboxgl.Map, view: FrameProps) {
  const source = map.getSource('activeRoute') as GeoJSONSource
  source.setData(view.started ? view.segment : NO_SEGMENT)
  frameView(map, view, view.started ? EASE_DURATION_MS : EASE_DURATION_MS / 2)
}

function drawRoute(source: GeoJSONSource): () => void {
  let frame = 0
  const start = performance.now()
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / INTRO_DURATION_MS)
    source.setData(routeUpTo(1 - (1 - t) ** 3))
    if (t < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

function flowDashes(map: mapboxgl.Map): () => void {
  let frame = 0
  let shown = 0
  const tick = (now: number) => {
    const step = Math.floor((now / FLOW_PERIOD_MS) * DASH_STEPS) % DASH_STEPS
    if (step !== shown) {
      shown = step
      for (const layer of FLOWING_LAYERS)
        map.setPaintProperty(layer, 'line-dasharray', dashAt(step))
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

function showStopTitles(
  map: mapboxgl.Map,
  tooltip: Pick<ReturnType<typeof useStopTooltip>, 'show' | 'hide'>,
  wrapper: HTMLElement
) {
  let hovered: string | null = null
  let position: mapboxgl.LngLatLike = [0, 0]
  const flag = {
    getBoundingClientRect: () => {
      const point = map.project(position)
      const canvas = map.getCanvas().getBoundingClientRect()
      return {
        x: canvas.left + point.x - FLAG_SIZE_PX / 2,
        y: canvas.top + point.y - FLAG_SIZE_PX / 2,
        width: FLAG_SIZE_PX,
        height: FLAG_SIZE_PX,
      }
    },
  }
  const hide = () => {
    hovered = null
    wrapper.removeAttribute('data-over-stop')
    tooltip.hide()
  }

  map.on('mousemove', 'points', (event) => {
    const stop = stopUnder(event.features)
    if (!stop || stop.title === hovered) return
    hovered = stop.title
    position = stop.position as [number, number]
    wrapper.setAttribute('data-over-stop', '')
    tooltip.show(stop.title, flag)
  })
  map.on('mouseleave', 'points', hide)
  map.on('movestart', hide)
}

function MapView({
  stop,
  segment,
  started,
  covered,
  onSelectStop,
}: MapViewProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const latestRef = useRef<FrameProps>({ stop, segment, started, covered })
  const onSelectStopRef = useRef(onSelectStop)
  const { tooltip, show, hide } = useStopTooltip()

  useEffect(() => {
    if (!MAPBOX_TOKEN || !containerRef.current || !wrapperRef.current) return

    mapboxgl.accessToken = MAPBOX_TOKEN
    const initial = latestRef.current
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAP_STYLE,
      minZoom: minZoomToFill(
        containerRef.current.clientWidth,
        containerRef.current.clientHeight
      ),
    })
    frameView(map, initial, 0)
    map.addControl(new mapboxgl.NavigationControl(), 'top-right')
    let stopDrawing = () => {}
    let stopFlowing = () => {}

    map.on('load', () => {
      map.addSource('countries', {
        type: 'vector',
        url: 'mapbox://mapbox.country-boundaries-v1',
      })
      map.addSource('libaistops', { type: 'geojson', data: stopCollection })
      const animate = !matchesQuery('(prefers-reduced-motion: reduce)')
      map.addSource('route', {
        type: 'geojson',
        data: animate ? NO_SEGMENT : route,
      })
      map.addSource('activeRoute', {
        type: 'geojson',
        data: initial.started ? initial.segment : NO_SEGMENT,
      })
      layers.forEach((layer) => map.addLayer(layer))
      mapRef.current = map
      if (wrapperRef.current)
        showStopTitles(map, { show, hide }, wrapperRef.current)
      map.on('click', 'points', (event) => {
        const picked = stopUnder(event.features)
        if (picked) onSelectStopRef.current(picked.index)
      })
      if (animate) {
        stopDrawing = drawRoute(map.getSource('route') as GeoJSONSource)
        stopFlowing = flowDashes(map)
      }

      // A step, or a return home, taken while the style was loading has to be applied now.
      const latest = latestRef.current
      if (
        latest.stop !== initial.stop ||
        latest.started !== initial.started ||
        latest.covered !== initial.covered
      )
        showView(map, latest)
    })

    // mapbox-gl 1.x only follows window resizes; the panel and the reader also change this pane's size.
    const observer = new ResizeObserver(() => {
      map.resize()
      const { clientWidth, clientHeight } = map.getContainer()
      map.setMinZoom(minZoomToFill(clientWidth, clientHeight))
    })
    observer.observe(wrapperRef.current)

    return () => {
      observer.disconnect()
      stopDrawing()
      stopFlowing()
      mapRef.current = null
      map.remove()
    }
  }, [show, hide])

  useEffect(() => {
    latestRef.current = { stop, segment, started, covered }
    const map = mapRef.current
    if (!map) return
    showView(map, { stop, segment, started, covered })
  }, [stop, segment, started, covered])

  useEffect(() => {
    onSelectStopRef.current = onSelectStop
  }, [onSelectStop])

  if (!MAPBOX_TOKEN) {
    return (
      <div className={styles.wrapper}>
        <p className={styles.message}>
          The map needs a Mapbox token. Set <code>VITE_MAPBOX_API_TOKEN</code>{' '}
          in <code>.env.local</code> and restart the dev server.
        </p>
      </div>
    )
  }

  return (
    <div ref={wrapperRef} className={styles.wrapper}>
      <div ref={containerRef} className={styles.map} />
      {tooltip}
    </div>
  )
}

export default MapView
