"use client"

import { useEffect, useRef, useState } from "react"
import { ExternalLink, MapPin, Navigation } from "lucide-react"
import type { StoredBooking } from "@/lib/booking-store"

type RouteStop = { address: string; kind: "pickup" | "delivery"; bookingIds: string[]; customers: string[] }
type RouteSummary = { distanceKm: number; durationMinutes: number; stopCount: number; bookingIds: string[] }
type Props = {
  bookings: StoredBooking[]
  requestId: number
  labels: {
    mapTitle: string
    loading: string
    mapUnavailable: string
    routeUnavailable: string
    waypointsLimit: string
    pickup: string
    delivery: string
    openRoute: string
    continueRoute: string
    segment: string
    routeStart: string
    routeStops: string
  }
  onOptimized: (summary: RouteSummary) => void
  onBusyChange: (busy: boolean) => void
}

const MAX_WAYPOINTS_PER_REQUEST = 25
const mapCenter: google.maps.LatLngLiteral = { lat: 45.5019, lng: -73.5674 }

function makeStops(bookings: StoredBooking[], kind: RouteStop["kind"]): RouteStop[] {
  const grouped = new Map<string, RouteStop>()
  for (const booking of bookings) {
    const address = (kind === "pickup" ? booking.pickup : booking.dropoff).trim()
    if (!address) continue
    const key = address.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ")
    const stop = grouped.get(key)
    if (stop) {
      stop.bookingIds.push(booking.id)
      if (booking.customerName && !stop.customers.includes(booking.customerName)) stop.customers.push(booking.customerName)
    } else {
      grouped.set(key, { address, kind, bookingIds: [booking.id], customers: booking.customerName ? [booking.customerName] : [] })
    }
  }
  return [...grouped.values()]
}

