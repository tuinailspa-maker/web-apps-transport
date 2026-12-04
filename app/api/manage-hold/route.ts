import { NextResponse } from "next/server"
import Stripe from "stripe"

export const runtime = "nodejs"

const paymentIntentPattern = /^pi_[A-Za-z0-9_]+$/
const bookingIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  return origin !== null && origin === new URL(request.url).origin
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const { paymentIntentId, bookingId, action, amountToCapture } = body as Record<string, unknown>
  if (
    typeof paymentIntentId !== "string" || !paymentIntentPattern.test(paymentIntentId) ||
    typeof bookingId !== "string" || !bookingIdPattern.test(bookingId) ||
    (action !== "release" && action !== "capture") ||
    (amountToCapture !== undefined && (action !== "capture" || !Number.isSafeInteger(amountToCapture) || (amountToCapture as number) < 50))
  ) {
    return NextResponse.json({ error: "The card authorization could not be verified." }, { status: 400 })
  }

  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    return NextResponse.json({ status: "skipped", message: "Stripe is not configured; no card action was sent." })
  }

  try {
    const stripe = new Stripe(secretKey)
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId)
    if (intent.metadata.booking_id !== bookingId || intent.capture_method !== "manual") {
      return NextResponse.json({ error: "The card authorization could not be verified." }, { status: 403 })
    }

    if (action === "release") {
      if (intent.status === "canceled") return NextResponse.json({ status: "released" })
      if (intent.status !== "requires_capture") {
        return NextResponse.json({ error: "Only an authorized card hold can be released." }, { status: 409 })
      }
      await stripe.paymentIntents.cancel(paymentIntentId, {}, { idempotencyKey: `youber-driver-release-${bookingId}` })
      return NextResponse.json({ status: "released" })
    }

    if (intent.status !== "requires_capture") {
      return NextResponse.json({ error: "Only an authorized card hold can be captured." }, { status: 409 })
    }
    if (typeof amountToCapture === "number" && amountToCapture > intent.amount_capturable) {
      return NextResponse.json({ error: "The final bill exceeds the authorized card hold." }, { status: 409 })
    }
    await stripe.paymentIntents.capture(
      paymentIntentId,
      typeof amountToCapture === "number" ? { amount_to_capture: amountToCapture } : {},
      { idempotencyKey: `youber-driver-capture-${bookingId}` },
    )
    return NextResponse.json({ status: "captured" })
  } catch {
    return NextResponse.json({ error: `The card hold could not be ${action === "release" ? "released" : "captured"} right now.` }, { status: 502 })
  }
}
