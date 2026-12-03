"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Crosshair, MapPin, Minus, Plus } from "lucide-react"

type Coordinates = { lat: number; lng: number }
type BookingMapProps = {
  pickup: string
  dropoff: string
  language: "EN" | "FR" | "VI"
  labels: { airport: string; downtown: string; costco: string; toronto: string; pickup: string; destination: string; recenter: string; me: string; myLocation: string; locationNotice: string }
  onUseMe: (label: string) => void
}

const cityCenter = { lat: 45.5019, lng: -73.5674 }
const places: Record<string, Coordinates> = {
  "downtown montreal": cityCenter,
  "montréal": cityCenter,
  "montreal": cityCenter,
  "yul airport": { lat: 45.4706, lng: -73.7408 },
  "aéroport yul": { lat: 45.4706, lng: -73.7408 },
  "costco marché central": { lat: 45.5357, lng: -73.6562 },
  "costco marche central": { lat: 45.5357, lng: -73.6562 },
  toronto: { lat: 43.6532, lng: -79.3832 },
}

function getPlaceCoordinates(value: string, currentLocation: Coordinates) {
  const normalized = value.toLowerCase().trim()
  if (normalized.includes("me") || normalized.includes("my location") || normalized.includes("ma position") || normalized.includes("vị trí")) return currentLocation
  return places[normalized] ?? cityCenter
}

