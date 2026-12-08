"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowDown, ArrowUp, Check, MapPin, Navigation, RefreshCw, ShieldAlert } from "lucide-react"
import type { StoredBooking } from "@/lib/booking-store"

type Language = "EN" | "FR" | "VI"
type Stop = { id: string; label: string; address: string; service: StoredBooking["service"]; kind: "pickup" | "dropoff" }
type Props = {
  booking: StoredBooking
  bookings: StoredBooking[]
  language: Language
  otherTrips: StoredBooking[]
  onFinish: () => void
  onReschedule: (bookingId: string, date: string, time: string) => void
  onCancel: (bookingId: string) => void
  onTransfer: (bookingId: string, trip: StoredBooking) => void
  openRerouteRequest?: number
  isTrafficTarget?: boolean
}

const COPY = {
  EN: { title: "Trip steps", arrivePickup: "Arrive at pickup", arriveDelivery: "Arrive at delivery", finish: "End trip", open: "Open Google Maps", done: "Stop complete", completed: "Trip steps complete", traffic: "Traffic / change route", quickTitle: "Quick route update", remaining: "Remaining stops", update: "Update route", updated: "Route updated. Open the next leg in Google Maps.", reschedule: "Reschedule / Move", order: "Order", date: "New date", time: "New time", saveMove: "Save & notify", cancel: "Cancel order", switchTrip: "Move to another trip", chooseTrip: "Choose an active trip", noTrips: "No other active trips", movedTo: "Order moved to trip", moveUp: "Move stop earlier", moveDown: "Move stop later", fullRoute: "Open optimized route", confirming: "Confirm cancellation? This will release any active card hold." },
  FR: { title: "Étapes du trajet", arrivePickup: "Arriver au ramassage", arriveDelivery: "Arriver à la livraison", finish: "Terminer le trajet", open: "Ouvrir Google Maps", done: "Arrêt terminé", completed: "Étapes terminées", traffic: "Circulation / modifier l’itinéraire", quickTitle: "Mise à jour rapide", remaining: "Arrêts restants", update: "Mettre à jour l’itinéraire", updated: "Itinéraire mis à jour. Ouvrez la prochaine étape dans Google Maps.", reschedule: "Reporter / déplacer", order: "Commande", date: "Nouvelle date", time: "Nouvelle heure", saveMove: "Enregistrer et aviser", cancel: "Annuler la commande", switchTrip: "Déplacer vers un autre trajet", chooseTrip: "Choisir un trajet en cours", noTrips: "Aucun autre trajet en cours", movedTo: "Commande déplacée vers le trajet", moveUp: "Avancer l’arrêt", moveDown: "Reculer l’arrêt", fullRoute: "Ouvrir l’itinéraire optimisé", confirming: "Confirmer l’annulation? La préautorisation sera libérée." },
  VI: { title: "Các chặng chuyến đi", arrivePickup: "Đến điểm đón", arriveDelivery: "Đến điểm giao", finish: "Kết thúc chuyến", open: "Mở Google Maps", done: "Hoàn tất điểm dừng", completed: "Đã hoàn thành các chặng", traffic: "Kẹt xe / Đổi lộ trình", quickTitle: "Cập nhật nhanh lộ trình", remaining: "Điểm dừng còn lại", update: "Cập nhật lộ trình", updated: "Đã cập nhật. Mở chặng tiếp theo trên Google Maps.", reschedule: "Dời lịch / Chuyển giờ", order: "Đơn hàng", date: "Ngày mới", time: "Giờ mới", saveMove: "Lưu & gửi thông báo", cancel: "Hủy đơn", switchTrip: "Chuyển sang chuyến khác", chooseTrip: "Chọn chuyến đang chạy", noTrips: "Không có chuyến đang chạy khác", movedTo: "Đã chuyển đơn sang chuyến", moveUp: "Đưa điểm dừng lên trước", moveDown: "Đưa điểm dừng xuống sau", fullRoute: "Mở lộ trình đã tối ưu", confirming: "Xác nhận hủy đơn? Thao tác sẽ giải phóng khoản giữ thẻ nếu có." },
} satisfies Record<Language, Record<string, string>>

