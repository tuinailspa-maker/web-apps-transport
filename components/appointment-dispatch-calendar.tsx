"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Users } from "lucide-react"
import { updateBooking, type DispatchStatus, type StoredBooking } from "@/lib/booking-store"

type Language = "EN" | "FR" | "VI"
type Crew = { primary: string; assistant: string }
type Props = { language: Language; bookings: StoredBooking[]; onBookingsChange: (bookings: StoredBooking[]) => void; onStatusChange: (booking: StoredBooking, status: DispatchStatus) => void; actionError: string | null }
type Assignment = "all" | "primary" | "assistant"

const COPY = {
  EN: { title: "Appointments", subtitle: "One primary driver · one assistant / backup", day: "Day", week: "Week", all: "All", primary: "Primary driver", assistant: "Assistant", unassigned: "Unassigned", primaryName: "Primary driver name", assistantName: "Assistant / backup name", assisted: "Assistant joining this job", noAppointments: "No appointments in this view", selectDriver: "Assign team member", pending: "Pending assignment", assigned: "Assigned", confirmed: "Assigned", in_progress: "In progress", completed: "Completed", status: "Booking status", close: "Schedule conflict", soon: "Tight turnaround", available: "No schedule conflicts", conflictDetail: "This team member has an overlapping appointment.", soonDetail: "Less than 60 minutes between appointments.", customer: "Customer", service: "Service", prev: "Previous date range", next: "Next date range", today: "Today", assistNote: "Assistant support is shared; it does not create another appointment." },
  FR: { title: "Rendez-vous", subtitle: "Un chauffeur principal · un adjoint / remplaçant", day: "Jour", week: "Semaine", all: "Tous", primary: "Chauffeur principal", assistant: "Adjoint", unassigned: "Sans attribution", primaryName: "Nom du chauffeur principal", assistantName: "Nom de l’adjoint / remplaçant", assisted: "L’adjoint accompagne cette course", noAppointments: "Aucun rendez-vous dans cette vue", selectDriver: "Attribuer à un membre", pending: "À attribuer", assigned: "Attribué", confirmed: "Attribué", in_progress: "En cours", completed: "Terminé", status: "État de la réservation", close: "Conflit d’horaire", soon: "Délai serré", available: "Aucun conflit d’horaire", conflictDetail: "Ce membre a un rendez-vous qui chevauche celui-ci.", soonDetail: "Moins de 60 minutes entre les rendez-vous.", customer: "Client", service: "Service", prev: "Période précédente", next: "Période suivante", today: "Aujourd’hui", assistNote: "L’adjoint accompagne cette course; aucun autre rendez-vous n’est créé." },
  VI: { title: "Lịch hẹn", subtitle: "Một tài xế chính · một người phụ / dự phòng", day: "Ngày", week: "Tuần", all: "Tất cả", primary: "Tài xế chính", assistant: "Người phụ", unassigned: "Chờ phân công", primaryName: "Tên tài xế chính", assistantName: "Tên người phụ / dự phòng", assisted: "Người phụ cùng hỗ trợ đơn này", pending: "Chờ gán", assigned: "Đã gán", confirmed: "Đã gán", in_progress: "Đang thực hiện", completed: "Hoàn tất", status: "Trạng thái đơn", selectDriver: "Phân công nhân sự", close: "Trùng lịch", soon: "Sát giờ", available: "Không trùng lịch", conflictDetail: "Nhân sự này có lịch hẹn bị chồng giờ.", soonDetail: "Khoảng cách giữa hai lịch hẹn dưới 60 phút.", customer: "Khách hàng", service: "Dịch vụ", prev: "Khoảng thời gian trước", next: "Khoảng thời gian sau", today: "Hôm nay", assistNote: "Người phụ hỗ trợ cùng, không tạo thêm lịch hẹn riêng.", noAppointments: "Không có lịch hẹn trong khoảng này" },
} satisfies Record<Language, Record<string, string>>

const CREW_KEY = "youber-dispatch-crew-v1"
const FALLBACK_CREW: Crew = { primary: "Primary Driver", assistant: "Assistant / Backup" }
const STATUS_ORDER: DispatchStatus[] = ["pending", "assigned", "in_progress", "completed"]
const getDispatchStatus = (booking: StoredBooking): DispatchStatus => booking.dispatchStatus ?? (booking.status === "confirmed" ? "assigned" : booking.status === "cancelled" ? "pending" : booking.status)
const parseDate = (value: string) => new Date(`${value}T00:00:00`)
const addDays = (date: Date, amount: number) => { const next = new Date(date); next.setDate(next.getDate() + amount); return next }
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
const minutes = (time: string) => { const [hour, minute] = time.split(":").map(Number); return (hour || 0) * 60 + (minute || 0) }
const duration = (booking: StoredBooking) => booking.service === "cargo" ? 90 : 60

