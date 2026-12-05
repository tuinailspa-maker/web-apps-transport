"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Crosshair, Minus, Plus } from "lucide-react"

type Coordinates = { lat: number; lng: number }
type BookingMapProps = {
  pickup: string
  dropoff: string
  labels: {
    pickup: string
    destination: string
    recenter: string
    me: string
    myLocation: string
    locationNotice: string
    route: string
    traffic: string
    mapApiNotice: string
    mapLoading: string
    routeError: string
    directionsUnavailable: string
  }
  pickupInputRef: React.RefObject<HTMLInputElement | null>
  dropoffInputRef: React.RefObject<HTMLInputElement | null>
  onUseMe: (label: string) => void
  onLocationSelect: (value: string, target: "pickup" | "dropoff") => void
  onRouteMetrics: (distanceKm: number, durationMinutes: number) => void
}

const cityCenter: Coordinates = { lat: 45.5019, lng: -73.5674 }

export function BookingMap({ pickup, dropoff, labels, pickupInputRef, dropoffInputRef, onUseMe, onLocationSelect, onRouteMetrics }: BookingMapProps) {
  const [mapReady, setMapReady] = useState(false)
  const [mapsFailed, setMapsFailed] = useState(false)
  const [routeError, setRouteError] = useState<"route" | "api" | null>(null)
  const [currentLocation, setCurrentLocation] = useState<Coordinates>(cityCenter)
  const [locationStatus, setLocationStatus] = useState<"locating" | "located" | "fallback">("locating")
  const [routeSummary, setRouteSummary] = useState<{ distanceKm: number; durationMinutes: number } | null>(null)
  const mapElement = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<google.maps.Map | null>(null)
  const directionsService = useRef<google.maps.DirectionsService | null>(null)
  const directionsRenderer = useRef<google.maps.DirectionsRenderer | null>(null)
  const meMarker = useRef<google.maps.Marker | null>(null)
  const pickupMarker = useRef<google.maps.Marker | null>(null)
  const dropoffMarker = useRef<google.maps.Marker | null>(null)
  const routeBounds = useRef<google.maps.LatLngBounds | null>(null)
  const fallbackPolylines = useRef<google.maps.Polyline[]>([])
  const routeRequestId = useRef(0)
  const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationStatus("fallback")
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCurrentLocation({ lat: coords.latitude, lng: coords.longitude })
        setLocationStatus("located")
      },
      () => setLocationStatus("fallback"),
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60_000 },
    )
  }, [])

  useEffect(() => {
    if (!googleKey || !mapElement.current) return
    let cancelled = false
    const runtime = window as Window & { gm_authFailure?: () => void }
    const previousAuthFailure = runtime.gm_authFailure
    const handleAuthFailure = () => {
      setMapsFailed(true)
      setMapReady(false)
      for (const [input, placeholder] of [[pickupInputRef.current, labels.pickup], [dropoffInputRef.current, labels.destination]] as const) {
        if (!input) continue
        input.disabled = false
        input.placeholder = placeholder
        input.classList.remove("pac-target-input", "gm-err-autocomplete")
        input.style.removeProperty("background-image")
      }
      previousAuthFailure?.()
    }
    runtime.gm_authFailure = handleAuthFailure

    const initialize = async () => {
      if (cancelled || !mapElement.current || typeof window.google?.maps?.importLibrary !== "function") return
      let mapLibrary: google.maps.MapsLibrary
      let routesLibrary: google.maps.RoutesLibrary
      let markerLibrary: google.maps.MarkerLibrary
      try {
        const [maps, routes, markers] = await Promise.all([
          window.google.maps.importLibrary("maps") as Promise<google.maps.MapsLibrary>,
          window.google.maps.importLibrary("routes") as Promise<google.maps.RoutesLibrary>,
          window.google.maps.importLibrary("marker") as Promise<google.maps.MarkerLibrary>,
          window.google.maps.importLibrary("places"),
        ])
        mapLibrary = maps
        routesLibrary = routes
        markerLibrary = markers
      } catch {
        handleAuthFailure()
        return
      }
      if (cancelled || !mapElement.current) return
      const map = new mapLibrary.Map(mapElement.current, {
        center: cityCenter,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "greedy",
      })
      mapInstance.current = map
      directionsService.current = new routesLibrary.DirectionsService()
      directionsRenderer.current = new routesLibrary.DirectionsRenderer({
        map,
        suppressMarkers: true,
        preserveViewport: false,
        polylineOptions: { strokeColor: "#1877f2", strokeOpacity: 0.96, strokeWeight: 7 },
      })
      meMarker.current = new markerLibrary.Marker({
        map,
        position: currentLocation,
        title: labels.me,
        label: { text: labels.me, color: "#4285f4", fontWeight: "700" },
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#4285f4", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 4 },
        zIndex: 10,
      })
      pickupMarker.current = new markerLibrary.Marker({
        map,
        title: labels.pickup,
        label: "P",
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: "#078a73", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
      })
      dropoffMarker.current = new markerLibrary.Marker({
        map,
        title: labels.destination,
        label: "D",
        icon: { path: window.google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: "#dc3545", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
      })
      setMapReady(true)
      setMapsFailed(false)
    }

    let initializationStarted = false
    const initializeWhenReady = () => {
      let attempts = 0
      const checkReady = () => {
        if (cancelled || initializationStarted) return
        if (typeof window.google?.maps?.importLibrary === "function") {
          initializationStarted = true
          void initialize()
          return
        }
        if (attempts >= 80) {
          handleAuthFailure()
          return
        }
        attempts += 1
        window.setTimeout(checkReady, 50)
      }
      checkReady()
    }
    const handleScriptError = () => handleAuthFailure()
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]')
    if (existing) {
      existing.addEventListener("load", initializeWhenReady, { once: true })
      existing.addEventListener("error", handleScriptError, { once: true })
      initializeWhenReady()
    } else {
      const script = document.createElement("script")
      script.dataset.googleMaps = "true"
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleKey)}&v=weekly&libraries=places&loading=async`
      script.async = true
      script.defer = true
      script.onload = initializeWhenReady
      script.onerror = handleScriptError
      document.head.appendChild(script)
    }

    return () => {
      cancelled = true
      if (runtime.gm_authFailure === handleAuthFailure) runtime.gm_authFailure = previousAuthFailure
      directionsRenderer.current?.setMap(null)
      directionsRenderer.current = null
      directionsService.current = null
      mapInstance.current = null
      meMarker.current = null
      pickupMarker.current = null
      dropoffMarker.current = null
    }
  }, [googleKey, labels.destination, labels.me, labels.pickup, pickupInputRef, dropoffInputRef])

  useEffect(() => {
    if (!mapReady) return
    if (!routeBounds.current) mapInstance.current?.setCenter(currentLocation)
    meMarker.current?.setPosition(currentLocation)
  }, [mapReady, currentLocation])

  useEffect(() => {
    const requestId = ++routeRequestId.current
    const service = directionsService.current
    if (!mapReady || !service || !pickup.trim() || !dropoff.trim()) {
      directionsRenderer.current?.set("directions", null)
      setRouteSummary(null)
      return
    }

    const pickupIsCurrent = /^(me|my location|ma position|vị trí|vị trí của tôi)$/i.test(pickup.trim())
    routeBounds.current = null
    fallbackPolylines.current.forEach(polyline => polyline.setMap(null))
    fallbackPolylines.current = []
    directionsRenderer.current?.set("directions", null)
    setRouteSummary(null)
    setRouteError(null)

    const updateMetrics = (distanceMeters: number, durationSeconds: number) => {
      const distanceKm = distanceMeters / 1000
      const durationMinutes = durationSeconds / 60
      setRouteSummary({ distanceKm, durationMinutes })
      onRouteMetrics(distanceKm, durationMinutes)
    }

    const drawRoutesApiFallback = async () => {
      try {
        const { Route } = await google.maps.importLibrary("routes")
        const { routes } = await Route.computeRoutes({
          origin: pickupIsCurrent ? currentLocation : pickup,
          destination: dropoff,
          travelMode: google.maps.TravelMode.DRIVING,
          routingPreference: "TRAFFIC_AWARE",
          departureTime: new Date(Date.now() + 60_000),
          fields: ["path", "distanceMeters", "durationMillis", "viewport"],
        })
        if (requestId !== routeRequestId.current) return
        const route = routes?.[0]
        if (!route?.path?.length || !route.distanceMeters || !route.durationMillis) {
          setRouteError("route")
          return
        }
        const map = mapInstance.current
        if (!map) return
        fallbackPolylines.current = route.createPolylines()
        fallbackPolylines.current.forEach(polyline => {
          polyline.setOptions({ strokeColor: "#1877f2", strokeOpacity: 0.96, strokeWeight: 7 })
          polyline.setMap(map)
        })
        routeBounds.current = route.viewport ?? null
        if (routeBounds.current) map.fitBounds(routeBounds.current, 64)
        updateMetrics(route.distanceMeters, route.durationMillis / 1000)
        pickupMarker.current?.setPosition(route.path[0].toJSON())
        dropoffMarker.current?.setPosition(route.path[route.path.length - 1].toJSON())
      } catch {
        if (requestId === routeRequestId.current) setRouteError("api")
      }
    }

    const timer = window.setTimeout(() => {
      service.route({
        origin: pickupIsCurrent ? currentLocation : pickup,
        destination: dropoff,
        travelMode: google.maps.TravelMode.DRIVING,
        region: "CA",
      }, (result, status) => {
        if (requestId !== routeRequestId.current) return
        if (status !== google.maps.DirectionsStatus.OK || !result) {
          if (status === google.maps.DirectionsStatus.REQUEST_DENIED) {
            void drawRoutesApiFallback()
            return
          }
          setRouteError(status === google.maps.DirectionsStatus.ZERO_RESULTS || status === google.maps.DirectionsStatus.NOT_FOUND || status === google.maps.DirectionsStatus.INVALID_REQUEST ? "route" : "api")
          setRouteSummary(null)
          return
        }

        const legs = result.routes[0]?.legs ?? []
        if (!legs.length || legs.some(leg => !leg.distance || !leg.duration)) {
          setRouteError("route")
          setRouteSummary(null)
          return
        }
        directionsRenderer.current?.setDirections(result)
        routeBounds.current = result.routes[0]?.bounds ?? null
        const distanceMeters = legs.reduce((total, leg) => total + (leg.distance?.value ?? 0), 0)
        const durationSeconds = legs.reduce((total, leg) => total + (leg.duration?.value ?? 0), 0)
        updateMetrics(distanceMeters, durationSeconds)
        pickupMarker.current?.setPosition(legs[0].start_location)
        dropoffMarker.current?.setPosition(legs[legs.length - 1].end_location)
      })
    }, 350)

    return () => window.clearTimeout(timer)
  }, [mapReady, pickup, dropoff, currentLocation, onRouteMetrics])

  useEffect(() => {
    if (!mapReady || !mapElement.current || !mapInstance.current) return
    let resizeFrame = 0
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(resizeFrame)
      resizeFrame = window.requestAnimationFrame(() => {
        if (!mapInstance.current) return
        google.maps.event.trigger(mapInstance.current, "resize")
        if (routeBounds.current) mapInstance.current.fitBounds(routeBounds.current, 64)
      })
    })
    observer.observe(mapElement.current)
    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(resizeFrame)
    }
  }, [mapReady])

  useEffect(() => {
    if (!mapReady || !googleKey || mapsFailed) return
    const listeners = [
      { ref: pickupInputRef, target: "pickup" as const },
      { ref: dropoffInputRef, target: "dropoff" as const },
    ].flatMap(({ ref, target }) => {
      const input = ref.current
      if (!input || !google.maps.places?.Autocomplete) return []
      const autocomplete = new google.maps.places.Autocomplete(input, { fields: ["formatted_address", "name", "place_id"], types: ["geocode"] })
      const listener = autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace()
        const value = place.formatted_address || place.name
        if (value) onLocationSelect(value, target)
      })
      return [listener]
    })
    return () => listeners.forEach(listener => listener.remove())
  }, [googleKey, mapReady, mapsFailed, onLocationSelect, pickupInputRef, dropoffInputRef])

  const recenter = useCallback(() => {
    mapInstance.current?.panTo(currentLocation)
    mapInstance.current?.setZoom(12)
  }, [currentLocation])
  const zoomIn = () => {
    const map = mapInstance.current
    if (map) map.setZoom((map.getZoom() ?? 12) + 1)
  }
  const zoomOut = () => {
    const map = mapInstance.current
    if (map) map.setZoom((map.getZoom() ?? 12) - 1)
  }
  const useMe = () => {
    onUseMe(labels.myLocation)
    recenter()
  }
  const toronto = `${pickup} ${dropoff}`.toLowerCase().includes("toronto")
  const city = toronto ? "TORONTO" : "MONTRÉAL"

  return <section className="map-stage" aria-label={`${labels.pickup}: ${pickup}; ${labels.destination}: ${dropoff}`}>
    <div ref={mapElement} className={`google-map${mapReady ? " ready" : ""}`} role="application" aria-label="Interactive Google map" />
    {(!googleKey || mapsFailed) && <div className="location-notice map-api-notice" role="status">{labels.mapApiNotice}</div>}
    {googleKey && !mapReady && !mapsFailed && <div className="location-notice map-api-notice" role="status">{labels.mapLoading}</div>}
    {mapReady && routeError && <div className="location-notice map-api-notice" role="status">{routeError === "api" ? labels.directionsUnavailable : labels.routeError}</div>}
    {mapReady && locationStatus === "fallback" && <div className="location-notice" role="status">{labels.locationNotice}</div>}

    <div className="map-city-tag"><span className="map-live-dot" />{city}<span className="map-city-divider">·</span>{toronto ? "ONTARIO" : "QUÉBEC"}</div>
    {routeSummary && <div className="map-route-summary" aria-live="polite"><span className="route-summary-dot" /><span>{labels.route}</span><strong>{routeSummary.distanceKm.toFixed(1)} km</strong><i aria-hidden="true">·</i><strong>{routeSummary.durationMinutes >= 60 ? `${Math.floor(routeSummary.durationMinutes / 60)} h ${Math.round(routeSummary.durationMinutes % 60)} min` : `${Math.round(routeSummary.durationMinutes)} min`}</strong><em className="traffic-badge">{labels.traffic}</em></div>}
    <div className="map-controls" aria-label="Map controls"><button type="button" onClick={zoomIn} aria-label="Zoom in"><Plus size={17} /></button><button type="button" onClick={zoomOut} aria-label="Zoom out"><Minus size={17} /></button><button type="button" onClick={recenter} aria-label={labels.recenter}><Crosshair size={16} /></button></div>
    <button className="me-location-button" type="button" onClick={useMe}><span className="me-button-dot" /><span><strong>{labels.me}</strong><small>{labels.myLocation}</small></span><Crosshair size={17} /></button>
    <div className="map-legend"><span className="legend-pin pickup-legend" />{labels.pickup}<span className="legend-pin dropoff-legend" />{labels.destination}</div>
  </section>
}
