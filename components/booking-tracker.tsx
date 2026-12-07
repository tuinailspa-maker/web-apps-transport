"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import useSWR from "swr"
import { ArrowRight, Check, RefreshCw, Search } from "lucide-react"

type Language = "EN" | "FR" | "VI"
type TrackingBooking = {
  id: string
  status: "pending" | "confirmed" | "in_progress" | "completed" | "cancelled"
  service: string
  requestType: string
  pickup: string
  dropoff: string
  date: string
  time: string
  routeType: string
  shoppingList: string
  customerNote: string
  driverNote: string
  estimatedTotal: number
  updatedAt: string
}

const text = {
  EN: { title: "Track your booking", intro: "Enter your booking ID and booking phone number.", id: "Booking ID", idHint: "e.g. 9506E7D0 or MC-2026", phone: "Booking phone number", submit: "Check status", refresh: "Refresh status", requested: "Requested", confirmed: "Confirmed", progress: "In progress", done: "Done · cash paid", service: "Service", route: "Route", pickup: "Pickup", notes: "Notes / shopping list", total: "Estimated total", loading: "Checking booking…", notFound: "We couldn’t match that booking and phone number.", failed: "Status is temporarily unavailable. Try again shortly.", cancelled: "This booking was cancelled.", lastUpdated: "Updated", phoneHelp: "Use the same phone number entered when booking." },
  FR: { title: "Suivre votre réservation", intro: "Saisissez le numéro de réservation et le téléphone utilisé.", id: "Numéro de réservation", idHint: "p. ex. 9506E7D0 ou MC-2026", phone: "Téléphone de réservation", submit: "Vérifier le statut", refresh: "Actualiser le statut", requested: "Demandée", confirmed: "Confirmée", progress: "En cours", done: "Terminée · comptant payé", service: "Service", route: "Trajet", pickup: "Prise en charge", notes: "Notes / liste d’achats", total: "Total estimé", loading: "Vérification…", notFound: "Aucune réservation ne correspond à ces renseignements.", failed: "Le statut est temporairement indisponible. Réessayez bientôt.", cancelled: "Cette réservation a été annulée.", lastUpdated: "Mise à jour", phoneHelp: "Utilisez le même numéro que lors de la réservation." },
  VI: { title: "Theo dõi đơn đặt lịch", intro: "Nhập mã đơn và số điện thoại đã dùng khi đặt.", id: "Mã booking", idHint: "VD: 9506E7D0 hoặc MC-2026", phone: "Số điện thoại đặt lịch", submit: "Tra cứu trạng thái", refresh: "Làm mới trạng thái", requested: "Đã yêu cầu", confirmed: "Đã xác nhận", progress: "Đang thực hiện", done: "Hoàn tất · đã trả tiền mặt", service: "Dịch vụ", route: "Lộ trình", pickup: "Thời gian đón", notes: "Ghi chú / danh sách mua sắm", total: "Tổng tiền dự kiến", loading: "Đang tra cứu…", notFound: "Không tìm thấy đơn khớp với mã và số điện thoại này.", failed: "Trạng thái tạm thời không khả dụng. Vui lòng thử lại.", cancelled: "Đơn này đã bị hủy.", lastUpdated: "Cập nhật", phoneHelp: "Dùng đúng số điện thoại đã nhập khi đặt lịch." },
} satisfies Record<Language, Record<string, string>>

async function fetchBooking([, bookingId, phone]: [string, string, string]): Promise<TrackingBooking> {
  const response = await fetch("/api/booking-tracking", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ booking: bookingId, phone }),
    cache: "no-store",
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(typeof result?.error === "string" ? result.error : "Unable to retrieve booking") as Error & { status?: number }
    error.status = response.status
    throw error
  }
  return result.booking as TrackingBooking
}

