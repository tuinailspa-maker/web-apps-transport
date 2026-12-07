"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, Clock3, GripVertical, Route, Users } from "lucide-react"
import { DispatchRouteMap } from "@/components/dispatch-route-map"
import { bookingBuffer, bookingStartMinutes, bookingWorkDuration, DEFAULT_TRANSFER_BUFFER_MIN, DISPATCH_SETTINGS_KEY, DISPATCH_SETTINGS_UPDATED_EVENT, updateBooking, type DispatchStatus, type StoredBooking } from "@/lib/booking-store"

type Language = "EN" | "FR" | "VI"
type DayStaff = { driver: string; assistant: string; hasAssistant: boolean }
type TimeRange = "full" | "morning" | "afternoon"
type ScheduleSettings = { staffByDate: Record<string, DayStaff>; timeRange: TimeRange; routeOrderByDate: Record<string, string[]> }
type RouteStartRequest = { date: string; bookingIds: string[]; token: number }
type Props = { language: Language; bookings: StoredBooking[]; onBookingsChange: (bookings: StoredBooking[]) => void; onStatusChange: (booking: StoredBooking, status: DispatchStatus) => void; onStartTrip: (bookings: StoredBooking[]) => void; routeStartRequest: RouteStartRequest | null; actionError: string | null }

const COPY = {
  EN: { title: "Appointments", subtitle: "Driver and assistant coverage by day", day: "Day", week: "Week", all: "All", primary: "Driver", assistant: "Assistant", unassigned: "Unassigned", driverName: "Driver name", assistantName: "Assistant name", withAssistant: "Assistant on duty", noAppointments: "No appointments", pending: "Pending", assigned: "Assigned", confirmed: "Assigned", in_progress: "In progress", completed: "Completed", status: "Booking status", conflict: "Time conflict", capacity: "Slot full", conflictDetail: "Driver-only day: another order is already scheduled in this hour.", capacityDetail: "Up to four shopper orders can share this hour with an assistant.", customer: "Customer", service: "Service", prev: "Previous week", next: "Next week", today: "Today", hoursFilter: "Hours", fullDay: "Full day (12 AM – 11 PM)", morningOnly: "Morning (12 AM – 12 PM)", afternoonOnly: "Afternoon / Evening (1 PM – 11 PM)", morning: "Morning · 12 AM–12 PM", afternoon: "Afternoon & evening · 1–11 PM", route: "Route", noDriver: "Set a driver", shopper: "Personal shopper", cargo: "Cargo", noSlot: "No appointments in this hour", assignment: "Assigned to", move: "Move", drag: "Drag to reschedule", cancelMove: "Cancel move", selectMove: "Select an appointment, then choose a destination time.", moved: "Appointment moved.", moveConflict: "This time is already occupied on a driver-only day.", moveCapacity: "An assistant day can group up to four shopper bookings per hour.", dateFormat: "en-CA" },
  FR: { title: "Rendez-vous", subtitle: "Chauffeur et adjoint par journée", day: "Jour", week: "Semaine", all: "Tous", primary: "Chauffeur", assistant: "Adjoint", unassigned: "Sans attribution", driverName: "Nom du chauffeur", assistantName: "Nom de l’adjoint", withAssistant: "Adjoint de service", noAppointments: "Aucun rendez-vous", pending: "En attente", assigned: "Attribué", confirmed: "Attribué", in_progress: "En cours", completed: "Terminé", status: "État de la réservation", conflict: "Conflit d’horaire", capacity: "Créneau complet", conflictDetail: "Sans adjoint, une autre course est déjà prévue à cette heure.", capacityDetail: "Jusqu’à quatre achats personnels peuvent partager cette heure avec un adjoint.", customer: "Client", service: "Service", prev: "Semaine précédente", next: "Semaine suivante", today: "Aujourd’hui", hoursFilter: "Plage horaire", fullDay: "Journée complète (0 h–23 h)", morningOnly: "Matin (0 h–12 h)", afternoonOnly: "Après-midi / soir (13 h–23 h)", morning: "Matin · 0 h–12 h", afternoon: "Après-midi et soir · 13 h–23 h", route: "Itinéraire", noDriver: "Choisir un chauffeur", shopper: "Achats personnels", cargo: "Cargo", noSlot: "Aucun rendez-vous à cette heure", assignment: "Attribué à", move: "Déplacer", drag: "Glisser pour déplacer", cancelMove: "Annuler le déplacement", selectMove: "Sélectionnez un rendez-vous, puis une heure de destination.", moved: "Rendez-vous déplacé.", moveConflict: "Ce créneau est déjà occupé lors d’une journée sans adjoint.", moveCapacity: "Avec un adjoint, jusqu’à quatre achats personnels peuvent partager l’heure.", dateFormat: "fr-CA" },
  VI: { title: "Lịch hẹn", subtitle: "Phân ca tài xế và trợ lý theo ngày", day: "Ngày", week: "Tuần", all: "Tất cả", primary: "Tài xế", assistant: "Trợ lý", unassigned: "Chưa gán", driverName: "Tên tài xế", assistantName: "Tên trợ lý", withAssistant: "Có trợ lý trực", noAppointments: "Không có lịch hẹn", pending: "Chờ xử lý", assigned: "Đã phân công", confirmed: "Đã phân công", in_progress: "Đang thực hiện", completed: "Hoàn tất", status: "Trạng thái đơn", conflict: "Trùng khung giờ", capacity: "Khung giờ đã đầy", conflictDetail: "Ngày chỉ có tài xế: đã có đơn khác trong cùng giờ.", capacityDetail: "Ngày có trợ lý nhận tối đa bốn đơn mua hộ cùng khung giờ.", customer: "Khách hàng", service: "Dịch vụ", prev: "Tuần trước", next: "Tuần sau", today: "Hôm nay", hoursFilter: "Khung giờ", fullDay: "Cả ngày (12 giờ đêm–11 giờ đêm)", morningOnly: "Buổi sáng (12 giờ đêm–12 giờ trưa)", afternoonOnly: "Chiều / tối (1–11 giờ tối)", morning: "Buổi sáng · 12 giờ đêm–12 giờ trưa", afternoon: "Chiều và tối · 1–11 giờ", route: "Lộ trình", noDriver: "Chọn tài xế", shopper: "Mua sắm hộ", cargo: "Chuyển hàng", noSlot: "Không có lịch trong giờ này", assignment: "Người phụ trách", move: "Dời lịch", drag: "Kéo để dời lịch", cancelMove: "Hủy dời lịch", selectMove: "Chọn lịch hẹn, sau đó chọn ngày giờ muốn chuyển đến.", moved: "Đã dời lịch hẹn.", moveConflict: "Khung giờ này đã có đơn trong ngày chỉ có tài xế.", moveCapacity: "Ngày có trợ lý có thể gom tối đa bốn đơn mua hộ mỗi giờ.", dateFormat: "vi-VN" },
} satisfies Record<Language, Record<string, string>>

