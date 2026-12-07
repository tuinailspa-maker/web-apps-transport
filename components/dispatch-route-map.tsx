"use client"

import { useEffect, useRef, useState } from "react"
import { ExternalLink, MapPin, Navigation } from "lucide-react"
import type { StoredBooking } from "@/lib/booking-store"

type RouteStop = { address: string; kind: "origin" | "pickup" | "delivery"; bookingIds: string[]; customers: string[] }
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
    startRoute: string
  }
  onOptimized: (summary: RouteSummary) => void
  onBusyChange: (busy: boolean) => void
  onStartTrip: (bookings: StoredBooking[]) => void
}

const MAX_WAYPOINTS_PER_REQUEST = 25
const mapCenter: google.maps.LatLngLiteral = { lat: 45.5019, lng: -73.5674 }
const DEFAULT_ROUTE_ADDRESS = "1570 Rue Saint-Timothée, Montréal, QC"
const genericAddress = /^(me|my location|current location|your location|my address|current position)$/i

function makeStops(bookings: StoredBooking[], kind: "pickup" | "delivery", fallback: string): RouteStop[] {
  const grouped = new Map<string, RouteStop>()
  for (const booking of bookings) {
    const rawAddress = (kind === "pickup" ? booking.pickup : booking.dropoff)?.trim() ?? ""
    const address = !rawAddress || genericAddress.test(rawAddress) ? fallback : rawAddress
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

function vehicleOrigin(): Promise<string> {
  return new Promise(resolve => {
    if (!navigator.geolocation) {
      resolve(DEFAULT_ROUTE_ADDRESS)
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(`${coords.latitude},${coords.longitude}`),
      () => resolve(DEFAULT_ROUTE_ADDRESS),
      { enableHighAccuracy: false, timeout: 2500, maximumAge: 120_000 },
    )
  })
}

type ComputedLeg = { distanceMeters: number; durationSeconds: number; start: google.maps.LatLng; end: google.maps.LatLng }
type ComputedRoute = { legs: ComputedLeg[]; waypointOrder: number[]; draw: (map: google.maps.Map, color: string) => () => void }

function requestDirections(service: google.maps.DirectionsService, RoutesApi: typeof google.maps.routes.Route, origin: string, destination: string, waypoints: RouteStop[]): Promise<ComputedRoute> {
  return new Promise((resolve, reject) => {
    service.route({
      origin,
      destination,
      waypoints: waypoints.map(stop => ({ location: stop.address, stopover: true })),
      optimizeWaypoints: waypoints.length > 1,
      travelMode: google.maps.TravelMode.DRIVING,
      region: "CA",
      unitSystem: google.maps.UnitSystem.METRIC,
    }, (result, status) => {
      const route = result?.routes[0]
      if (status === google.maps.DirectionsStatus.OK && route) {
        resolve({
          legs: route.legs.map(leg => ({ distanceMeters: leg.distance?.value ?? 0, durationSeconds: leg.duration?.value ?? 0, start: leg.start_location, end: leg.end_location })),
          waypointOrder: route.waypoint_order ?? waypoints.map((_, index) => index),
          draw: (map, color) => {
            const renderer = new google.maps.DirectionsRenderer({ map, suppressMarkers: true, preserveViewport: true, polylineOptions: { strokeColor: color, strokeOpacity: 0.9, strokeWeight: 6 } })
            renderer.setDirections(result)
            return () => renderer.setMap(null)
          },
        })
        return
      }
      if (status !== google.maps.DirectionsStatus.REQUEST_DENIED) {
        reject(new Error(status || "NO_ROUTE"))
        return
      }
      void RoutesApi.computeRoutes({
        origin,
        destination,
        intermediates: waypoints.map(stop => ({ location: stop.address })),
        optimizeWaypointOrder: waypoints.length > 1,
        travelMode: google.maps.TravelMode.DRIVING,
        routingPreference: "TRAFFIC_AWARE",
        region: "CA",
        fields: ["path", "distanceMeters", "durationMillis", "legs", "optimizedIntermediateWaypointIndices", "viewport"],
      }).then(({ routes }) => {
        const fallback = routes?.[0]
        const legs = fallback?.legs ?? []
        if (!fallback || !legs.length || legs.some(leg => !leg.startLocation || !leg.endLocation)) {
          reject(new Error("NO_ROUTE"))
          return
        }
        resolve({
          legs: legs.map(leg => ({ distanceMeters: leg.distanceMeters ?? 0, durationSeconds: (leg.durationMillis ?? 0) / 1000, start: new google.maps.LatLng(leg.startLocation!.toJSON()), end: new google.maps.LatLng(leg.endLocation!.toJSON()) })),
          waypointOrder: fallback.optimizedIntermediateWaypointIndices ?? waypoints.map((_, index) => index),
          draw: (map, color) => {
            const polylines = fallback.createPolylines({ polylineOptions: { strokeColor: color, strokeOpacity: 0.9, strokeWeight: 6 } })
            polylines.forEach(polyline => polyline.setMap(map))
            return () => polylines.forEach(polyline => polyline.setMap(null))
          },
        })
      }).catch(reject)
    })
  })
}

function getOrderedStops(points: RouteStop[], result: ComputedRoute) {
  return result.waypointOrder.map(index => points[index]).filter((point): point is RouteStop => Boolean(point))
}

function routeTotals(result: ComputedRoute) {
  return result.legs.reduce((totals, leg) => ({
    distanceMeters: totals.distanceMeters + leg.distanceMeters,
    durationSeconds: totals.durationSeconds + leg.durationSeconds,
  }), { distanceMeters: 0, durationSeconds: 0 })
}

export function DispatchRouteMap({ bookings, requestId, labels, onOptimized, onBusyChange, onStartTrip }: Props) {
  const [mapReady, setMapReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orderedStops, setOrderedStops] = useState<RouteStop[]>([])
  const [metrics, setMetrics] = useState<{ distanceKm: number; durationMinutes: number } | null>(null)
  const mapElement = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const renderers = useRef<google.maps.DirectionsRenderer[]>([])
  const markers = useRef<google.maps.Marker[]>([])
  const onOptimizedRef = useRef(onOptimized)
  const onBusyChangeRef = useRef(onBusyChange)
  const bookingSignature = bookings.map(booking => [booking.id, booking.date, booking.time, booking.pickup, booking.dropoff, booking.service, booking.customerName].join("~")).join("||")
  onOptimizedRef.current = onOptimized
  onBusyChangeRef.current = onBusyChange

  useEffect(() => {
    let cancelled = false
    let timer = 0
    let attempts = 0
    const routeCleanups: (() => void)[] = []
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
        const service = new routesLibrary.DirectionsService()
        const origin = await vehicleOrigin()
        if (cancelled) return

        const sourceBookings = [...bookings].sort((left, right) => left.time.localeCompare(right.time))
        const pickupBookings = [...sourceBookings].sort((left, right) => Number(right.service === "shop") - Number(left.service === "shop"))
        const pickupStops = makeStops(pickupBookings, "pickup", origin)
        const deliveryStops = makeStops(sourceBookings, "delivery", DEFAULT_ROUTE_ADDRESS)
        if (!pickupStops.length || !deliveryStops.length) throw new Error("MISSING_ROUTE_STOPS")
        if (pickupStops.length > MAX_WAYPOINTS_PER_REQUEST + 1 || deliveryStops.length > MAX_WAYPOINTS_PER_REQUEST + 1) throw new Error("MAX_WAYPOINTS_EXCEEDED")

        const lastPickup = pickupStops[pickupStops.length - 1]
        const pickupResult = await requestDirections(service, routesLibrary.Route, origin, lastPickup.address, pickupStops.slice(0, -1))
        if (cancelled) return
        const orderedPickups = [...getOrderedStops(pickupStops.slice(0, -1), pickupResult), lastPickup]
        routeCleanups.push(pickupResult.draw(mapInstance, "#007e6b"))

        const lastDelivery = deliveryStops[deliveryStops.length - 1]
        const deliveryIntermediates = deliveryStops.slice(0, -1)
        const deliveryResult = await requestDirections(service, routesLibrary.Route, lastPickup.address, lastDelivery.address, deliveryIntermediates)
        if (cancelled) return
        const orderedDeliveries = [...getOrderedStops(deliveryIntermediates, deliveryResult), lastDelivery]
        routeCleanups.push(deliveryResult.draw(mapInstance, "#1877f2"))

        const originStop: RouteStop = { address: origin, kind: "origin", bookingIds: [], customers: [] }
        const allStops = [originStop, ...orderedPickups, ...orderedDeliveries]
        const bounds = new google.maps.LatLngBounds()
        const pickupLegs = pickupResult.legs
        const deliveryLegs = deliveryResult.legs
        const coordinates: google.maps.LatLng[] = []
        if (pickupLegs.length) {
          coordinates.push(pickupLegs[0].start)
          pickupLegs.forEach(leg => coordinates.push(leg.end))
        }
        deliveryLegs.forEach(leg => coordinates.push(leg.end))
        if (coordinates.length !== allStops.length) throw new Error("ROUTE_STOPS_MISMATCH")

        allStops.forEach((stop, index) => {
          const position = coordinates[index]
          bounds.extend(position)
          routeMarkers.push(new markerLibrary.Marker({
            map: mapInstance,
            position,
            title: `${index + 1}. ${stop.kind === "origin" ? labels.routeStart : stop.kind === "pickup" ? labels.pickup : labels.delivery}: ${stop.address}`,
            label: { text: String(index + 1), color: "#ffffff", fontWeight: "700" },
            icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 12, fillColor: stop.kind === "origin" ? "#4285f4" : stop.kind === "pickup" ? "#007e6b" : "#1877f2", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
            zIndex: index + 1,
          }))
        })
        renderers.current = []
        markers.current = routeMarkers
        if (!bounds.isEmpty()) mapInstance.fitBounds(bounds, 48)

        const pickupTotals = routeTotals(pickupResult)
        const deliveryTotals = routeTotals(deliveryResult)
        const summary = {
          distanceKm: (pickupTotals.distanceMeters + deliveryTotals.distanceMeters) / 1000,
          durationMinutes: (pickupTotals.durationSeconds + deliveryTotals.durationSeconds) / 60,
          stopCount: allStops.length,
          bookingIds: [...new Set([...orderedPickups, ...orderedDeliveries].flatMap(stop => stop.bookingIds))],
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
      routeCleanups.forEach(cleanup => cleanup())
      routeMarkers.forEach(marker => marker.setMap(null))
      renderers.current = []
      map.current = null
      markers.current = []
      onBusyChangeRef.current(false)
    }
  }, [bookingSignature, requestId, labels.delivery, labels.mapUnavailable, labels.pickup, labels.routeStart, labels.routeUnavailable, labels.waypointsLimit])

  const segmentLinks = orderedStops.length > 1 ? mapsSegments(orderedStops) : []
  const formatDuration = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min` : `${Math.round(minutes)} min`
  const canStartTrip = bookings.some(booking => booking.status === "confirmed")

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
        {canStartTrip && <button type="button" className="calendar-route-link start-route-button" onClick={() => onStartTrip(bookings)}><Navigation size={14}/>{labels.startRoute}</button>}
      </div></div>
      <ol className="dispatch-route-stops">{orderedStops.map((stop, index) => <li key={`${stop.kind}-${stop.address}-${index}`}><span className={`dispatch-route-number ${stop.kind === "origin" ? "pickup" : stop.kind}`}>{index + 1}</span><span className="dispatch-route-stop-copy"><strong>{stop.kind === "origin" ? labels.routeStart : stop.kind === "pickup" ? labels.pickup : labels.delivery}</strong><span>{stop.address}</span>{stop.customers.length > 0 && <small>{stop.customers.join(", ")}</small>}</span></li>)}</ol>
    </>}
  </section>
}