export function AppointmentDispatchCalendar({ language, bookings, onBookingsChange, onStatusChange, actionError }: Props) {
  const t = COPY[language]
  const [crew, setCrew] = useState<Crew>(FALLBACK_CREW)
  const [view, setView] = useState<"day" | "week">("week")
  const [assignment, setAssignment] = useState<Assignment>("all")
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CREW_KEY)
      if (stored) setCrew({ ...FALLBACK_CREW, ...JSON.parse(stored) })
    } catch { setCrew(FALLBACK_CREW) }
  }, [])

  const saveCrew = (next: Crew) => {
    setCrew(next)
    window.localStorage.setItem(CREW_KEY, JSON.stringify(next))
  }
  const startDate = useMemo(() => parseDate(selectedDate), [selectedDate])
  const rangeStart = view === "week" ? addDays(startDate, -startDate.getDay()) : startDate
  const dates = Array.from({ length: view === "week" ? 7 : 1 }, (_, index) => addDays(rangeStart, index))
  const visibleKeys = new Set(dates.map(dateKey))
  const scheduled = bookings.filter(booking => visibleKeys.has(booking.date) && booking.status !== "cancelled" && (assignment === "all" || booking.assignedDriver === assignment || (assignment === "assistant" && booking.assistantSupport)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  const unassigned = bookings.filter(booking => visibleKeys.has(booking.date) && booking.status !== "cancelled" && !booking.assignedDriver)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  const dateFormatter = new Intl.DateTimeFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA", { weekday: "short", month: "short", day: "numeric" })
  const rangeLabel = view === "day" ? new Intl.DateTimeFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(startDate) : `${dateFormatter.format(dates[0])} – ${dateFormatter.format(dates[6])}`

  const moveRange = (amount: number) => setSelectedDate(dateKey(addDays(startDate, amount * (view === "week" ? 7 : 1))))
  const changeDispatchStatus = (booking: StoredBooking, status: DispatchStatus) => {
    if (status === "in_progress" && !booking.assignedDriver) return
    if (status === "pending" || status === "assigned") {
      const next = updateBooking(booking.id, { dispatchStatus: status, ...(status === "pending" ? { assignedDriver: null } : {}) })
      onBookingsChange(next)
      return
    }
    onStatusChange(booking, status)
  }
  const assignDriver = (booking: StoredBooking, value: string) => {
    const assignedDriver = value === "unassigned" ? null : value as "primary" | "assistant"
    const next = updateBooking(booking.id, { assignedDriver, dispatchStatus: assignedDriver ? "assigned" : "pending" })
    onBookingsChange(next)
  }
  const setAssistantSupport = (booking: StoredBooking, checked: boolean) => onBookingsChange(updateBooking(booking.id, { assistantSupport: checked }))
  const scheduleWarning = (booking: StoredBooking) => {
    if (!booking.assignedDriver) return null
    const companions = bookings.filter(other => other.id !== booking.id && other.date === booking.date && other.status !== "cancelled" && (
      other.assignedDriver === booking.assignedDriver || (booking.assistantSupport && other.assignedDriver === "assistant") || (booking.assignedDriver === "assistant" && other.assistantSupport)
    ))
    for (const other of companions) {
      const gap = minutes(other.time) - minutes(booking.time)
      const overlap = gap >= 0 ? gap < duration(booking) : -gap < duration(other)
      if (overlap) return { tone: "conflict", label: t.close, detail: t.conflictDetail }
      const turnaround = gap >= 0 ? gap - duration(booking) : -gap - duration(other)
      if (turnaround < 60) return { tone: "soon", label: t.soon, detail: t.soonDetail }
    }
    return null
  }

  return <section className="appointment-calendar" aria-labelledby="appointment-calendar-title">
    <div className="appointment-heading"><div><span className="section-kicker">{t.title}</span><h2 id="appointment-calendar-title">{rangeLabel}</h2><p>{t.subtitle}</p></div>
      <div className="appointment-view-toggle" role="group" aria-label={t.title}>{(["day", "week"] as const).map(item => <button key={item} type="button" className={view === item ? "active" : ""} aria-pressed={view === item} onClick={() => setView(item)}>{t[item]}</button>)}</div>
    </div>
    {actionError && <p className="form-error" role="alert">{actionError}</p>}
    <div className="appointment-toolbar"><div className="appointment-date-nav"><button type="button" onClick={() => moveRange(-1)} aria-label={t.prev}><ArrowLeft size={15}/></button><button type="button" onClick={() => setSelectedDate(dateKey(new Date()))}>{t.today}</button><button type="button" onClick={() => moveRange(1)} aria-label={t.next}><ArrowRight size={15}/></button><label className="sr-only" htmlFor="appointment-date">{t.title}</label><input id="appointment-date" type="date" value={selectedDate} onChange={event => setSelectedDate(event.target.value)}/></div>
      <div className="appointment-filter" role="group" aria-label={t.title}>{(["all", "primary", "assistant"] as const).map(item => <button key={item} type="button" className={assignment === item ? "active" : ""} aria-pressed={assignment === item} onClick={() => setAssignment(item)}>{item === "all" ? t.all : item === "primary" ? t.primary : t.assistant}</button>)}</div>
    </div>
    <div className="appointment-crew"><label><Users size={15}/><span>{t.primary}</span><input aria-label={t.primaryName} value={crew.primary} onChange={event => saveCrew({ ...crew, primary: event.target.value })}/></label><label><Users size={15}/><span>{t.assistant}</span><input aria-label={t.assistantName} value={crew.assistant} onChange={event => saveCrew({ ...crew, assistant: event.target.value })}/></label></div>
    <div className={`appointment-days${view === "day" ? " single" : ""}`} aria-label={t.title}>{dates.map(date => {
      const key = dateKey(date)
      const items = scheduled.filter(booking => booking.date === key)
      return <section className={`appointment-day${key === dateKey(new Date()) ? " is-today" : ""}`} key={key} aria-label={dateFormatter.format(date)}><h3><CalendarDays size={14}/>{dateFormatter.format(date)}</h3>
        {items.length === 0 ? <p className="appointment-day-empty">—</p> : items.map(booking => {
          const warning = scheduleWarning(booking)
          return <article className={`appointment-item${warning?.tone === "conflict" ? " has-conflict" : warning?.tone === "soon" ? " has-warning" : ""}`} key={booking.id}>
            <div className="appointment-time"><Clock3 size={13}/><strong>{booking.time}</strong></div><strong className="appointment-customer">{booking.customerName || "—"}</strong><span className="appointment-service">{booking.requestType || (booking.service === "shop" ? "Personal shopper" : "Mini moving & cargo")}</span>
            <label className="appointment-assignee"><span className="sr-only">{t.selectDriver}</span><select aria-label={`${t.selectDriver}: ${booking.customerName || booking.id}`} value={booking.assignedDriver ?? "unassigned"} onChange={event => assignDriver(booking, event.target.value)}><option value="unassigned">{t.unassigned}</option><option value="primary">{crew.primary || t.primary}</option><option value="assistant">{crew.assistant || t.assistant}</option></select></label>
            <label className="appointment-assist"><input type="checkbox" checked={Boolean(booking.assistantSupport)} onChange={event => setAssistantSupport(booking, event.target.checked)}/><span>{t.assisted}</span></label>
            <label className="appointment-status"><span className="sr-only">{t.status}</span><select aria-label={`${t.status}: ${booking.customerName || booking.id}`} value={getDispatchStatus(booking)} onChange={event => changeDispatchStatus(booking, event.target.value as DispatchStatus)}>{STATUS_ORDER.map(status => <option key={status} value={status} disabled={status === "in_progress" && !booking.assignedDriver || status === "completed" && getDispatchStatus(booking) !== "in_progress"}>{t[status]}</option>)}</select></label>
            {warning && <p className={`appointment-warning ${warning.tone}`} role="status"><strong>{warning.label}</strong><span>{warning.detail}</span></p>}
          </article>
        })}
      </section>
    })}</div>
    <section className="appointment-unassigned" aria-labelledby="unassigned-title"><div className="appointment-unassigned-heading"><div><span className="section-kicker">{t.unassigned}</span><h3 id="unassigned-title">{unassigned.length}</h3></div><span>{t.assistNote}</span></div>
      {unassigned.length === 0 ? <p className="appointment-day-empty">{t.noAppointments}</p> : <div className="appointment-unassigned-list">{unassigned.map(booking => <div className="appointment-unassigned-row" key={booking.id}><strong>{booking.time} · {booking.customerName || "—"}</strong><span>{dateFormatter.format(parseDate(booking.date))} · {booking.requestType || (booking.service === "shop" ? "Personal shopper" : "Mini moving & cargo")}</span><select aria-label={`${t.selectDriver}: ${booking.customerName || booking.id}`} defaultValue="unassigned" onChange={event => assignDriver(booking, event.target.value)}><option value="unassigned">{t.selectDriver}</option><option value="primary">{crew.primary || t.primary}</option><option value="assistant">{crew.assistant || t.assistant}</option></select></div>)}</div>}
    </section>
  </section>
}