const STATUS_ORDER: DispatchStatus[] = ["pending", "assigned", "in_progress", "completed"]
const DEFAULT_STAFF: DayStaff = { driver: "Primary Driver", assistant: "Assistant", hasAssistant: false }
const parseDate = (value: string) => new Date(`${value}T00:00:00`)
const addDays = (date: Date, amount: number) => { const next = new Date(date); next.setDate(next.getDate() + amount); return next }
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
const hourLabel = (hour: number, language: Language) => {
  if (language === "VI") return hour === 0 ? "12:00 AM" : hour < 12 ? `${hour}:00 AM` : hour === 12 ? "12:00 PM" : `${hour - 12}:00 PM`
  const value = hour % 12 || 12
  return `${value}:00 ${hour < 12 ? "AM" : "PM"}`
}
const getDispatchStatus = (booking: StoredBooking): DispatchStatus => booking.dispatchStatus ?? (booking.status === "confirmed" ? "assigned" : booking.status === "cancelled" ? "pending" : booking.status)
const ROUTE_COPY = {
  EN: { autoRoute: "Batch & optimize route", optimizing: "Optimizing route…", optimized: "Route optimized", openRoute: "Open Route in Google Maps ↗", continueRoute: "Open next segment", segment: "Segment", pickup: "Pickup / store", delivery: "Delivery", mapTitle: "Optimized route", loading: "Calculating the driving route…", mapUnavailable: "Google Maps is unavailable. Check the Maps JavaScript API key and enabled APIs.", routeUnavailable: "A route could not be calculated. Check the addresses and Google Maps Directions access.", waypointsLimit: "This batch exceeds Google Maps’ waypoint limit. Split it into smaller batches.", startRoute: "Start Optimized Route", routeStart: "Starts at the driver’s current location", routeStops: "route stops", booking: "booking", bookings: "bookings", stop: "Stop", stops: "stops", total: "Route estimate", distance: "km", duration: "min", work: "work", buffer: "buffer", shopping: "shopping", travel: "travel", loadingWork: "loading", cluster: "Cluster", previousStop: "Move stop up", nextStop: "Move stop down" },
  FR: { autoRoute: "Grouper et optimiser l’itinéraire", optimizing: "Optimisation de l’itinéraire…", optimized: "Itinéraire optimisé", openRoute: "Ouvrir l’itinéraire dans Google Maps ↗", continueRoute: "Ouvrir le segment suivant", segment: "Segment", pickup: "Prise en charge / magasin", delivery: "Livraison", mapTitle: "Itinéraire optimisé", loading: "Calcul de l’itinéraire…", mapUnavailable: "Google Maps est indisponible. Vérifiez la clé API Maps JavaScript et les API activées.", routeUnavailable: "Impossible de calculer l’itinéraire. Vérifiez les adresses et l’accès à Google Maps Directions.", waypointsLimit: "Ce groupe dépasse la limite d’étapes Google Maps. Divisez-le en groupes plus petits.", startRoute: "Démarrer l’itinéraire optimisé", routeStart: "Départ à la position actuelle du chauffeur", routeStops: "arrêts", booking: "réservation", bookings: "réservations", stop: "Arrêt", stops: "arrêts", total: "Estimation du trajet", distance: "km", duration: "min", work: "service", buffer: "marge", shopping: "magasinage", travel: "trajet", loadingWork: "chargement", cluster: "Groupe", previousStop: "Monter l’arrêt", nextStop: "Descendre l’arrêt" },
  VI: { autoRoute: "Gộp đơn & Sắp xếp lộ trình", optimizing: "Đang tối ưu lộ trình…", optimized: "Đã tối ưu lộ trình", openRoute: "Mở lộ trình trên Google Maps ↗", continueRoute: "Mở chặng tiếp theo", segment: "Chặng", pickup: "Điểm lấy hàng / cửa hàng", delivery: "Điểm giao hàng", mapTitle: "Lộ trình đã tối ưu", loading: "Đang tính tuyến đường…", mapUnavailable: "Google Maps hiện không khả dụng. Hãy kiểm tra API key và các API đã bật.", routeUnavailable: "Không thể tính lộ trình. Hãy kiểm tra địa chỉ và quyền truy cập Google Maps Directions.", waypointsLimit: "Lô này vượt quá giới hạn điểm dừng của Google Maps. Hãy chia thành các lô nhỏ hơn.", startRoute: "Bắt đầu chuyến theo lộ trình tối ưu", routeStart: "Bắt đầu tại vị trí hiện tại của tài xế", routeStops: "điểm dừng", booking: "đơn hàng", bookings: "đơn hàng", stop: "Điểm dừng", stops: "điểm dừng", total: "Ước tính tuyến", distance: "km", duration: "phút", work: "dịch vụ", buffer: "dự phòng", shopping: "mua sắm", travel: "di chuyển", loadingWork: "bốc xếp", cluster: "Cụm", previousStop: "Đưa điểm dừng lên", nextStop: "Đưa điểm dừng xuống" },
} satisfies Record<Language, Record<string, string>>
const addressTokens = (value: string) => value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(token => token.length > 2 && !["street", "avenue", "boulevard", "rue", "montreal", "montreal", "quebec", "qc", "road", "drive", "north", "south", "east", "west"].includes(token))
const addressAffinity = (left: string, right: string) => {
  const a = new Set(addressTokens(left))
  const b = new Set(addressTokens(right))
  if (!a.size || !b.size) return 0
  const shared = [...a].filter(token => b.has(token)).length
  return shared / new Set([...a, ...b]).size
}

