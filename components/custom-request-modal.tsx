"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"

export type CustomRequestDraft = {
  pickup: string
  dropoff: string
  date: string
  time: string
  requestType: string
  contactName: string
  contactPhone: string
  contactMethod: string
  details: string
  guarantee: "cash" | "hold" | "interac"
}

type CustomRequestModalProps = {
  open: boolean
  language: "EN" | "FR" | "VI"
  initialPickup: string
  initialDropoff: string
  initialDate: string
  initialTime: string
  labels: Record<string, string>
  onClose: () => void
  onSubmit: (request: CustomRequestDraft) => void
}

export function CustomRequestModal({ open, language, initialPickup, initialDropoff, initialDate, initialTime, labels, onClose, onSubmit }: CustomRequestModalProps) {
  const [pickup, setPickup] = useState(initialPickup)
  const [dropoff, setDropoff] = useState(initialDropoff)
  const [date, setDate] = useState(initialDate)
  const [time, setTime] = useState(initialTime)
  const [requestType, setRequestType] = useState("cargo")
  const [contactName, setContactName] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [contactMethod, setContactMethod] = useState(language === "VI" ? "whatsapp" : "call")
  const [details, setDetails] = useState("")
  const [guarantee, setGuarantee] = useState<"cash" | "hold" | "interac">("cash")

  useEffect(() => {
    if (open) {
      setPickup(initialPickup)
      setDropoff(initialDropoff)
      setDate(initialDate)
      setTime(initialTime)
      setGuarantee("cash")
    }
  }, [open, initialPickup, initialDropoff, initialDate, initialTime])

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [open, onClose])

  if (!open) return null

  return <div className="custom-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="custom-modal" role="dialog" aria-modal="true" aria-labelledby="custom-request-title" aria-describedby="custom-request-intro">
      <div className="custom-modal-head">
        <div><span className="section-kicker">{labels.customRequest}</span><h2 id="custom-request-title">{labels.customTitle}</h2><p id="custom-request-intro">{labels.customIntro}</p></div>
        <button className="custom-modal-close" type="button" onClick={onClose} aria-label={labels.customClose}><X size={19}/></button>
      </div>
      <form className="custom-request-form" onSubmit={event => { event.preventDefault(); onSubmit({ pickup, dropoff, date, time, requestType, contactName, contactPhone, contactMethod, details, guarantee }) }}>
        <div className="field-grid">
          <label className="field"><span>{labels.customPickup}</span><input autoFocus required value={pickup} onChange={event => setPickup(event.target.value)} autoComplete="street-address" /></label>
          <label className="field"><span>{labels.customDropoff}</span><input required value={dropoff} onChange={event => setDropoff(event.target.value)} autoComplete="street-address" /></label>
          <label className="field"><span>{labels.requestType}</span><select value={requestType} onChange={event => setRequestType(event.target.value)}><option value="cargo">{labels.requestCargo}</option><option value="shop">{labels.requestShop}</option><option value="multi-stop">{labels.requestMultiStop}</option><option value="intercity">{labels.requestIntercity}</option><option value="other">{labels.requestOther}</option></select></label>
          <label className="field"><span>{labels.date}</span><input required type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
          <label className="field"><span>{labels.time}</span><input required type="time" value={time} onChange={event => setTime(event.target.value)} /></label>
          <label className="field"><span>{labels.contactName}</span><input required autoComplete="name" value={contactName} onChange={event => setContactName(event.target.value)} /></label>
          <label className="field"><span>{labels.contactPhone}</span><input required type="tel" autoComplete="tel" value={contactPhone} onChange={event => setContactPhone(event.target.value)} /></label>
          <label className="field"><span>{labels.contactMethod}</span><select value={contactMethod} onChange={event => setContactMethod(event.target.value)}><option value="call">{labels.contactCall}</option><option value="whatsapp">{labels.contactWhatsApp}</option><option value="messenger">{labels.contactMessenger}</option></select></label>
          <label className="field"><span>{labels.customSettlement}</span><select value={guarantee} onChange={event => setGuarantee(event.target.value as "cash" | "hold" | "interac")}><option value="cash">{labels.customCashFirst}</option><option value="hold">{labels.customCardHold}</option><option value="interac">{labels.customInterac}</option></select></label>
          <label className="field full"><span>{labels.customDetails}</span><textarea required value={details} onChange={event => setDetails(event.target.value)} placeholder={labels.customDetailsHint} rows={4}/></label>
        </div>
        <div className="custom-payment-note">{labels.customPaymentNote}</div>
        <div className="custom-modal-actions"><button className="button-primary" type="submit">{labels.customSubmit}</button></div>
      </form>
    </section>
  </div>
}
