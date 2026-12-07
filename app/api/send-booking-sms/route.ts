import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { bookingTracking, smsDispatches } from "@/lib/db/schema"
import { consumeRateLimit, hashCustomerPhoneLastTen, isSameOrigin, verifyDispatchSession } from "@/lib/dispatch-security"
import { normalizePhoneNumber } from "@/lib/sms-phone"
import { sendTwilioSms, TwilioSmsError } from "@/lib/twilio-sms"
import { getDriverAlertPhone } from "@/lib/driver-alert-settings"

export const runtime = "nodejs"

const bookingIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const shortText = (value: unknown, maxLength: number) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  const contentLength = Number(request.headers.get("content-length") ?? 0)
  if (contentLength > 8_192) return NextResponse.json({ error: "Request is too large." }, { status: 413 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  const input = body as Record<string, unknown>

  try {
    if (input.kind === "test") {
      if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
      const settings = await getDriverAlertPhone()
      if (!settings.phone) return NextResponse.json({ error: "Save a driver alert phone number first." }, { status: 409 })
      const sid = await sendTwilioSms({ to: settings.phone, body: "[Kia Carnival Ride & Shopping] Test notification from dispatch. Driver SMS alerts are configured." })
      return NextResponse.json({ ok: true, sid })
    }

    const bookingId = input.bookingId
    const customerName = input.customerName
    const customerPhone = normalizePhoneNumber(input.customerPhone)
    const pickup = input.pickup
    const dropoff = input.dropoff
    const date = input.date
    const time = input.time
    const requestType = input.requestType
    const service = input.service
    const feeCents = input.feeCents
    if (
      input.kind !== "booking" || input.smsConsent !== true ||
      typeof bookingId !== "string" || !bookingIdPattern.test(bookingId) ||
      !shortText(customerName, 80) || !customerPhone ||
      !shortText(pickup, 160) || !shortText(dropoff, 160) ||
      !shortText(date, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(date as string) ||
      !shortText(time, 5) || !/^\d{2}:\d{2}$/.test(time as string) ||
      !shortText(requestType, 80) || !["ride", "cargo", "shop"].includes(service as string) ||
      !Number.isSafeInteger(feeCents) || (feeCents as number) < 0 || (feeCents as number) > 2_000_000
    ) {
      return NextResponse.json({ error: "The booking details could not be verified." }, { status: 400 })
    }
    const [ipAllowed, phoneAllowed] = await Promise.all([
      consumeRateLimit(request, "public-booking-sms-ip", 20, 3_600),
      consumeRateLimit(request, "public-booking-sms-phone", 20, 3_600, `phone:${customerPhone}`),
    ])
    if (!ipAllowed || !phoneAllowed) {
      return NextResponse.json({ error: "SMS booking limit reached. Please try again later or contact the driver directly." }, { status: 429 })
    }

    const booking = input.booking
    if (!booking || typeof booking !== "object" || Array.isArray(booking)) return NextResponse.json({ error: "The booking details could not be verified." }, { status: 400 })
    const bookingData = booking as Record<string, unknown>
    if (bookingData.id !== bookingId || bookingData.status !== "pending" || normalizePhoneNumber(bookingData.customerPhone) !== customerPhone) {
      return NextResponse.json({ error: "The booking details could not be verified." }, { status: 400 })
    }
    const phoneHash = hashCustomerPhoneLastTen(customerPhone)
    if (!phoneHash) return NextResponse.json({ error: "Booking tracking is temporarily unavailable." }, { status: 503 })
    const allowedBookingFields = [
      "id", "code", "createdAt", "status", "service", "requestType", "customerName", "customerPhone", "pickup", "dropoff", "date", "time", "routeType", "shoppingList", "customerNote", "budget", "subtotal", "promoCode", "promoDiscount", "driverPromotion", "driverPromoDiscount", "preDriverPromoSubtotal", "gst", "qst", "tipRate", "tipAmount", "cashDue", "actualItemTotal", "upfrontItemBudgetReceived", "upfrontItemBudgetConfirmed", "receiptNote", "finalDeliveryBill", "guarantee", "holdStatus", "holdAmount", "salonDepositAmount", "salonDepositReceived", "salonDepositConfirmed", "salonReceiptIssued", "salonReceiptIssuedAt", "paymentIntentId", "driverNote", "assignedDriver", "assistantSupport", "estimatedDurationMin", "estimatedTravelMin", "shoppingDurationMin", "loadingDurationMin", "bufferMin", "estimatedDistanceKm", "dispatchStatus",
    ]
    const trackingData = Object.fromEntries(allowedBookingFields.flatMap(key => {
      const value = bookingData[key]
      return value === null || typeof value === "string" && value.length <= 2_000 || typeof value === "number" && Number.isFinite(value) || typeof value === "boolean" ? [[key, value]] : []
    }))
    trackingData.customerPhone = customerPhone
    await db.insert(bookingTracking).values({ bookingId, phoneHash, status: "pending", trackingData }).onConflictDoNothing()
    const settings = await getDriverAlertPhone()
    if (!settings.phone) return NextResponse.json({ error: "Driver SMS alerts have not been configured." }, { status: 503 })
    const [claim] = await db.insert(smsDispatches).values({ bookingId }).onConflictDoNothing().returning({ bookingId: smsDispatches.bookingId })
    if (!claim) return NextResponse.json({ ok: true, duplicate: true })

    const fee = ((feeCents as number) / 100).toFixed(2)
    const siteOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : new URL(request.url).origin
    const trackingUrl = new URL("/", siteOrigin)
    trackingUrl.searchParams.set("booking", bookingId.slice(0, 8).toUpperCase())
    const customerMessage = `[Kia Carnival Ride & Shopping] Booking ${bookingId.slice(0, 8).toUpperCase()} received: ${(requestType as string).trim()}. ${date} at ${time}. Pickup: ${(pickup as string).trim()}. Drop-off: ${(dropoff as string).trim()}. Estimated service fee: CAD $${fee}. Track status: ${trackingUrl.toString()}`
    const driverMessage = `[Kia Carnival Ride & Shopping] NEW BOOKING ${bookingId.slice(0, 8).toUpperCase()} · ${(customerName as string).trim()} · ${customerPhone} · ${date} ${time} · ${(pickup as string).trim()} → ${(dropoff as string).trim()} · ${service} · CAD $${fee}`
    const notifications = [
      { recipient: "customer" as const, to: customerPhone, body: customerMessage },
      { recipient: "driver" as const, to: settings.phone, body: driverMessage },
    ]
    const results = await Promise.allSettled(notifications.map(({ to, body }) => sendTwilioSms({ to, body })))
    const failures = results.flatMap((result, index) => {
      if (result.status !== "rejected") return []
      const reason = result.reason
      return [{
        recipient: notifications[index].recipient,
        error: reason instanceof TwilioSmsError ? reason.message : "SMS notification could not be sent. Please try again later.",
        code: reason instanceof TwilioSmsError ? reason.code : null,
      }]
    })
    if (failures.length > 0) {
      return NextResponse.json({ error: failures[0].error, code: failures[0].code, failures }, { status: 502 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof TwilioSmsError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 502 })
    }
    return NextResponse.json({ error: "SMS notifications are temporarily unavailable." }, { status: 503 })
  }
}
