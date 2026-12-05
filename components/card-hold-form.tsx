"use client"

import { useRef, useState } from "react"
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js"
import { loadStripe } from "@stripe/stripe-js"
import { formatHoldCurrency } from "@/lib/booking-pricing"

type Service = "cargo" | "shop"
type HoldDetails = {
  paymentIntentId: string
  clientSecret: string
  bookingId: string
  amount: number
  dashboardUrl: string
}
type Labels = {
  prepareHold: string
  authorizeHold: string
  holdProcessing: string
  holdReady: string
  holdError: string
  holdAmount: string
  cardSecurityNote: string
}

type CardHoldFormProps = {
  service: Service
  pickup: string
  dropoff: string
  language: "EN" | "FR" | "VI"
  distanceKm: number
  durationMinutes: number
  fuelPrice: number
  helpLoading: boolean
  budget: number
  tipRate: number
  promoCode: string
  labels: Labels
  onPrepared: () => void
  onAuthorized: (details: HoldDetails) => void
}

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null

export function CardHoldForm({ service, pickup, dropoff, language, distanceKm, durationMinutes, fuelPrice, helpLoading, budget, tipRate, promoCode, labels, onPrepared, onAuthorized }: CardHoldFormProps) {
  const bookingIdRef = useRef<string | null>(null)
  const [hold, setHold] = useState<HoldDetails | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const prepareHold = async () => {
    if (!stripePromise) {
      setError(labels.holdError)
      return
    }
    setBusy(true)
    setError("")
    try {
      bookingIdRef.current ??= crypto.randomUUID()
      const response = await fetch("/api/create-hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: bookingIdRef.current, service, pickup, dropoff, distanceKm, durationMinutes, fuelPrice, helpLoading, budget, tipRate, promoCode }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || labels.holdError)
      onPrepared()
      setHold({
        paymentIntentId: result.paymentIntentId,
        clientSecret: result.clientSecret,
        bookingId: bookingIdRef.current,
        amount: result.amount,
        dashboardUrl: result.dashboardUrl,
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : labels.holdError)
    } finally {
      setBusy(false)
    }
  }

  if (!hold) {
    return <div className="card-hold-box">
      <p>{labels.cardSecurityNote}</p>
      <button className="button-secondary" type="button" onClick={prepareHold} disabled={busy}>
        {busy ? labels.holdProcessing : labels.prepareHold}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  }

  return <div className="card-hold-box">
    <button className="button-secondary" type="button" disabled>
      {labels.holdReady}
    </button>
    <div className="card-hold-amount"><span>{labels.holdAmount}</span><strong>{formatHoldCurrency(hold.amount / 100, language)}</strong></div>
    <p>{labels.cardSecurityNote}</p>
    <Elements stripe={stripePromise} options={{ clientSecret: hold.clientSecret, appearance: { theme: "stripe" } }}>
      <AuthorizeCardHold hold={hold} labels={labels} busy={busy} setBusy={setBusy} setError={setError} onAuthorized={onAuthorized} />
    </Elements>
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>
}

function AuthorizeCardHold({
  hold,
  labels,
  busy,
  setBusy,
  setError,
  onAuthorized,
}: {
  hold: HoldDetails
  labels: Labels
  busy: boolean
  setBusy: (value: boolean) => void
  setError: (value: string) => void
  onAuthorized: (details: HoldDetails) => void
}) {
  const stripe = useStripe()
  const elements = useElements()

  const authorize = async () => {
    if (!stripe || !elements) return
    setBusy(true)
    setError("")
    const returnUrl = new URL(window.location.href)
    returnUrl.searchParams.set("booking", hold.bookingId)
    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl.toString() },
        redirect: "if_required",
      })
      if (result.error) {
        setError(result.error.message || labels.holdError)
      } else if (result.paymentIntent?.status === "requires_capture") {
        onAuthorized(hold)
      } else {
        setError(labels.holdError)
      }
    } catch {
      setError(labels.holdError)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <PaymentElement options={{ layout: "tabs" }} />
    <button className="button-primary card-authorize-button" type="button" onClick={authorize} disabled={busy || !stripe || !elements}>
      {busy ? labels.holdProcessing : labels.authorizeHold}
    </button>
  </>
}
