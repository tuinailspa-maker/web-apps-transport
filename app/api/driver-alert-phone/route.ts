import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { smsDispatchSettings } from "@/lib/db/schema"
import { isSameOrigin, verifyDispatchSession } from "@/lib/dispatch-security"
import { normalizePhoneNumber } from "@/lib/sms-phone"

export const runtime = "nodejs"

export async function GET(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  try {
    const [settings] = await db.select({ phone: smsDispatchSettings.driverAlertPhone }).from(smsDispatchSettings).where(eq(smsDispatchSettings.id, 1)).limit(1)
    return NextResponse.json({ phone: settings?.phone ?? "" }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Dispatch settings are unavailable." }, { status: 503 })
  }
}

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }
  const phone = normalizePhoneNumber(body && typeof body === "object" ? (body as Record<string, unknown>).phone : undefined)
  if (!phone) return NextResponse.json({ error: "Enter a valid phone number, including country code." }, { status: 400 })

  try {
    await db.insert(smsDispatchSettings).values({ id: 1, driverAlertPhone: phone }).onConflictDoUpdate({
      target: smsDispatchSettings.id,
      set: { driverAlertPhone: phone, updatedAt: new Date() },
    })
    return NextResponse.json({ phone })
  } catch {
    return NextResponse.json({ error: "Could not save the dispatch phone number." }, { status: 503 })
  }
}
