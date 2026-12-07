"use client"

import { useEffect, useState } from "react"
import { Check, MapPin, Navigation } from "lucide-react"
import type { StoredBooking } from "@/lib/booking-store"

type Language = "EN" | "FR" | "VI"
type Props = { booking: StoredBooking; language: Language; onFinish: () => void }

const COPY = {
  EN: { title: "Trip steps", arrivePickup: "Arrive at pickup · Stop 1", arriveDelivery: "Picked up · head to delivery", arriveStore: "Arrive at market · Stop 3", deliveryArrival: "Arrive at delivery", shoppingComplete: "Shopping complete → depart for delivery", finish: "End trip", open: "Open Google Maps", done: "Step complete", completed: "Trip steps complete" },
  FR: { title: "Étapes du trajet", arrivePickup: "Arrivée au point de prise en charge · Arrêt 1", arriveDelivery: "Passager / colis pris en charge · livraison", arriveStore: "Arrivée au marché · Arrêt 3", deliveryArrival: "Arrivée au point de livraison", shoppingComplete: "Achats terminés → départ pour la livraison", finish: "Terminer le trajet", open: "Ouvrir Google Maps", done: "Étape terminée", completed: "Étapes terminées" },
  VI: { title: "Các chặng chuyến đi", arrivePickup: "Đến đón khách · Điểm 1", arriveDelivery: "Đã đón khách điểm 2 · đi trả khách", arriveStore: "Đến chợ mua đồ · Điểm 3", deliveryArrival: "Đã đến điểm giao hàng", shoppingComplete: "Mua đồ xong → xuất phát giao khách", finish: "Kết thúc chuyến", open: "Mở Google Maps", done: "Đã hoàn thành chặng", completed: "Đã hoàn thành các chặng" },
} satisfies Record<Language, Record<string, string>>

const progressKey = (id: string) => `youber-trip-progress-v1:${id}`

export function DispatchTripFlow({ booking, language, onFinish }: Props) {
  const t = COPY[language]
  const [step, setStep] = useState(0)
  const pickup = booking.pickup.trim()
  const dropoff = booking.dropoff.trim()
  const points = [pickup, dropoff].filter(Boolean)
  const destination = points[1] ?? points[0] ?? ""
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(points[0] ?? "")}&destination=${encodeURIComponent(destination)}&travelmode=driving`
  const finalStep = 2

  useEffect(() => {
    const stored = Number(window.localStorage.getItem(progressKey(booking.id)))
    if (Number.isInteger(stored) && stored >= 0) setStep(Math.min(stored, finalStep))
  }, [booking.id])

  const advance = () => {
    const next = Math.min(finalStep, step + 1)
    setStep(next)
    window.localStorage.setItem(progressKey(booking.id), String(next))
  }

  return <section className="dispatch-trip-flow" aria-label={t.title}>
    <div className="dispatch-trip-flow-heading"><div><MapPin size={16}/><strong>{t.title}</strong></div><span>{step >= finalStep ? t.completed : `${step + 1} / ${finalStep + 1}`}</span></div>
    {points.length >= 2 && <a className="button-secondary dispatch-maps-link" href={mapsUrl} target="_blank" rel="noreferrer"><Navigation size={15}/>{t.open}</a>}
    <ol className="dispatch-trip-steps">
      <li className={step > 0 ? "is-done" : "is-current"}><span>{step > 0 ? <Check size={13}/> : "1"}</span>{booking.service === "shop" ? t.arriveStore : t.arrivePickup}</li>
      <li className={step > 1 ? "is-done" : step === 1 ? "is-current" : ""}><span>{step > 1 ? <Check size={13}/> : "2"}</span>{booking.service === "shop" ? t.shoppingComplete : t.arriveDelivery}</li>
      <li className={step >= finalStep ? "is-done" : ""}><span>{step >= finalStep ? <Check size={13}/> : "3"}</span>{t.deliveryArrival}</li>
    </ol>
    {step < finalStep ? <button type="button" className="button-secondary" onClick={advance}>{t.done}</button> : <button type="button" className="button-primary" onClick={onFinish}>{t.finish}</button>}
  </section>
}
