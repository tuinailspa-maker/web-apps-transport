import { NextResponse } from "next/server"
import { isSameOrigin, verifyDispatchSession } from "@/lib/dispatch-security"
import { normalizePhoneNumber } from "@/lib/sms-phone"
import { getDriverAlertPhone, saveDriverAlertPhone } from "@/lib/driver-alert-settings"

export const runtime = "nodejs"

export async function GET(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  if (!verifyDispatchSession(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  const settings = await getDriverAlertPhone()
  return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } })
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

  const settings = await saveDriverAlertPhone(phone)
  return NextResponse.json(settings)
}