export function AppointmentDispatchCalendar({ language, bookings, onBookingsChange, onStatusChange, onStartTrip, routeStartRequest, actionError }: Props) {
  const t = COPY[language]
  const [settings, setSettings] = useState<ScheduleSettings>({ staffByDate: {}, timeRange: "full", routeOrderByDate: {} })
  const [view, setView] = useState<"day" | "week">("week")
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)
  const [moveMode, setMoveMode] = useState(false)
  const [draggedBookingId, setDraggedBookingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [moveMessage, setMoveMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [routeRequestedDate, setRouteRequestedDate] = useState<string | null>(null)
  const [routeRequestId, setRouteRequestId] = useState(0)
  const [routeBusy, setRouteBusy] = useState(false)
  const [routeMetrics, setRouteMetrics] = useState<{ date: string; distanceKm: number; durationMinutes: number; stopCount: number } | null>(null)
  const [routeStartBookingIds, setRouteStartBookingIds] = useState<string[] | null>(null)

  useEffect(() => {
    if (!routeStartRequest) return
    setSelectedDate(routeStartRequest.date)
    setView("day")
    setRouteStartBookingIds(routeStartRequest.bookingIds)
    setRouteRequestedDate(routeStartRequest.date)
    setRouteMetrics(null)
    setRouteRequestId(id => id + 1)
  }, [routeStartRequest?.token])

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(DISPATCH_SETTINGS_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<ScheduleSettings>
        const timeRange = parsed.timeRange === "morning" || parsed.timeRange === "afternoon" ? parsed.timeRange : "full"
        setSettings({ staffByDate: parsed.staffByDate && typeof parsed.staffByDate === "object" ? parsed.staffByDate : {}, timeRange, routeOrderByDate: parsed.routeOrderByDate && typeof parsed.routeOrderByDate === "object" ? parsed.routeOrderByDate : {} })
      }
    } catch { setSettings({ staffByDate: {}, timeRange: "full", routeOrderByDate: {} }) }
  }, [])

  const saveSettings = (next: ScheduleSettings) => {
    setSettings(next)
    window.localStorage.setItem(DISPATCH_SETTINGS_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(DISPATCH_SETTINGS_UPDATED_EVENT))
  }
  const startDate = useMemo(() => parseDate(selectedDate), [selectedDate])
  const rangeStart = view === "week" ? addDays(startDate, -startDate.getDay()) : startDate
  const dates = Array.from({ length: view === "week" ? 7 : 1 }, (_, index) => addDays(rangeStart, index))
  const weekdayFormatter = new Intl.DateTimeFormat(t.dateFormat, { weekday: "short" })
  const dayNumberFormatter = new Intl.DateTimeFormat("en-CA", { day: "2-digit" })
  const monthFormatter = new Intl.DateTimeFormat(t.dateFormat, { month: "long", year: "numeric" })
  const hours = settings.timeRange === "morning"
    ? Array.from({ length: 13 }, (_, index) => index)
    : settings.timeRange === "afternoon"
      ? Array.from({ length: 11 }, (_, index) => index + 13)
      : Array.from({ length: 24 }, (_, index) => index)
  const activeBookings = useMemo(() => bookings.filter(booking => booking.status !== "cancelled"), [bookings])
  const rangeTitle = monthFormatter.format(startDate)
  const moveRange = (amount: number) => setSelectedDate(dateKey(addDays(startDate, amount * (view === "week" ? 7 : 1))))
  const staffFor = (key: string) => settings.staffByDate[key] ?? DEFAULT_STAFF
  const routeForDate = (key: string) => {
    const dayBookings = activeBookings.filter(booking => booking.date === key)
    const order = settings.routeOrderByDate[key] ?? []
    return [...dayBookings].sort((a, b) => {
      const timeOrder = a.time.localeCompare(b.time)
      if (timeOrder !== 0) return timeOrder
      const aIndex = order.indexOf(a.id)
      const bIndex = order.indexOf(b.id)
      if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex
      if (aIndex >= 0) return -1
      if (bIndex >= 0) return 1
      return 0
    })
  }
  const autoRouteForDate = (key: string) => {
    setRouteStartBookingIds(null)
    setRouteRequestedDate(key)
    setRouteMetrics(null)
    setMoveMessage(null)
    setRouteRequestId(id => id + 1)
  }
  const moveRouteStop = (key: string, bookingId: string, offset: -1 | 1) => {
    const dayRoute = routeForDate(key)
    const current = dayRoute.map(booking => booking.id)
    const index = current.indexOf(bookingId)
    const nextIndex = index + offset
    if (index < 0 || nextIndex < 0 || nextIndex >= current.length || dayRoute[index].time.slice(0, 2) !== dayRoute[nextIndex].time.slice(0, 2)) return
    ;[current[index], current[nextIndex]] = [current[nextIndex], current[index]]
    saveSettings({ ...settings, routeOrderByDate: { ...settings.routeOrderByDate, [key]: current } })
  }
  const dayRoute = routeForDate(selectedDate)
  const routeCandidates = useMemo(() => {
    if (routeStartBookingIds) {
      return routeStartBookingIds.map(id => activeBookings.find(booking => booking.id === id)).filter((booking): booking is StoredBooking => Boolean(booking))
    }
    const confirmedForDay = activeBookings.filter(booking => booking.date === selectedDate && booking.status === "confirmed").sort((left, right) => left.time.localeCompare(right.time))
    const selectedBooking = confirmedForDay.find(booking => booking.id === selectedBookingId)
    const targetHour = selectedBooking?.time.slice(0, 2) ?? confirmedForDay[0]?.time.slice(0, 2)
    return targetHour ? confirmedForDay.filter(booking => booking.time.slice(0, 2) === targetHour) : []
  }, [activeBookings, routeStartBookingIds, selectedBookingId, selectedDate])
  const routeClusters: { bookings: StoredBooking[]; addresses: string[] }[] = []
  for (const booking of dayRoute) {
    const addresses = [booking.pickup, booking.dropoff].filter(Boolean)
    const matchingCluster = routeClusters.find(cluster => cluster.addresses.some(existing => addresses.some(address => addressAffinity(existing, address) >= 0.2)))
    if (matchingCluster) {
      matchingCluster.bookings.push(booking)
      matchingCluster.addresses.push(...addresses)
    } else routeClusters.push({ bookings: [booking], addresses })
  }
  const routeClusterLabel = new Map(routeClusters.flatMap((cluster, index) => cluster.bookings.length > 1 ? cluster.bookings.map(booking => [booking.id, `${ROUTE_COPY[language].cluster} ${index + 1}`] as const) : []))
  const updateStaff = (key: string, changes: Partial<DayStaff>) => {
    saveSettings({ ...settings, staffByDate: { ...settings.staffByDate, [key]: { ...staffFor(key), ...changes } } })
    if (changes.hasAssistant === false) {
      let nextBookings = bookings
      bookings.filter(booking => booking.date === key && booking.assignedDriver === "assistant").forEach(booking => {
        nextBookings = updateBooking(booking.id, { assignedDriver: "primary", assistantSupport: false })
      })
      if (nextBookings !== bookings) onBookingsChange(nextBookings)
    }
  }
  const setAssistantSupport = (booking: StoredBooking, checked: boolean) => onBookingsChange(updateBooking(booking.id, { assistantSupport: checked }))
  const assignDriver = (booking: StoredBooking, value: string) => {
    const assignedDriver = value === "unassigned" ? null : value as "primary" | "assistant"
    onBookingsChange(updateBooking(booking.id, { assignedDriver, dispatchStatus: assignedDriver ? "assigned" : "pending" }))
  }
  const changeStatus = (booking: StoredBooking, status: DispatchStatus) => {
    if (status === "pending" || status === "assigned") {
      onBookingsChange(updateBooking(booking.id, { dispatchStatus: status, ...(status === "pending" ? { assignedDriver: null } : {}) }))
    } else onStatusChange(booking, status)
  }
  const slotWarning = (date: string, hour: number, items: StoredBooking[]) => {
    const crew = staffFor(date)
    const dayBookings = activeBookings.filter(item => item.date === date)
    const shoppersAtHour = dayBookings.filter(item => item.service === "shop" && Number(item.time.split(":")[0]) === hour)
    if (crew.hasAssistant && shoppersAtHour.length > 4) return { title: t.capacity, detail: t.capacityDetail }
    const conflictingBookings = dayBookings.some((booking, index) => dayBookings.slice(index + 1).some(other => {
      const firstStart = bookingStartMinutes(booking)
      const secondStart = bookingStartMinutes(other)
      const firstEnd = firstStart + bookingWorkDuration(booking) + bookingBuffer(booking)
      const secondEnd = secondStart + bookingWorkDuration(other) + bookingBuffer(other)
      const overlapsWithTransferGap = firstStart < secondEnd + DEFAULT_TRANSFER_BUFFER_MIN && firstEnd + DEFAULT_TRANSFER_BUFFER_MIN > secondStart
      const grouped = crew.hasAssistant && booking.service === "shop" && other.service === "shop" && Number(booking.time.split(":")[0]) === Number(other.time.split(":")[0]) && shoppersAtHour.length <= 4
      return overlapsWithTransferGap && !grouped && (Number(booking.time.split(":")[0]) === hour || Number(other.time.split(":")[0]) === hour)
    }))
    return conflictingBookings ? { title: t.conflict, detail: t.conflictDetail } : null
  }
  const moveBookingToSlot = (bookingId: string, date: string, hour: number) => {
    const booking = bookings.find(item => item.id === bookingId)
    if (!booking) return
    const targetItems = activeBookings.filter(item => item.id !== bookingId && item.date === date && Number(item.time.split(":")[0]) === hour)
    const crew = staffFor(date)
    if (targetItems.length) {
      const canGroupShoppers = crew.hasAssistant && booking.service === "shop" && targetItems.every(item => item.service === "shop")
      if (!canGroupShoppers) {
        setMoveMessage({ text: t.moveConflict, error: true })
        return
      }
      if (targetItems.length >= 4) {
        setMoveMessage({ text: t.moveCapacity, error: true })
        return
      }
    }
    const minutes = booking.time.split(":")[1] ?? "00"
    onBookingsChange(updateBooking(bookingId, { date, time: `${String(hour).padStart(2, "0")}:${minutes}` }))
    setSelectedBookingId(null)
    setMoveMode(false)
    setMoveMessage({ text: t.moved, error: false })
  }
  const handleDrop = (event: React.DragEvent<HTMLDivElement>, date: string, hour: number) => {
    event.preventDefault()
    const bookingId = event.dataTransfer.getData("text/booking-id") || event.dataTransfer.getData("text/plain") || draggedBookingId
    if (bookingId) moveBookingToSlot(bookingId, date, hour)
    setDropTarget(null)
    setDraggedBookingId(null)
  }

  return <section className="appointment-calendar square-calendar" aria-labelledby="appointment-calendar-title">
    <div className="square-calendar-heading">
      <div className="square-calendar-spacer" />
      <div className="appointment-view-toggle" role="group" aria-label={t.title}>{(["day", "week"] as const).map(item => <button key={item} type="button" className={view === item ? "active" : ""} aria-pressed={view === item} onClick={() => setView(item)}>{t[item]}</button>)}</div>
    </div>
    <div className="square-calendar-toolbar">
      <div className="appointment-date-nav"><button type="button" onClick={() => moveRange(-1)} aria-label={t.prev}><ArrowLeft size={15}/></button><button type="button" onClick={() => setSelectedDate(dateKey(new Date()))}>{t.today}</button><button type="button" onClick={() => moveRange(1)} aria-label={t.next}><ArrowRight size={15}/></button><label className="sr-only" htmlFor="appointment-date">{t.title}</label><input id="appointment-date" type="date" value={selectedDate} onChange={event => setSelectedDate(event.target.value)}/></div>
      <div className="calendar-toolbar-actions">
        <button className="calendar-hours-toggle auto-route-button" type="button" onClick={() => autoRouteForDate(selectedDate)} disabled={!routeCandidates.length || routeBusy}><Route size={14}/>{routeBusy ? ROUTE_COPY[language].optimizing : ROUTE_COPY[language].autoRoute}</button>
        {selectedBookingId && <button className="calendar-hours-toggle" type="button" aria-pressed={moveMode} onClick={() => { setMoveMode(!moveMode); setMoveMessage(null) }}>{moveMode ? t.cancelMove : t.move}</button>}
      </div>
    </div>
    {dayRoute.length > 0 && <div className="calendar-route-summary" aria-live="polite"><div><strong>{ROUTE_COPY[language].total} · {selectedDate}</strong><span>{routeMetrics?.date === selectedDate ? routeMetrics.stopCount : dayRoute.length} {routeMetrics?.date === selectedDate ? (routeMetrics.stopCount === 1 ? ROUTE_COPY[language].stop : ROUTE_COPY[language].stops) : (dayRoute.length === 1 ? ROUTE_COPY[language].booking : ROUTE_COPY[language].bookings)}</span>{routeMetrics?.date === selectedDate && <><span>{routeMetrics.distanceKm.toFixed(1)} {ROUTE_COPY[language].distance}</span><span>{Math.round(routeMetrics.durationMinutes)} {ROUTE_COPY[language].duration}</span></>}</div></div>}
    {routeRequestedDate === selectedDate && routeCandidates.length > 0 && <DispatchRouteMap bookings={routeCandidates} requestId={routeRequestId} labels={ROUTE_COPY[language]} onStartTrip={onStartTrip} onBusyChange={setRouteBusy} onOptimized={summary => {
      saveSettings({ ...settings, routeOrderByDate: { ...settings.routeOrderByDate, [selectedDate]: summary.bookingIds } })
      setRouteMetrics({ date: selectedDate, distanceKm: summary.distanceKm, durationMinutes: summary.durationMinutes, stopCount: summary.stopCount })
      setMoveMessage({ text: ROUTE_COPY[language].optimized, error: false })
    }} />}
    {moveMode && <p className="calendar-move-hint" role="status">{t.selectMove}</p>}
    {moveMessage && <p className={moveMessage.error ? "form-error" : "calendar-move-success"} role={moveMessage.error ? "alert" : "status"}>{moveMessage.text}</p>}
    {actionError && <p className="form-error" role="alert">{actionError}</p>}
    <div className="calendar-scroll" role="region" aria-label={t.title} tabIndex={0}>
      <div className={`calendar-grid${view === "day" ? " is-day-view" : ""}`} style={{ "--calendar-columns": dates.length } as React.CSSProperties}>
        <div className="calendar-month-head"><h2 id="appointment-calendar-title">{rangeTitle}</h2><label className="calendar-time-filter"><span>{t.hoursFilter}</span><select value={settings.timeRange} onChange={event => saveSettings({ ...settings, timeRange: event.target.value as TimeRange })}><option value="full">{t.fullDay}</option><option value="morning">{t.morningOnly}</option><option value="afternoon">{t.afternoonOnly}</option></select></label></div>
        <div className="calendar-corner" aria-hidden="true"><CalendarDays size={15}/></div>
        {dates.map(date => {
          const key = dateKey(date)
          const crew = staffFor(key)
          return <div className={`calendar-day-head${key === dateKey(new Date()) ? " is-today" : ""}`} key={`head-${key}`}>
            <button className="calendar-day-select" type="button" onClick={() => { setSelectedDate(key); setView("day") }}><strong>{dayNumberFormatter.format(date)}</strong><span>{weekdayFormatter.format(date)}</span></button>
            <label className="calendar-staff-field"><Users size={13}/><span className="sr-only">{t.driverName}</span><input value={crew.driver} aria-label={`${t.driverName} · ${weekdayFormatter.format(date)}`} onChange={event => updateStaff(key, { driver: event.target.value })}/></label>
            <label className="calendar-assistant-toggle"><input type="checkbox" checked={crew.hasAssistant} onChange={event => updateStaff(key, { hasAssistant: event.target.checked })}/><span>{t.withAssistant}</span></label>
            {crew.hasAssistant && <label className="calendar-staff-field assistant"><Users size={13}/><span className="sr-only">{t.assistantName}</span><input value={crew.assistant} aria-label={`${t.assistantName} · ${weekdayFormatter.format(date)}`} onChange={event => updateStaff(key, { assistant: event.target.value })}/></label>}
          </div>
        })}
        {hours.map(hour => <div className="calendar-time-row" key={`hour-${hour}`}>
          <div className="calendar-hour-label"><Clock3 size={12}/><span>{hourLabel(hour, language)}</span></div>
          {dates.map(date => {
            const key = dateKey(date)
            const routeOrder = settings.routeOrderByDate[key] ?? []
            const items = activeBookings.filter(booking => booking.date === key && Number(booking.time.split(":")[0]) === hour).sort((a, b) => {
              const aIndex = routeOrder.indexOf(a.id)
              const bIndex = routeOrder.indexOf(b.id)
              if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex
              if (aIndex >= 0) return -1
              if (bIndex >= 0) return 1
              return a.time.localeCompare(b.time)
            })
            const warning = slotWarning(key, hour, items)
            const slotKey = `${key}-${hour}`
            return <div className={`calendar-slot${warning ? " has-slot-warning" : ""}${dropTarget === slotKey ? " is-drop-target" : ""}${selectedBookingId && selectedBookingId !== items[0]?.id ? " can-receive-drop" : ""}`} key={slotKey}
              onDragOver={event => { event.preventDefault(); setDropTarget(slotKey) }}
              onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null) }}
              onDrop={event => handleDrop(event, key, hour)}
              onClick={event => { if (moveMode && selectedBookingId && !(event.target as HTMLElement).closest(".calendar-appointment")) moveBookingToSlot(selectedBookingId, key, hour) }}>
              {items.length === 0 ? <span className="calendar-slot-empty" aria-label={t.noSlot}>·</span> : <>
                {warning && <div className="calendar-slot-warning" role="status"><strong>{warning.title}</strong><span>{warning.detail}</span></div>}
                {items.map(booking => <article className={`calendar-appointment${booking.service === "shop" ? " is-shopper" : ""}${selectedBookingId === booking.id ? " is-selected" : ""}`} key={booking.id} draggable
                  onClick={event => { event.stopPropagation(); if (moveMode && selectedBookingId && selectedBookingId !== booking.id) moveBookingToSlot(selectedBookingId, key, hour); else { setSelectedBookingId(booking.id); setMoveMessage(null) } }}
                  onDragStart={event => { event.dataTransfer.setData("text/booking-id", booking.id); event.dataTransfer.setData("text/plain", booking.id); event.dataTransfer.effectAllowed = "move"; setDraggedBookingId(booking.id); setSelectedBookingId(booking.id); setMoveMessage(null) }}
                  onDragEnd={() => { setDraggedBookingId(null); setDropTarget(null) }}>
                  <div className="calendar-appointment-top"><span className="calendar-appointment-time"><GripVertical className="calendar-drag-handle" aria-label={t.drag}/><strong>{booking.time}</strong>{routeOrder.includes(booking.id) && <span className="calendar-stop-controls"><span className="calendar-stop-badge">{ROUTE_COPY[language].stop} #{routeForDate(key).findIndex(item => item.id === booking.id) + 1}</span>{routeClusterLabel.get(booking.id) && <span className="calendar-cluster-badge">{routeClusterLabel.get(booking.id)}</span>}<button type="button" className="calendar-stop-move" aria-label={`${ROUTE_COPY[language].previousStop}: ${booking.customerName}`} disabled={items.findIndex(item => item.id === booking.id) === 0 || items[items.findIndex(item => item.id === booking.id) - 1]?.time.slice(0, 2) !== booking.time.slice(0, 2)} onClick={event => { event.stopPropagation(); moveRouteStop(key, booking.id, -1) }}><ArrowUp size={11}/></button><button type="button" className="calendar-stop-move" aria-label={`${ROUTE_COPY[language].nextStop}: ${booking.customerName}`} disabled={items.findIndex(item => item.id === booking.id) === items.length - 1 || items[items.findIndex(item => item.id === booking.id) + 1]?.time.slice(0, 2) !== booking.time.slice(0, 2)} onClick={event => { event.stopPropagation(); moveRouteStop(key, booking.id, 1) }}><ArrowDown size={11}/></button></span>}</span><span className={`calendar-status status-${getDispatchStatus(booking)}`}>{t[getDispatchStatus(booking)]}</span></div>
                  <strong className="calendar-customer">{booking.customerName || "—"}</strong>
                  <span className="calendar-service">{booking.requestType || (booking.service === "shop" ? t.shopper : t.cargo)}</span>
                  <span className="calendar-duration">{booking.service === "shop" ? `${booking.shoppingDurationMin ?? 60} ${ROUTE_COPY[language].shopping} + ${booking.estimatedTravelMin ?? Math.max(0, bookingWorkDuration(booking) - 60)} ${ROUTE_COPY[language].travel}` : `${booking.estimatedTravelMin ?? bookingWorkDuration(booking)} ${ROUTE_COPY[language].travel}${booking.loadingDurationMin ? ` + ${booking.loadingDurationMin} ${ROUTE_COPY[language].loadingWork}` : ""}`} · {bookingBuffer(booking)} {ROUTE_COPY[language].buffer} {ROUTE_COPY[language].duration}</span>
                  <label className="calendar-assignee"><span className="sr-only">{t.assignment}</span><select aria-label={`${t.assignment}: ${booking.customerName || booking.id}`} value={booking.assignedDriver ?? "unassigned"} onChange={event => assignDriver(booking, event.target.value)}><option value="unassigned">{t.unassigned}</option><option value="primary">{staffFor(key).driver || t.primary}</option>{staffFor(key).hasAssistant && <option value="assistant">{staffFor(key).assistant || t.assistant}</option>}</select></label>
                  {staffFor(key).hasAssistant && <label className="calendar-job-assistant"><input type="checkbox" checked={Boolean(booking.assistantSupport)} onChange={event => setAssistantSupport(booking, event.target.checked)}/><span>{t.assistant}</span></label>}
                  <label className="calendar-status-select"><span className="sr-only">{t.status}</span><select aria-label={`${t.status}: ${booking.customerName || booking.id}`} value={getDispatchStatus(booking)} onChange={event => changeStatus(booking, event.target.value as DispatchStatus)}>{STATUS_ORDER.map(status => <option key={status} value={status} disabled={status === "in_progress" && !booking.assignedDriver || status === "completed" && getDispatchStatus(booking) !== "in_progress"}>{t[status]}</option>)}</select></label>
                </article>)}
              </>}
            </div>
          })}
        </div>)}
      </div>
    </div>
    <p className="calendar-legend"><span className="calendar-legend-dot"/> {t.shopper}<span className="calendar-legend-note">{settings.timeRange === "morning" ? t.morning : settings.timeRange === "afternoon" ? t.afternoon : t.fullDay}</span></p>
  </section>
}
