"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowDown, ArrowUp, MapPin, Navigation, Route } from "lucide-react"
import type { StoredBooking } from "@/lib/booking-store"

type Language = "EN" | "FR" | "VI"
type Stop = { id: string; bookingId: string; customer: string; kind: "pickup" | "delivery"; address: string }
type Props = {
  bookings: StoredBooking[]
  language: Language
  requestId: number
  labels: Record<string, string>
  onOptimized: (summary: { stopCount: number; bookingIds: string[] }) => void
  onBusyChange: (busy: boolean) => void
  onStartTrip: (bookings: StoredBooking[]) => void
}

const DEFAULT_ADDRESS = "1570 Rue Saint-Timothée, Montréal, QC H2L 3N9"
const GENERIC_ADDRESS = /^(me|my location|current location|your location|my address|current position)$/i
const STORAGE_KEY = "youber-batch-route-order-v2"

const COPY: Record<Language, { pickup: string; delivery: string; origin: string; open: string; openFull: string; update: string; stop: string; stops: string; leg: string; start: string; empty: string; gps: string }> = {
  EN: { pickup: "Pickup / store", delivery: "Delivery", origin: "Current location", open: "Open Google Maps (iPhone)", openFull: "Open full route in Google Maps", update: "Update route", stop: "Stop", stops: "stops", leg: "Leg", start: "Start route", empty: "No confirmed or in-progress bookings for this day.", gps: "GPS location or Montreal default" },
  FR: { pickup: "Prise en charge / magasin", delivery: "Livraison", origin: "Position actuelle", open: "Ouvrir Google Maps (iPhone)", openFull: "Ouvrir le trajet complet dans Google Maps", update: "Mettre à jour l’itinéraire", stop: "Arrêt", stops: "arrêts", leg: "Étape", start: "Démarrer le trajet", empty: "Aucune réservation confirmée ou en cours pour cette journée.", gps: "Position GPS ou adresse par défaut à Montréal" },
  VI: { pickup: "Điểm đón / cửa hàng", delivery: "Điểm giao", origin: "Vị trí hiện tại", open: "Mở Google Maps (iPhone)", openFull: "Mở toàn tuyến trong Google Maps", update: "Cập nhật lộ trình", stop: "Điểm dừng", stops: "điểm dừng", leg: "Chặng", start: "Bắt đầu lộ trình", empty: "Không có đơn đã xác nhận hoặc đang thực hiện trong ngày này.", gps: "Vị trí GPS hoặc địa chỉ mặc định Montreal" },
}

function mapsUrl(origin: string, destination: string, waypoints: string[] = []) {
  const params = new URLSearchParams({ api: "1", origin, destination, travelmode: "driving" })
  if (waypoints.length) params.set("waypoints", waypoints.join("|"))
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

function getDeviceLocation(): Promise<string> {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(DEFAULT_ADDRESS)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(`${coords.latitude},${coords.longitude}`),
      () => resolve(DEFAULT_ADDRESS),
      { enableHighAccuracy: false, timeout: 2500, maximumAge: 120_000 },
    )
  })
}

