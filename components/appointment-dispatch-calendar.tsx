"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, GripVertical, Users } from "lucide-react"
import { DISPATCH_SETTINGS_KEY, DISPATCH_SETTINGS_UPDATED_EVENT, updateBooking, type DispatchStatus, type StoredBooking } from "@/lib/booking-store"

type Language = "EN" | "FR" | "VI"
type DayStaff = { driver: string; assistant: string; hasAssistant: boolean }
type TimeRange = "full" | "morning" | "afternoon"
type ScheduleSettings = { staffByDate: Record<string, DayStaff>; timeRange: TimeRange }
type Props = { language: Language; bookings: StoredBooking[]; onBookingsChange: (bookings: StoredBooking[]) => void; onStatusChange: (booking: StoredBooking, status: DispatchStatus) => void; actionError: string | null }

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

export function AppointmentDispatchCalendar({ language, bookings, onBookingsChange, onStatusChange, actionError }: Props) {
  const t = COPY[language]
  const [settings, setSettings] = useState<ScheduleSettings>({ staffByDate: {}, timeRange: "full" })
  const [view, setView] = useState<"day" | "week">("week")
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)
  const [moveMode, setMoveMode] = useState(false)
  const [draggedBookingId, setDraggedBookingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [moveMessage, setMoveMessage] = useState<{ text: string; error: boolean } | null>(null)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(DISPATCH_SETTINGS_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<ScheduleSettings>
        const timeRange = parsed.timeRange === "morning" || parsed.timeRange === "afternoon" ? parsed.timeRange : "full"
        setSettings({ staffByDate: parsed.staffByDate && typeof parsed.staffByDate === "object" ? parsed.staffByDate : {}, timeRange })
      }
    } catch { setSettings({ staffByDate: {}, timeRange: "full" }) }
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
  const activeBookings = bookings.filter(booking => booking.status !== "cancelled")
  const rangeTitle = monthFormatter.format(startDate)
  const moveRange = (amount: number) => setSelectedDate(dateKey(addDays(startDate, amount * (view === "week" ? 7 : 1))))
  const staffFor = (key: string) => settings.staffByDate[key] ?? DEFAULT_STAFF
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
    if (crew.hasAssistant) {
      const shoppers = items.filter(item => item.service === "shop")
      const groupedShopperSlot = shoppers.length === items.length && shoppers.length > 1 && shoppers.length <= 4
      if (groupedShopperSlot) return null
      if (shoppers.length > 4) return { title: t.capacity, detail: t.capacityDetail }
    }
    return items.length > 1 ? { title: t.conflict, detail: t.conflictDetail } : null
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
        {selectedBookingId && <button className="calendar-hours-toggle" type="button" aria-pressed={moveMode} onClick={() => { setMoveMode(!moveMode); setMoveMessage(null) }}>{moveMode ? t.cancelMove : t.move}</button>}
      </div>
    </div>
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
            const items = activeBookings.filter(booking => booking.date === key && Number(booking.time.split(":")[0]) === hour).sort((a, b) => a.time.localeCompare(b.time))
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
                  <div className="calendar-appointment-top"><span className="calendar-appointment-time"><GripVertical className="calendar-drag-handle" aria-label={t.drag}/><strong>{booking.time}</strong></span><span className={`calendar-status status-${getDispatchStatus(booking)}`}>{t[getDispatchStatus(booking)]}</span></div>
                  <strong className="calendar-customer">{booking.customerName || "—"}</strong>
                  <span className="calendar-service">{booking.requestType || (booking.service === "shop" ? t.shopper : t.cargo)}</span>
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