export function BookingMap({ pickup, dropoff, language, labels, onUseMe }: BookingMapProps) {
  const [zoom, setZoom] = useState(1)
  const [mapReady, setMapReady] = useState(false)
  const [currentLocation, setCurrentLocation] = useState<Coordinates>(cityCenter)
  const [locationStatus, setLocationStatus] = useState<"locating" | "located" | "fallback">("locating")
  const [isToronto, setIsToronto] = useState(false)
  const mapElement = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const meMarker = useRef<any>(null)
  const pickupMarker = useRef<any>(null)
  const dropoffMarker = useRef<any>(null)
  const routeLine = useRef<any>(null)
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
    const runtime = window as Window & { google?: any }
    let cancelled = false
    const initialize = () => {
      if (cancelled || !runtime.google || !mapElement.current) return
      mapInstance.current = new runtime.google.maps.Map(mapElement.current, {
        center: currentLocation,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "greedy",
      })
      meMarker.current = new runtime.google.maps.Marker({ map: mapInstance.current, position: currentLocation, title: labels.me, label: { text: labels.me, color: "#4285f4", fontWeight: "700" }, icon: { path: runtime.google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#4285f4", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 4 }, zIndex: 10 })
      pickupMarker.current = new runtime.google.maps.Marker({ map: mapInstance.current, title: labels.pickup, label: "P", icon: { path: runtime.google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: "#078a73", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 } })
      dropoffMarker.current = new runtime.google.maps.Marker({ map: mapInstance.current, title: labels.destination, label: "D", icon: { path: runtime.google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: "#263238", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 } })
      routeLine.current = new runtime.google.maps.Polyline({ map: mapInstance.current, geodesic: true, strokeColor: "#4285f4", strokeOpacity: 0.95, strokeWeight: 5 })
      setMapReady(true)
    }
    if (runtime.google?.maps) initialize()
    else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]')
      if (existing) existing.addEventListener("load", initialize, { once: true })
      else {
        const script = document.createElement("script")
        script.dataset.googleMaps = "true"
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleKey)}&v=weekly`
        script.async = true
        script.defer = true
        script.onload = initialize
        script.onerror = () => setMapReady(false)
        document.head.appendChild(script)
      }
    }
    return () => { cancelled = true }
  }, [googleKey, labels.destination, labels.me, labels.pickup])

  useEffect(() => {
    if (!mapReady || !mapInstance.current) return
    const runtime = (window as Window & { google?: any }).google
    if (!runtime) return
    const start = getPlaceCoordinates(pickup, currentLocation)
    const end = getPlaceCoordinates(dropoff, currentLocation)
    const toronto = `${pickup} ${dropoff}`.toLowerCase().includes("toronto")
    setIsToronto(toronto)
    meMarker.current?.setPosition(currentLocation)
    pickupMarker.current?.setPosition(start)
    dropoffMarker.current?.setPosition(end)
    routeLine.current?.setPath([start, end])
    if (pickup.toLowerCase().includes("me") || pickup.toLowerCase().includes("location") || pickup.toLowerCase().includes("position") || pickup.toLowerCase().includes("vị trí")) {
      mapInstance.current.panTo(currentLocation)
    } else if (toronto) {
      const bounds = new runtime.maps.LatLngBounds()
      bounds.extend(start)
      bounds.extend(end)
      mapInstance.current.fitBounds(bounds, 70)
    } else {
      mapInstance.current.panTo(cityCenter)
    }
  }, [mapReady, pickup, dropoff, currentLocation])

  const recenter = useCallback(() => {
    if (mapInstance.current) {
      mapInstance.current.panTo(currentLocation)
      mapInstance.current.setZoom(12)
    }
    setZoom(1)
  }, [currentLocation])
  const zoomIn = () => {
    setZoom(value => Math.min(1.45, value + 0.12))
    if (mapInstance.current) mapInstance.current.setZoom(mapInstance.current.getZoom() + 1)
  }
  const zoomOut = () => {
    setZoom(value => Math.max(0.88, value - 0.12))
    if (mapInstance.current) mapInstance.current.setZoom(mapInstance.current.getZoom() - 1)
  }
  const useMe = () => {
    onUseMe(labels.myLocation)
    recenter()
  }
  const toronto = isToronto || `${pickup} ${dropoff}`.toLowerCase().includes("toronto")
  const start = toronto ? { x: 155, y: 337 } : { x: 494, y: 304 }
  const end = toronto ? { x: 744, y: 251 } : { x: 230, y: 423 }
  const route = toronto ? "M 155 337 C 240 354, 291 369, 365 345 S 505 300, 585 278 S 680 270, 744 251" : `M ${start.x} ${start.y} C 423 275, 367 365, ${end.x} ${end.y}`
  const city = toronto ? "TORONTO" : "MONTRÉAL"
  const locationLabels = language === "FR"
    ? { oldPort: "VIEUX-PORT", downtown: "CENTRE-VILLE", airport: "AÉROPORT YUL", market: "MARCHÉ CENTRAL", mount: "MONT-ROYAL" }
    : language === "VI"
      ? { oldPort: "CẢNG CŨ", downtown: "TRUNG TÂM", airport: "SÂN BAY YUL", market: "CHỢ CENTRAL", mount: "MONT-ROYAL" }
      : { oldPort: "OLD PORT", downtown: "DOWNTOWN", airport: "YUL AIRPORT", market: "MARCHÉ CENTRAL", mount: "MOUNT ROYAL" }

  return <section className="map-stage" aria-label={`${labels.pickup}: ${pickup}; ${labels.destination}: ${dropoff}`}>
    {googleKey && <div ref={mapElement} className={`google-map${mapReady ? " ready" : ""}`} aria-label="Interactive Google map" />}
    {!mapReady && <svg className="map-canvas" viewBox="0 0 900 600" preserveAspectRatio="none" role="img" aria-label={`${city} street map showing route from ${pickup} to ${dropoff}`}>
      <defs>
        <pattern id="street-grid" width="116" height="92" patternUnits="userSpaceOnUse" patternTransform="rotate(-13)"><path d="M 0 12 H 116 M 0 35 H 116 M 0 58 H 116 M 0 81 H 116 M 18 0 V 92 M 53 0 V 92 M 88 0 V 92" fill="none" stroke="#fff" strokeWidth="5" /><path d="M 0 23 H 116 M 0 70 H 116 M 35 0 V 92 M 72 0 V 92" fill="none" stroke="#77858a" strokeWidth="1.5" /></pattern>
        <pattern id="park-grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12 12 0" stroke="#77858a" strokeWidth="1" /></pattern>
        <filter id="pin-shadow" x="-80%" y="-80%" width="260%" height="260%"><feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#172b34" floodOpacity=".2" /></filter>
      </defs>
      <rect width="900" height="600" fill="#f2f5f3" /><rect width="900" height="600" fill="url(#street-grid)" />
      <path d="M0 467 C130 430 212 474 320 442 S520 394 633 431 S801 472 900 427 V600 H0Z" fill="#f2f5f3" /><path d="M0 467 C130 430 212 474 320 442 S520 394 633 431 S801 472 900 427" fill="none" stroke="#77858a" strokeWidth="5" />
      <path d="M58 83 281 128 322 243 166 261Z" fill="url(#park-grid)" stroke="#77858a" strokeWidth="2" /><path d="M621 83 847 117 827 206 656 191Z" fill="url(#park-grid)" stroke="#77858a" strokeWidth="2" /><path d="M129 390 254 373 292 452 164 470Z" fill="#f2f5f3" stroke="#77858a" strokeWidth="2" />
      <g transform={`translate(${450 * (1 - zoom)} ${300 * (1 - zoom)}) scale(${zoom})`} className="map-detail">
        <path d="M110 135 C210 172 252 208 324 216 S440 177 518 208 S650 237 784 208" fill="none" stroke="#77858a" strokeWidth="13" /><path d="M110 135 C210 172 252 208 324 216 S440 177 518 208 S650 237 784 208" fill="none" stroke="#fff" strokeWidth="8" /><path d={route} className="route-line" />
        {!toronto && <><g className="map-label"><rect x="551" y="275" width="110" height="29" rx="8"/><text x="606" y="294">{locationLabels.downtown}</text></g><g className="map-label"><rect x="303" y="221" width="86" height="27" rx="8"/><text x="346" y="239">{locationLabels.mount}</text></g><g className="map-label"><rect x="66" y="436" width="103" height="27" rx="8"/><text x="117" y="454">{locationLabels.airport}</text></g><g className="map-label"><rect x="690" y="126" width="120" height="27" rx="8"/><text x="750" y="144">{locationLabels.market}</text></g><g className="map-label"><rect x="716" y="407" width="94" height="27" rx="8"/><text x="763" y="425">{locationLabels.oldPort}</text></g><circle cx="603" cy="318" r="21" fill="#f2f5f3" /><circle cx="603" cy="318" r="11" fill="none" stroke="#77858a" strokeWidth="2" /><circle cx="118" cy="477" r="19" fill="#f2f5f3" /><path d="M108 477h20m-10-10v20" stroke="#77858a" strokeWidth="2" /></>}
        {toronto && <><g className="map-label"><rect x="73" y="354" width="112" height="29" rx="8"/><text x="129" y="373">{locationLabels.downtown}</text></g><g className="map-label"><rect x="657" y="213" width="100" height="29" rx="8"/><text x="707" y="232">TORONTO</text></g><path d="M170 355 218 300 261 355 306 286 349 335 394 262 436 302 477 240 521 278 569 222 611 262" fill="none" stroke="#77858a" strokeWidth="2" /></>}
        <g filter="url(#pin-shadow)" className="map-pin" transform={`translate(${start.x} ${start.y})`}><circle r="16" fill="#fff"/><circle r="9" fill="#00a88f"/><circle r="3" fill="#fff"/></g>
        <g filter="url(#pin-shadow)" className="map-pin" transform={`translate(${end.x} ${end.y})`}><path d="M0-24c-12 0-19 8-19 19 0 13 19 31 19 31S19 8 19-5C19-16 12-24 0-24Z" fill="#172b34"/><circle cy="-5" r="6" fill="#fff"/></g>
        <g className="me-marker" transform={toronto ? "translate(205 335)" : "translate(430 350)"}><circle className="me-pulse" r="26"/><circle r="15" fill="#fff"/><circle r="10" fill="#4285f4"/><text x="20" y="-12">{labels.me}</text></g>
      </g>
    </svg>}
    <div className="map-city-tag"><span className="map-live-dot"/>{city}<span className="map-city-divider">·</span>{toronto ? "ONTARIO" : "QUÉBEC"}</div>
    {locationStatus === "fallback" && <div className="location-notice" role="status">{labels.locationNotice}</div>}
    <div className="map-controls" aria-label="Map controls"><button onClick={zoomIn} aria-label="Zoom in"><Plus size={17}/></button><button onClick={zoomOut} aria-label="Zoom out"><Minus size={17}/></button><button onClick={recenter} aria-label={labels.recenter}><Crosshair size={16}/></button></div>
    <button className="me-location-button" onClick={useMe}><span className="me-button-dot"/><span><strong>{labels.me}</strong><small>{labels.myLocation}</small></span><Crosshair size={17}/></button>
    <div className="map-legend"><span className="legend-pin pickup-legend"/>{labels.pickup}<span className="legend-pin dropoff-legend"/>{labels.destination}</div>
  </section>
}
