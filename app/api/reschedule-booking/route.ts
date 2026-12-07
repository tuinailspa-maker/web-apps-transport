import { NextResponse } from "next/server"
import { and, eq, inArray, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { bookingTracking } from "@/lib/db/schema"
import { consumeRateLimit, isSameOrigin, verifyDispatchSession } from "@/lib/dispatch-security"
import { normalizePhoneNumber } from "@/lib/sms-phone"
import { sendTwilioSms } from "@/lib/twilio-sms"

export const runtime = "nodejs"

const bookingIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const activeStatuses = ["pending", "confirmed", "in_progress"]

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function validTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  const contentLength = Number(request.headers.get("content-length") ?? 0)
  if (contentLength > 2_048) return NextResponse.json({ error: "Request is too large." }, { status: 413 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  const input = body as Record<string, unknown>
  if (typeof input.bookingId !== "string" || !bookingIdPattern.test(input.bookingId) || !validDate(input.date) || !validTime(input.time)) {
    return NextResponse.json({ error: "Choose a valid date and time." }, { status: 400 })
  }

  try {
    if (!await consumeRateLimit(request, "dispatch-reschedule", 30, 3_600)) {
      return NextResponse.json({ error: "Too many schedule changes. Try again later." }, { status: 429 })
    }

    const [booking] = await db.select({ status: bookingTracking.status, trackingData: bookingTracking.trackingData })
      .from(bookingTracking)
      .where(eq(bookingTracking.bookingId, input.bookingId))
      .limit(1)
    if (!booking || !activeStatuses.includes(booking.status)) {
      return NextResponse.json({ error: "This appointment can no longer be rescheduled." }, { status: 409 })
    }
    const trackingData = booking.trackingData as Record<string, unknown>
    const customerPhone = normalizePhoneNumber(trackingData.customerPhone)
    if (!customerPhone) return NextResponse.json({ error: "The customer phone number is unavailable." }, { status: 409 })

    const [saved] = await db.update(bookingTracking).set({
      trackingData: sql`${bookingTracking.trackingData} || ${JSON.stringify({ date: input.date, time: input.time })}::jsonb`,
      updatedAt: new Date(),
    }).where(and(eq(bookingTracking.bookingId, input.bookingId), inArray(bookingTracking.status, activeStatuses)))
      .returning({ bookingId: bookingTracking.bookingId })
    if (!saved) return NextResponse.json({ error: "This appointment can no longer be rescheduled." }, { status: 409 })

    try {
      await sendTwilioSms({
        to: customerPhone,
        body: `[Kia Carnival Ride & Shopping] Your appointment has been rescheduled to ${input.date} at ${input.time} (Montreal local time). Please contact your driver if you have any questions.`,
      })
      return NextResponse.json({ saved: true, smsSent: true }, { headers: { "Cache-Control": "no-store" } })
    } catch {
      return NextResponse.json({ saved: true, smsSent: false, error: "Schedule saved, but the SMS notification could not be sent." }, { status: 502, headers: { "Cache-Control": "no-store" } })
    }
  } catch {
    return NextResponse.json({ error: "Schedule changes are temporarily unavailable." }, { status: 503 })
  }
}