function mapsUrl(stops: RouteStop[]) {
  const waypoints = stops.slice(1, -1).map(stop => stop.address)
  const params = new URLSearchParams({ api: "1", origin: stops[0].address, destination: stops[stops.length - 1].address, travelmode: "driving" })
  if (waypoints.length) params.set("waypoints", waypoints.join("|"))
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

function mapsSegments(stops: RouteStop[]) {
  const segments: RouteStop[][] = []
  for (let start = 0; start < stops.length - 1; start += 4) segments.push(stops.slice(start, start + 5))
  return segments.map(mapsUrl)
}

function getOrderedWaypoints(points: RouteStop[], result: google.maps.routes.Route): RouteStop[] {
  const optimizedOrder = result.optimizedIntermediateWaypointIndices
  const order = optimizedOrder?.length === points.length ? optimizedOrder : points.map((_, index) => index)
  return order.map(index => points[index]).filter((point): point is RouteStop => Boolean(point))
}

async function computeRoute(RouteApi: typeof google.maps.routes.Route, origin: string, destination: string, stops: RouteStop[]) {
  const { routes } = await RouteApi.computeRoutes({
    origin,
    destination,
    intermediates: stops.map(stop => ({ location: stop.address })),
    optimizeWaypointOrder: stops.length > 1,
    travelMode: google.maps.TravelMode.DRIVING,
    routingPreference: "TRAFFIC_AWARE",
    region: "CA",
    fields: ["path", "distanceMeters", "durationMillis", "legs", "optimizedIntermediateWaypointIndices", "viewport"],
  })
  const route = routes?.[0]
  if (!route) throw new Error("NO_ROUTE")
  return route
}

export function DispatchRouteMap({ bookings, requestId, labels, onOptimized, onBusyChange }: Props) {
  const [mapReady, setMapReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orderedStops, setOrderedStops] = useState<RouteStop[]>([])
  const [metrics, setMetrics] = useState<{ distanceKm: number; durationMinutes: number } | null>(null)
  const mapElement = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const routePolylines = useRef<google.maps.Polyline[]>([])
  const markers = useRef<google.maps.Marker[]>([])
  const onOptimizedRef = useRef(onOptimized)
  const onBusyChangeRef = useRef(onBusyChange)
  const bookingsRef = useRef(bookings)
  const bookingSignature = bookings.map(booking => [booking.id, booking.date, booking.time, booking.pickup, booking.dropoff, booking.service, booking.customerName].join("~")).join("||")
  bookingsRef.current = bookings
  onOptimizedRef.current = onOptimized
  onBusyChangeRef.current = onBusyChange

  useEffect(() => {
    let cancelled = false
    let timer = 0
    let attempts = 0
    const routeLines: google.maps.Polyline[] = []
    const routeMarkers: google.maps.Marker[] = []
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

    const fail = (message: string) => {
      if (cancelled) return
      setError(message)
      setLoading(false)
      onBusyChangeRef.current(false)
    }

    if (!key) {
      fail(labels.mapUnavailable)
      return () => { cancelled = true }
    }

    setMapReady(false)
    setLoading(true)
    setError(null)
    setOrderedStops([])
    setMetrics(null)
    onBusyChangeRef.current(true)

    const loadAndOptimize = async () => {
      if (cancelled || !mapElement.current) return
      try {
        const [mapsLibrary, routesLibrary, markerLibrary] = await Promise.all([
          window.google.maps.importLibrary("maps") as Promise<google.maps.MapsLibrary>,
          window.google.maps.importLibrary("routes") as Promise<google.maps.RoutesLibrary>,
          window.google.maps.importLibrary("marker") as Promise<google.maps.MarkerLibrary>,
        ])
        if (cancelled || !mapElement.current) return

        const mapInstance = new mapsLibrary.Map(mapElement.current, {
          center: mapCenter,
          zoom: 11,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
          gestureHandling: "greedy",
        })
        map.current = mapInstance
        setMapReady(true)

        const sourceBookings = [...bookingsRef.current].sort((left, right) => left.time.localeCompare(right.time))
        const pickupBookings = [...sourceBookings].sort((left, right) => Number(right.service === "shop") - Number(left.service === "shop"))
        const pickupStops = makeStops(pickupBookings, "pickup")
        const deliveryStops = makeStops(sourceBookings, "delivery")
        if (!pickupStops.length || !deliveryStops.length) throw new Error("MISSING_ROUTE_STOPS")
        if (pickupStops.length - 2 > MAX_WAYPOINTS_PER_REQUEST || deliveryStops.length - 1 > MAX_WAYPOINTS_PER_REQUEST) throw new Error("MAX_WAYPOINTS_EXCEEDED")

        let orderedPickups = pickupStops
        let pickupResult: google.maps.routes.Route | null = null
        if (pickupStops.length > 1) {
          pickupResult = await computeRoute(routesLibrary.Route, pickupStops[0].address, pickupStops[pickupStops.length - 1].address, pickupStops.slice(1, -1))
          if (cancelled) return
          orderedPickups = [pickupStops[0], ...getOrderedWaypoints(pickupStops.slice(1, -1), pickupResult), pickupStops[pickupStops.length - 1]]
          const lines = pickupResult.createPolylines({ polylineOptions: { strokeColor: "#007e6b", strokeOpacity: 0.9, strokeWeight: 6 } })
          lines.forEach(line => line.setMap(mapInstance))
          routeLines.push(...lines)
        }

        const deliveryIntermediates = deliveryStops.slice(0, -1)
        const deliveryOrigin = orderedPickups[orderedPickups.length - 1].address
        const deliveryDestination = deliveryStops[deliveryStops.length - 1].address
        const deliveryResult = await computeRoute(routesLibrary.Route, deliveryOrigin, deliveryDestination, deliveryIntermediates)
        if (cancelled) return
        const lines = deliveryResult.createPolylines({ polylineOptions: { strokeColor: "#1877f2", strokeOpacity: 0.9, strokeWeight: 6 } })
        lines.forEach(line => line.setMap(mapInstance))
        routeLines.push(...lines)
        const orderedDeliveries = [...getOrderedWaypoints(deliveryIntermediates, deliveryResult), deliveryStops[deliveryStops.length - 1]]
        const allStops = [...orderedPickups, ...orderedDeliveries]
        const bounds = new google.maps.LatLngBounds()
        const pickupLegs = pickupResult?.legs ?? []
        const deliveryLegs = deliveryResult.legs ?? []
        const coordinates: google.maps.LatLngAltitudeLiteral[] = []
        const addCoordinate = (location: google.maps.routes.DirectionalLocation | null | undefined) => {
          if (location) coordinates.push(location.toJSON())
        }
        if (orderedPickups.length > 1 && pickupLegs.length) {
          addCoordinate(pickupLegs[0].startLocation)
          pickupLegs.forEach(leg => addCoordinate(leg.endLocation))
        } else if (deliveryLegs.length) {
          addCoordinate(deliveryLegs[0].startLocation)
        }
        deliveryLegs.forEach(leg => addCoordinate(leg.endLocation))
        if (coordinates.length !== allStops.length) throw new Error("ROUTE_STOPS_MISMATCH")

        allStops.forEach((stop, index) => {
          const position = coordinates[index]
          bounds.extend(position)
          const marker = new markerLibrary.Marker({
            map: mapInstance,
            position,
            title: `${index + 1}. ${stop.kind === "pickup" ? labels.pickup : labels.delivery}: ${stop.address}`,
            label: { text: String(index + 1), color: "#ffffff", fontWeight: "700" },
            icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 12, fillColor: stop.kind === "pickup" ? "#007e6b" : "#1877f2", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
            zIndex: index + 1,
          })
          routeMarkers.push(marker)
        })
        markers.current = routeMarkers
        routePolylines.current = routeLines
        if (!bounds.isEmpty()) mapInstance.fitBounds(bounds, 48)

        const distanceMeters = (pickupResult?.distanceMeters ?? 0) + (deliveryResult.distanceMeters ?? 0)
        const durationSeconds = ((pickupResult?.durationMillis ?? 0) + (deliveryResult.durationMillis ?? 0)) / 1000
        const summary = {
          distanceKm: distanceMeters / 1000,
          durationMinutes: durationSeconds / 60,
          stopCount: allStops.length,
          bookingIds: [...new Set(allStops.flatMap(stop => stop.bookingIds))],
        }
        setOrderedStops(allStops)
        setMetrics({ distanceKm: summary.distanceKm, durationMinutes: summary.durationMinutes })
        setLoading(false)
        onBusyChangeRef.current(false)
        onOptimizedRef.current(summary)
      } catch (cause) {
        if (!cancelled) {
          const detail = cause instanceof Error ? cause.message : ""
          fail(detail === "MAX_WAYPOINTS_EXCEEDED" ? labels.waypointsLimit : labels.routeUnavailable)
        }
      }
    }

    const initialize = () => {
      if (cancelled) return
      if (typeof window.google?.maps?.importLibrary === "function") {
        void loadAndOptimize()
        return
      }
      attempts += 1
      if (attempts > 100) {
        fail(labels.mapUnavailable)
        return
      }
      timer = window.setTimeout(initialize, 80)
    }

    if (!document.querySelector<HTMLScriptElement>(`script[data-google-maps="true"]`)) {
      const script = document.createElement("script")
      script.dataset.googleMaps = "true"
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&libraries=places&loading=async`
      script.async = true
      script.defer = true
      script.onerror = () => fail(labels.mapUnavailable)
      document.head.appendChild(script)
    }
    initialize()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      routeLines.forEach(line => line.setMap(null))
      routeMarkers.forEach(marker => marker.setMap(null))
      routePolylines.current = []
      map.current = null
      markers.current = []
      onBusyChangeRef.current(false)
    }
  }, [bookingSignature, requestId, labels.delivery, labels.mapUnavailable, labels.pickup, labels.routeUnavailable, labels.waypointsLimit])

  const segmentLinks = orderedStops.length > 1 ? mapsSegments(orderedStops) : []
  const formatDuration = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min` : `${Math.round(minutes)} min`

  return <section className="dispatch-route-optimizer" aria-labelledby="dispatch-route-title">
    <div className="dispatch-route-heading"><div><span className="section-kicker">{labels.routeStart}</span><h3 id="dispatch-route-title">{labels.mapTitle}</h3></div>{metrics && <div className="dispatch-route-metrics" aria-live="polite"><strong>{metrics.distanceKm.toFixed(1)} km</strong><span>{formatDuration(metrics.durationMinutes)}</span></div>}</div>
    <div className="dispatch-route-map-wrap">
      <div ref={mapElement} className={`dispatch-route-map${mapReady ? " ready" : ""}`} role="application" aria-label={labels.mapTitle}/>
      {loading && <div className="dispatch-route-map-message" role="status"><span className="dispatch-route-spinner"/>{labels.loading}</div>}
      {error && <div className="dispatch-route-map-message error" role="alert"><MapPin size={17}/>{error}</div>}
    </div>
    {orderedStops.length > 0 && <>
      <div className="dispatch-route-list-head"><strong>{orderedStops.length} {labels.routeStops}</strong><div className="dispatch-route-links">
        {segmentLinks.slice(0, 1).map(url => <a key={url} className="calendar-route-link" href={url} target="_blank" rel="noreferrer"><Navigation size={14}/>{labels.openRoute}<ExternalLink size={12}/></a>)}
        {segmentLinks.slice(1).map((url, index) => <a key={url} className="calendar-route-link secondary" href={url} target="_blank" rel="noreferrer"><Navigation size={13}/>{labels.continueRoute} · {labels.segment} {index + 2}<ExternalLink size={12}/></a>)}
      </div></div>
      <ol className="dispatch-route-stops">{orderedStops.map((stop, index) => <li key={`${stop.kind}-${stop.address}-${index}`}><span className={`dispatch-route-number ${stop.kind}`}>{index + 1}</span><span className="dispatch-route-stop-copy"><strong>{stop.kind === "pickup" ? labels.pickup : labels.delivery}</strong><span>{stop.address}</span>{stop.customers.length > 0 && <small>{stop.customers.join(", ")}</small>}</span></li>)}</ol>
    </>}
  </section>
}