function cleanBookingId(value: string) {
  return value.trim().replace(/^#+/, "").trim().toUpperCase()
}

export function BookingTracker({ language }: { language: Language }) {
  const t = text[language]
  const [bookingId, setBookingId] = useState("")
  const [phone, setPhone] = useState("")
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    const linkId = new URLSearchParams(window.location.search).get("booking")
    if (linkId) setBookingId(cleanBookingId(linkId))
  }, [])

  const key = useMemo(() => submitted && bookingId.trim() && phone.trim() ? ["booking-tracking", cleanBookingId(bookingId), phone] as [string, string, string] : null, [submitted, bookingId, phone])
  const { data, error, isLoading, isValidating, mutate } = useSWR(key, fetchBooking, {
    refreshInterval: current => current ? 10_000 : 0,
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })

  const checkStatus = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBookingId(cleanBookingId(bookingId))
    setSubmitted(true)
    void mutate()
  }

  const steps = [t.requested, t.confirmed, t.progress, t.done]
  const stepIndex = data ? ({ pending: 0, confirmed: 1, in_progress: 2, completed: 3, cancelled: 0 }[data.status]) : 0
  const errorStatus = (error as (Error & { status?: number }) | undefined)?.status

  return <section className="booking-tracker" aria-labelledby="booking-tracker-title">
    <div className="booking-tracker-heading"><span className="booking-tracker-icon"><Search size={17}/></span><div><h2 id="booking-tracker-title">{t.title}</h2><p>{t.intro}</p></div></div>
    <form className="booking-tracker-form" onSubmit={checkStatus}>
      <label><span>{t.id}</span><input value={bookingId} onChange={event => setBookingId(cleanBookingId(event.target.value))} placeholder={t.idHint} autoComplete="off" maxLength={64} required/></label>
      <label><span>{t.phone}</span><input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="+1 514 555 0123" maxLength={40} required/><small>{t.phoneHelp}</small></label>
      <button className="button-primary booking-tracker-submit" type="submit" disabled={!bookingId.trim() || !phone.trim()}>{t.submit}<ArrowRight size={15}/></button>
    </form>
    {isLoading && <p className="booking-tracker-message" role="status">{t.loading}</p>}
    {error && <p className="booking-tracker-error" role="alert">{errorStatus === 404 ? t.notFound : t.failed}</p>}
    {data && <div className="booking-tracker-result" aria-live="polite">
      <div className="booking-tracker-result-head"><span>#{data.id.slice(0, 8).toUpperCase()}</span><button type="button" className="booking-tracker-refresh" onClick={() => void mutate()} disabled={isValidating}><RefreshCw size={14} className={isValidating ? "is-spinning" : ""}/>{t.refresh}</button></div>
      <ol className="booking-tracker-steps" aria-label={t.title}>{steps.map((label, index) => <li key={label} className={index <= stepIndex ? "is-current" : ""} aria-current={index === stepIndex ? "step" : undefined}><span className="booking-tracker-step-dot">{index < stepIndex ? <Check size={12}/> : index + 1}</span><span>{label}</span></li>)}</ol>
      {data.status === "cancelled" && <p className="booking-tracker-cancelled" role="status">{t.cancelled}</p>}
      <dl className="booking-tracker-details">
        <div><dt>{t.service}</dt><dd>{data.requestType || data.service}</dd></div>
        <div><dt>{t.route}</dt><dd>{data.pickup || "—"} → {data.dropoff || "—"}</dd></div>
        <div><dt>{t.pickup}</dt><dd>{data.date} · {data.time}</dd></div>
        {(data.customerNote || data.shoppingList || data.driverNote) && <div className="booking-tracker-note"><dt>{t.notes}</dt><dd>{[data.customerNote, data.shoppingList, data.driverNote].filter(Boolean).join(" · ")}</dd></div>}
        <div className="booking-tracker-total"><dt>{t.total}</dt><dd>{new Intl.NumberFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-CA" : "en-CA", { style: "currency", currency: "CAD" }).format(data.estimatedTotal)}</dd></div>
      </dl>
      <p className="booking-tracker-updated">{t.lastUpdated}: {new Date(data.updatedAt).toLocaleTimeString(language === "FR" ? "fr-CA" : language === "VI" ? "vi-CA" : "en-CA", { hour: "numeric", minute: "2-digit" })}</p>
    </div>}
  </section>
}