export function DispatchRouteMap({ bookings, language, requestId, labels, onOptimized, onBusyChange, onStartTrip }: Props) {
  const t = COPY[language]
  const onOptimizedRef = useRef(onOptimized)
  const onBusyChangeRef = useRef(onBusyChange)
  const onStartTripRef = useRef(onStartTrip)
  onOptimizedRef.current = onOptimized
  onBusyChangeRef.current = onBusyChange
  onStartTripRef.current = onStartTrip
  const bookingSignature = bookings.map(item => `${item.id}:${item.date}:${item.time}:${item.pickup}:${item.dropoff}`).join("|")
  const [origin, setOrigin] = useState(DEFAULT_ADDRESS)
  const [stops, setStops] = useState<Stop[]>([])
  const [routeReady, setRouteReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    onBusyChangeRef.current(false)
    void getDeviceLocation().then(location => {
      if (cancelled) return
      setOrigin(location)
      const available = [...bookings].filter(item => item.status === "confirmed" || item.status === "in_progress").sort((a, b) => a.time.localeCompare(b.time))
      const nextStops = available.flatMap(booking => {
        const rawPickup = booking.pickup.trim()
        const rawDropoff = booking.dropoff.trim()
        const pickup = !rawPickup || GENERIC_ADDRESS.test(rawPickup) ? location : rawPickup
        const dropoff = !rawDropoff || GENERIC_ADDRESS.test(rawDropoff) ? DEFAULT_ADDRESS : rawDropoff
        return [
          { id: `${booking.id}:pickup`, bookingId: booking.id, customer: booking.customerName, kind: "pickup" as const, address: pickup },
          { id: `${booking.id}:delivery`, bookingId: booking.id, customer: booking.customerName, kind: "delivery" as const, address: dropoff },
        ]
      })
      let ordered = nextStops
      try {
        const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null") as { signature?: string; ids?: string[] } | null
        if (stored?.signature === bookingSignature && Array.isArray(stored.ids)) {
          ordered = [...nextStops].sort((a, b) => {
            const ai = stored.ids!.indexOf(a.id)
            const bi = stored.ids!.indexOf(b.id)
            return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi)
          })
        }
      } catch { /* Ignore invalid local route order and use the time-sorted bookings. */ }
      setStops(ordered)
      setRouteReady(true)
      onOptimizedRef.current({ stopCount: ordered.length, bookingIds: [...new Set(ordered.map(stop => stop.bookingId))] })
    })
    return () => { cancelled = true }
  }, [bookingSignature, requestId])

  const legUrls = useMemo(() => stops.map((stop, index) => mapsUrl(index === 0 ? origin : stops[index - 1].address, stop.address)), [origin, stops])
  const fullRouteUrl = stops.length ? mapsUrl(origin, stops[stops.length - 1].address, stops.slice(0, -1).map(stop => stop.address)) : ""
  const confirmedBookings = bookings.filter(item => item.status === "confirmed")

  const moveStop = (index: number, offset: -1 | 1) => {
    const destination = index + offset
    if (destination < 0 || destination >= stops.length) return
    const reordered = [...stops]
    ;[reordered[index], reordered[destination]] = [reordered[destination], reordered[index]]
    setStops(reordered)
    setRouteReady(false)
  }

  const saveRoute = () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ signature: bookingSignature, ids: stops.map(stop => stop.id) }))
    setRouteReady(true)
    onOptimizedRef.current({ stopCount: stops.length, bookingIds: [...new Set(stops.map(stop => stop.bookingId))] })
  }

  return <section className="dispatch-route-optimizer" aria-labelledby="dispatch-route-title">
    <div className="dispatch-route-heading"><div><span className="section-kicker">{labels.routeStart}</span><h3 id="dispatch-route-title">{labels.mapTitle}</h3><p>{t.gps}</p></div><div className="dispatch-route-metrics"><strong>{stops.length} {t.stops}</strong><span>{t.origin}: {origin}</span></div></div>
    {stops.length === 0 ? <p className="dispatch-route-map-message">{t.empty}</p> : <>
      <div className="dispatch-route-links">
        {fullRouteUrl && <a className="calendar-route-link" href={fullRouteUrl} target="_blank" rel="noreferrer"><Navigation size={14}/>{t.openFull}</a>}
        {confirmedBookings.length > 0 && <button type="button" className="calendar-route-link start-route-button" onClick={() => onStartTripRef.current(confirmedBookings)}><Route size={14}/>{t.start}</button>}
      </div>
      <ol className="dispatch-route-stops">{stops.map((stop, index) => <li key={stop.id}>
        <span className={`dispatch-route-number ${stop.kind}`}>{index + 1}</span>
        <span className="dispatch-route-stop-copy"><strong>{t.stop} {index + 1} · {stop.kind === "pickup" ? labels.pickup : labels.delivery}</strong><span>{stop.address}</span>{stop.customer && <small>{stop.customer}</small>}
          <span className="dispatch-route-leg"><strong>{t.leg} {index + 1}</strong> · {index === 0 ? origin : stops[index - 1].address} → {stop.address}</span>
          <a className="calendar-route-link" href={legUrls[index]} target="_blank" rel="noreferrer"><Navigation size={14}/>{t.open}</a>
        </span>
        <span className="dispatch-route-reorder"><button type="button" aria-label={`${t.stop} ${index + 1}: move up`} disabled={index === 0} onClick={() => moveStop(index, -1)}><ArrowUp size={14}/></button><button type="button" aria-label={`${t.stop} ${index + 1}: move down`} disabled={index === stops.length - 1} onClick={() => moveStop(index, 1)}><ArrowDown size={14}/></button></span>
      </li>)}</ol>
      <button type="button" className="button-primary" onClick={saveRoute}><Route size={14}/>{t.update}</button>{routeReady && <p className="calendar-move-success" role="status">{labels.optimized}</p>}
    </>}
  </section>
}
