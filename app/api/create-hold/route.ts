import { NextResponse } from "next/server"
import Stripe from "stripe"
import { calculateBookingTotals } from "@/lib/booking-pricing"

export const runtime = "nodejs"

const bookingIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const trustedProductionHost = "tri-web-apps-transport.vercel.app"

function isTrustedOrigin(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) return false

  try {
    const parsedOrigin = new URL(origin)
    const requestOrigin = new URL(request.url).origin
    const hostname = parsedOrigin.hostname.toLowerCase()
    if (parsedOrigin.protocol !== "https:" && parsedOrigin.protocol !== "http:") return false

    return origin === requestOrigin ||
      hostname === trustedProductionHost ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname.endsWith(".v0.build") ||
      hostname === "v0.app" ||
      hostname.endsWith(".v0.app")
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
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

  const { bookingId, service, pickup, dropoff, distanceKm, durationMinutes, fuelPrice, helpLoading, budget, tipRate, promoCode } = body as Record<string, unknown>
  if (
    typeof bookingId !== "string" || !bookingIdPattern.test(bookingId) ||
    (service !== "cargo" && service !== "shop") ||
    typeof pickup !== "string" || pickup.trim().length < 2 || pickup.length > 180 ||
    typeof dropoff !== "string" || dropoff.trim().length < 2 || dropoff.length > 180 ||
    typeof distanceKm !== "number" || !Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 10000 ||
    typeof durationMinutes !== "number" || !Number.isFinite(durationMinutes) || durationMinutes < 0 || durationMinutes > 1440 ||
    typeof fuelPrice !== "number" || !Number.isFinite(fuelPrice) || fuelPrice < 0 || fuelPrice > 5 ||
    typeof helpLoading !== "boolean" ||
    typeof budget !== "number" || !Number.isFinite(budget) || budget < 0 || budget > 100000 ||
    typeof tipRate !== "number" || !Number.isFinite(tipRate) || tipRate < 0 || tipRate > 100 ||
    (promoCode !== undefined && promoCode !== "" && promoCode !== "BETA15")
  ) {
    return NextResponse.json({ error: "Booking details are incomplete or invalid." }, { status: 400 })
  }

  const isToronto = `${pickup} ${dropoff}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes("toronto")
  const { holdAmountCents: amount, orderTotal } = calculateBookingTotals({
    service,
    distanceKm,
    durationMinutes,
    fuelPrice,
    helpLoading,
    budget,
    tipRate,
    isToronto,
    promoCode: typeof promoCode === "string" ? promoCode : undefined,
  })

  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    return NextResponse.json({ error: "Stripe is not configured yet. Choose cash or set up the Stripe integration to authorize a card." }, { status: 503 })
  }

  try {
    const stripe = new Stripe(secretKey)
    const intent = await stripe.paymentIntents.create({
      amount,
      currency: "cad",
      capture_method: "manual",
      automatic_payment_methods: { enabled: true, allow_redirects: "never" },
      description: `Youber ${isToronto ? "Toronto" : "local"} booking authorization`,
      metadata: {
        booking_id: bookingId,
        service,
        route_type: isToronto ? "montreal_toronto" : "local",
        estimated_order_total_cad: orderTotal.toFixed(2),
        capture_policy: "late_cancellation_or_no_show_only",
      },
    }, { idempotencyKey: `youber-hold-${bookingId}` })

    if (!intent.client_secret) {
      return NextResponse.json({ error: "Could not prepare the card authorization." }, { status: 502 })
    }

    return NextResponse.json({
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      amount,
      currency: "CAD",
      dashboardUrl: `${process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ? "https://dashboard.stripe.com/test" : "https://dashboard.stripe.com"}/payments/${intent.id}`,
    })
  } catch {
    return NextResponse.json({ error: "Card authorization is temporarily unavailable. Please choose cash or try again." }, { status: 502 })
  }
}
