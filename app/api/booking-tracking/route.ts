import { NextResponse } from "next/server"
import { and, eq, inArray, or, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { bookingTracking } from "@/lib/db/schema"
import { consumeRateLimit, hashCustomerPhone, isSameOrigin, verifyDispatchSession } from "@/lib/dispatch-security"
import { normalizePhoneNumber } from "@/lib/sms-phone"

export const runtime = "nodejs"

const statuses = ["pending", "confirmed", "in_progress", "completed", "cancelled"] as const
const writableFields = new Set([
  "status", "dispatchStatus", "service", "requestType", "pickup", "dropoff", "date", "time", "routeType", "shoppingList", "customerNote", "driverNote", "budget", "subtotal", "gst", "qst", "tipRate", "tipAmount", "cashDue", "finalDeliveryBill", "actualItemTotal", "upfrontItemBudgetReceived", "upfrontItemBudgetConfirmed", "salonDepositReceived", "salonDepositConfirmed", "salonReceiptIssued", "salonReceiptIssuedAt", "holdStatus", "assignedDriver", "assistantSupport", "routeTripId",
])

function bookingKey(value: string | null) {
  const cleaned = (value ?? "").trim().replace(/^#+/, "").trim().toUpperCase()
  return /^[A-Z0-9-]{7,64}$/.test(cleaned) ? cleaned : null
}

function validDispatchUpdates(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const updates: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(value)) {
    if (!writableFields.has(key)) continue
    if (key === "status") {
      if (typeof field !== "string" || !statuses.includes(field as typeof statuses[number])) return null
      updates[key] = field
    } else if (key === "dispatchStatus") {
      if (field !== null && !["pending", "assigned", "in_progress", "completed"].includes(String(field))) return null
      updates[key] = field
    } else if (["budget", "subtotal", "gst", "qst", "tipRate", "tipAmount", "cashDue", "finalDeliveryBill", "actualItemTotal", "upfrontItemBudgetReceived", "salonDepositReceived"].includes(key)) {
      if (field !== null && (typeof field !== "number" || !Number.isFinite(field) || field < 0 || field > 1_000_000)) return null
      updates[key] = field
    } else if (["upfrontItemBudgetConfirmed", "salonDepositConfirmed", "salonReceiptIssued", "assistantSupport"].includes(key)) {
      if (typeof field !== "boolean") return null
      updates[key] = field
    } else if (key === "assignedDriver") {
      if (field !== "primary" && field !== "assistant" && field !== null) return null
      updates[key] = field
    } else if (key === "service") {
      if (field !== "cargo" && field !== "shop") return null
      updates[key] = field
    } else if (key === "routeType") {
      if (field !== "local" && field !== "intercity") return null
      updates[key] = field
    } else if (key === "holdStatus") {
      if (!new Set(["none", "authorized", "deposit_selected", "release_pending", "released", "captured", "test_skipped"]).has(String(field))) return null
      updates[key] = field
    } else if (key === "routeTripId") {
      if (typeof field !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(field)) return null
      updates[key] = field
    } else if (field === null || typeof field === "string") {
      if (typeof field === "string" && field.length > 2_000) return null
      if (key === "date" && field !== null && !/^\d{4}-\d{2}-\d{2}$/.test(field as string)) return null
      if (key === "time" && field !== null && !/^\d{2}:\d{2}$/.test(field as string)) return null
      updates[key] = field
    } else {
      return null
    }
  }
  return Object.keys(updates).length > 0 ? updates : null
}

export async function GET(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  const url = new URL(request.url)
  if (url.searchParams.get("dispatch") === "1") {
    if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
    const rows = await db.select().from(bookingTracking).orderBy(sql`${bookingTracking.updatedAt} DESC`).limit(500)
    return NextResponse.json({ bookings: rows.map(row => ({ ...(row.trackingData as Record<string, unknown>), id: row.bookingId, status: row.status })) }, { headers: { "Cache-Control": "no-store" } })
  }

  return NextResponse.json({ error: "No booking matched those details." }, { status: 404 })
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  const contentLength = Number(request.headers.get("content-length") ?? 0)
  if (contentLength > 1_024) return NextResponse.json({ error: "Request is too large." }, { status: 413 })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }) }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  const input = body as Record<string, unknown>
  const key = bookingKey(typeof input.booking === "string" ? input.booking : null)
  const phone = normalizePhoneNumber(input.phone)
  if (!key || !phone) return NextResponse.json({ error: "No booking matched those details." }, { status: 404 })
  const phoneHashes = [hashCustomerPhone(phone), hashCustomerPhone(phone.replace(/\D/g, "").slice(-10))].filter((hash): hash is string => Boolean(hash))
  if (!phoneHashes.length) return NextResponse.json({ error: "Booking lookup is temporarily unavailable." }, { status: 503 })
  const [ipAllowed, phoneAllowed] = await Promise.all([
    consumeRateLimit(request, "booking-tracking-ip", 120, 60),
    consumeRateLimit(request, "booking-tracking-phone", 30, 60, `phone:${phoneHashes.at(-1)}`),
  ])
  if (!ipAllowed || !phoneAllowed) return NextResponse.json({ error: "Too many status checks. Please try again shortly." }, { status: 429 })

  const matches = await db.select().from(bookingTracking).where(and(
    or(
      sql`${bookingTracking.bookingId}::text ILIKE ${`${key}%`}`,
      sql`upper(coalesce(${bookingTracking.trackingData}->>'code', '')) = ${key}`,
    ),
    inArray(bookingTracking.phoneHash, phoneHashes),
  )).limit(2)
  if (matches.length !== 1) return NextResponse.json({ error: "No booking matched those details." }, { status: 404 })

  const row = matches[0]
  const data = row.trackingData as Record<string, unknown>
  const estimatedTotal = Number(data.finalDeliveryBill ?? data.cashDue ?? (Number(data.subtotal ?? 0) + Number(data.gst ?? 0) + Number(data.qst ?? 0) + Number(data.tipAmount ?? 0)))
  return NextResponse.json({ booking: {
    id: row.bookingId,
    status: row.status,
    service: data.service,
    requestType: data.requestType,
    pickup: data.pickup,
    dropoff: data.dropoff,
    date: data.date,
    time: data.time,
    routeType: data.routeType,
    shoppingList: data.shoppingList,
    customerNote: data.customerNote,
    driverNote: data.driverNote,
    estimatedTotal: Number.isFinite(estimatedTotal) ? estimatedTotal : 0,
    updatedAt: row.updatedAt,
  } }, { headers: { "Cache-Control": "no-store" } })
}

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }) }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  const input = body as Record<string, unknown>
  if (typeof input.bookingId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.bookingId)) return NextResponse.json({ error: "Invalid booking." }, { status: 400 })
  const updates = validDispatchUpdates(input.updates)
  if (!updates) return NextResponse.json({ error: "Invalid booking update." }, { status: 400 })

  const [updated] = await db.update(bookingTracking).set({
    ...(typeof updates.status === "string" ? { status: updates.status } : {}),
    trackingData: sql`${bookingTracking.trackingData} || ${JSON.stringify(updates)}::jsonb`,
    updatedAt: new Date(),
  }).where(eq(bookingTracking.bookingId, input.bookingId)).returning({ bookingId: bookingTracking.bookingId })
  if (!updated) return NextResponse.json({ error: "Booking not found." }, { status: 404 })
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
}