const progressKey = (id: string) => `youber-trip-progress-v2:${id}`
const routeKey = (id: string) => `youber-trip-route-v1:${id}`
const DEFAULT_ROUTE_ADDRESS = "1472 Rue Saint-Timothée, Montréal, QC H2L 3N9"
const GENERIC_ADDRESS = /^(me|my location|current location|your location|my address|current position)$/i

export function DispatchTripFlow({ booking, bookings, language, otherTrips, onFinish, onReschedule, onCancel, onTransfer, openRerouteRequest = 0, isTrafficTarget = false }: Props) {
  const t = COPY[language]
  const routeId = booking.routeTripId ?? booking.id
  const tripBookings = useMemo(() => bookings.filter(item => item.status === "in_progress" && (item.routeTripId ?? item.id) === routeId), [bookings, routeId])
  const [step, setStep] = useState(0)
  const [stops, setStops] = useState<Stop[]>([])
  const [quickOpen, setQuickOpen] = useState(false)
  const [nextDate, setNextDate] = useState(booking.date)
  const [nextTime, setNextTime] = useState(booking.time)
  const [updated, setUpdated] = useState(false)
  const [transferredTo, setTransferredTo] = useState("")
  const [selectedBookingId, setSelectedBookingId] = useState(booking.id)
  const selectedBooking = tripBookings.find(item => item.id === selectedBookingId) ?? booking

  useEffect(() => {
    if (openRerouteRequest > 0) setQuickOpen(true)
  }, [openRerouteRequest])

  useEffect(() => {
    if (!quickOpen || !isTrafficTarget || openRerouteRequest === 0) return
    const frame = window.requestAnimationFrame(() => document.getElementById("traffic-reroute")?.scrollIntoView({ behavior: "smooth", block: "start" }))
    return () => window.cancelAnimationFrame(frame)
  }, [isTrafficTarget, openRerouteRequest, quickOpen])

  const defaults = useMemo<Stop[]>(() => tripBookings.flatMap(item => {
    const customer = item.customerName.trim() ? `${item.customerName}: ` : ""
    const pickupLabel = item.service === "shop" ? (language === "VI" ? "Cửa hàng / điểm mua" : language === "FR" ? "Magasin / achats" : "Store / shopping") : t.arrivePickup
    const rawPickup = item.pickup.trim()
    const rawDropoff = item.dropoff.trim()
    const pickup = !rawPickup || GENERIC_ADDRESS.test(rawPickup) ? DEFAULT_ROUTE_ADDRESS : rawPickup
    const dropoff = !rawDropoff || GENERIC_ADDRESS.test(rawDropoff) ? DEFAULT_ROUTE_ADDRESS : rawDropoff
    return [
      { id: `${item.id}:pickup`, label: `${customer}${pickupLabel}`, address: pickup, service: item.service, kind: "pickup" as const },
      { id: `${item.id}:dropoff`, label: `${customer}${t.arriveDelivery}`, address: dropoff, service: item.service, kind: "dropoff" as const },
    ]
  }), [language, t.arriveDelivery, t.arrivePickup, tripBookings])

  useEffect(() => {
    const savedStep = Number(window.localStorage.getItem(progressKey(routeId)))
    const storedStops = window.localStorage.getItem(routeKey(routeId))
    let initialStops = defaults
    if (storedStops) {
      try {
        const parsed: unknown = JSON.parse(storedStops)
        const stopIds = defaults.map(stop => stop.id)
        if (Array.isArray(parsed) && parsed.length === defaults.length && parsed.every(id => typeof id === "string" && stopIds.includes(id as Stop["id"])) && new Set(parsed).size === defaults.length) {
          initialStops = parsed.map(id => defaults.find(stop => stop.id === id)!).filter(Boolean)
        }
      } catch { /* Use the booking's saved addresses when route data is invalid. */ }
    }
    setStops(initialStops)
    setStep(Number.isInteger(savedStep) && savedStep >= 0 ? Math.min(savedStep, initialStops.length) : 0)
    setNextDate(selectedBooking.date)
    setNextTime(selectedBooking.time)
    if (!tripBookings.some(item => item.id === selectedBookingId)) setSelectedBookingId(booking.id)
  }, [booking.date, booking.id, booking.time, defaults, routeId, selectedBooking.date, selectedBooking.id, selectedBooking.time, selectedBookingId, tripBookings])

  const persistStops = (next: Stop[]) => {
    setStops(next)
    window.localStorage.setItem(routeKey(routeId), JSON.stringify(next.map(stop => stop.id)))
    setUpdated(false)
  }
  const moveStop = (index: number, offset: -1 | 1) => {
    const nextIndex = index + offset
    if (index < step || nextIndex < step || nextIndex >= stops.length) return
    const next = [...stops]
    ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
    persistStops(next)
  }
  const mapsLinks = stops.map((stop, index) => {
    const origin = index === 0 ? DEFAULT_ROUTE_ADDRESS : stops[index - 1].address
    const params = new URLSearchParams({ api: "1", origin, destination: stop.address, travelmode: "driving" })
    return `https://www.google.com/maps/dir/?${params.toString()}`
  })
  const nextUrl = mapsLinks[step]
  const fullRouteUrl = stops.length
    ? (() => {
        const params = new URLSearchParams({ api: "1", origin: DEFAULT_ROUTE_ADDRESS, destination: stops[stops.length - 1].address, travelmode: "driving" })
        const waypoints = stops.slice(0, -1).map(stop => stop.address)
        if (waypoints.length) params.set("waypoints", waypoints.join("|"))
        return `https://www.google.com/maps/dir/?${params.toString()}`
      })()
    : ""
  const advance = () => {
    const next = Math.min(stops.length, step + 1)
    setStep(next)
    window.localStorage.setItem(progressKey(routeId), String(next))
  }
  const currentStop = stops[step]
  const actionLabel = !currentStop ? t.finish : currentStop.service === "shop"
    ? currentStop.kind === "pickup"
      ? language === "VI" ? `Đến chợ mua đồ (Điểm ${step + 1})` : language === "FR" ? `Aller au magasin (arrêt ${step + 1})` : `Go to the store (stop ${step + 1})`
      : language === "VI" ? "Mua đồ xong → Xuất phát giao khách" : language === "FR" ? "Achats terminés → partir livrer" : "Shopping done → depart for delivery"
    : currentStop.kind === "pickup"
      ? language === "VI" ? `Đến đón khách điểm ${step + 1}` : language === "FR" ? `Arriver au ramassage ${step + 1}` : `Arrive to pick up customer ${step + 1}`
      : language === "VI" ? `Đã đón khách điểm ${step + 1} / Trả khách` : language === "FR" ? `Passager pris en charge ${step + 1} / déposer` : `Passenger picked up ${step + 1} / drop off`

  return <section className="dispatch-trip-flow" aria-label={t.title}>
    <div className="dispatch-trip-flow-heading"><div><MapPin size={16}/><strong>{t.title}</strong></div><span>{step >= stops.length ? t.completed : `${step + 1} / ${stops.length}`}</span></div>
    {nextUrl && <a className="button-secondary dispatch-maps-link" href={nextUrl} target="_blank" rel="noreferrer"><Navigation size={15}/>{t.open}</a>}
    <ol className="dispatch-trip-steps">
      {stops.map((stop, index) => <li key={stop.id} className={step > index ? "is-done" : step === index ? "is-current" : ""}><span>{step > index ? <Check size={13}/> : index + 1}</span><span className="dispatch-trip-stop-copy"><strong>{stop.label}</strong><small>{stop.address}</small></span></li>)}
    </ol>
    {step < stops.length ? <button type="button" className="button-secondary" onClick={advance}>{actionLabel}</button> : <button type="button" className="button-primary" onClick={onFinish}>{actionLabel}</button>}
    <button type="button" className="dispatch-reroute-trigger" aria-expanded={quickOpen} onClick={() => setQuickOpen(value => !value)}><ShieldAlert size={15}/>{t.traffic}</button>
    {quickOpen && <section className="dispatch-reroute-panel" id={isTrafficTarget ? "traffic-reroute" : undefined} aria-label={t.quickTitle}>
      <h3>{t.quickTitle}</h3>
      <strong>{t.remaining}</strong>
      <ol className="dispatch-reroute-stops">{stops.map((stop, index) => index >= step && <li key={stop.id}><span><strong>{stop.label}</strong><small>{stop.address}</small></span><div><a href={mapsLinks[index]} aria-label={`${t.open}: ${stop.label}`} target="_blank" rel="noreferrer"><Navigation size={14}/></a><button type="button" aria-label={t.moveUp} disabled={index <= step} onClick={() => moveStop(index, -1)}><ArrowUp size={14}/></button><button type="button" aria-label={t.moveDown} disabled={index >= stops.length - 1} onClick={() => moveStop(index, 1)}><ArrowDown size={14}/></button></div></li>)}</ol>
      {fullRouteUrl && <a className="button-secondary dispatch-maps-link" href={fullRouteUrl} target="_blank" rel="noreferrer"><Navigation size={15}/>{t.fullRoute}</a>}
      <button type="button" className="button-primary" onClick={() => { window.localStorage.setItem(routeKey(routeId), JSON.stringify(stops.map(stop => stop.id))); setUpdated(true) }}><RefreshCw size={14}/>{t.update}</button>
      {updated && <p className="calendar-move-success" role="status">{t.updated}</p>}
      <div className="dispatch-reroute-schedule"><strong>{t.reschedule}</strong>{tripBookings.length > 1 && <label>{t.order}<select value={selectedBookingId} onChange={event => { const item = tripBookings.find(candidate => candidate.id === event.target.value); if (item) { setSelectedBookingId(item.id); setNextDate(item.date); setNextTime(item.time) } }}>{tripBookings.map(item => <option key={item.id} value={item.id}>{item.customerName || item.id.slice(0, 8)}</option>)}</select></label>}<label>{t.date}<input type="date" value={nextDate} onChange={event => setNextDate(event.target.value)}/></label><label>{t.time}<input type="time" value={nextTime} onChange={event => setNextTime(event.target.value)}/></label><button type="button" className="button-secondary" disabled={!nextDate || !nextTime || (nextDate === selectedBooking.date && nextTime === selectedBooking.time)} onClick={() => onReschedule(selectedBooking.id, nextDate, nextTime)}>{t.saveMove}</button></div>
      {tripBookings.length > 1 && <label className="dispatch-reroute-select">{t.order}<select value={selectedBookingId} onChange={event => setSelectedBookingId(event.target.value)}>{tripBookings.map(item => <option key={item.id} value={item.id}>{item.customerName || item.id.slice(0, 8)}</option>)}</select></label>}
      <label className="dispatch-reroute-select">{t.switchTrip}<select value="" onChange={event => { const trip = otherTrips.find(item => item.id === event.target.value); if (trip) { onTransfer(selectedBookingId, trip); setTransferredTo(trip.customerName || trip.id.slice(0, 8)) } }}><option value="" disabled>{otherTrips.length ? t.chooseTrip : t.noTrips}</option>{otherTrips.map(trip => <option key={trip.id} value={trip.id}>{trip.customerName || trip.id.slice(0, 8)} · {trip.date} {trip.time}</option>)}</select></label>
      {transferredTo && <p className="calendar-move-success" role="status">{t.movedTo}: {transferredTo}</p>}
      <button type="button" className="button-secondary dispatch-reroute-cancel" onClick={() => { if (window.confirm(t.confirming)) onCancel(selectedBookingId) }}>{t.cancel}</button>
    </section>}
  </section>
}
