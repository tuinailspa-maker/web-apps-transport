import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { smsDispatches } from "@/lib/db/schema"
import { consumeRateLimit, isSameOrigin, verifyDispatchSession } from "@/lib/dispatch-security"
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
      if (!await consumeRateLimit(request, "dispatch-test-sms", 3, 3_600)) return NextResponse.json({ error: "Too many test messages. Try again later." }, { status: 429 })
      const settings = await getDriverAlertPhone()
      if (!settings.phone) return NextResponse.json({ error: "Save a driver alert phone number first." }, { status: 409 })
      await sendTwilioSms({ to: settings.phone, body: "[Kia Carnival Ride & Shopping] Test notification from dispatch. Driver SMS alerts are configured." })
      return NextResponse.json({ ok: true })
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
    if (!await consumeRateLimit(request, "public-booking-sms", 5, 86_400)) {
      return NextResponse.json({ error: "SMS booking limit reached. Please contact the driver directly." }, { status: 429 })
    }

    const settings = await getDriverAlertPhone()
    if (!settings.phone) return NextResponse.json({ error: "Driver SMS alerts have not been configured." }, { status: 503 })

    const [claim] = await db.insert(smsDispatches).values({ bookingId }).onConflictDoNothing().returning({ bookingId: smsDispatches.bookingId })
    if (!claim) return NextResponse.json({ ok: true, duplicate: true })

    const fee = ((feeCents as number) / 100).toFixed(2)
    const customerMessage = `[Kia Carnival Ride & Shopping] Booking ${bookingId.slice(0, 8).toUpperCase()} received: ${(requestType as string).trim()}. ${date} at ${time}. Pickup: ${(pickup as string).trim()}. Drop-off: ${(dropoff as string).trim()}. Estimated service fee: CAD $${fee}. We will confirm shortly.`
    const driverMessage = `[Kia Carnival Ride & Shopping] NEW BOOKING ${bookingId.slice(0, 8).toUpperCase()} · ${(customerName as string).trim()} · ${customerPhone} · ${date} ${time} · ${(pickup as string).trim()} → ${(dropoff as string).trim()} · ${service} · CAD $${fee}`
    const results = await Promise.allSettled([
      sendTwilioSms({ to: customerPhone, body: customerMessage }),
      sendTwilioSms({ to: settings.phone, body: driverMessage }),
    ])
    const failedResult = results.find((result): result is PromiseRejectedResult => result.status === "rejected")
    if (failedResult) {
      if (failedResult.reason instanceof TwilioSmsError) {
        return NextResponse.json({ error: failedResult.reason.message, code: failedResult.reason.code }, { status: 502 })
      }
      return NextResponse.json({ error: "One or more booking notifications could not be sent." }, { status: 502 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof TwilioSmsError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 502 })
    }
    return NextResponse.json({ error: "SMS notifications are temporarily unavailable." }, { status: 503 })
  }
}
