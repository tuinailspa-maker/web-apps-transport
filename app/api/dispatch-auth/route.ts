import { NextResponse } from "next/server"
import { clearRateLimit, consumeRateLimit, createDispatchSessionToken, dispatchCookieName, isSameOrigin, verifyDispatchPin } from "@/lib/dispatch-security"

export const runtime = "nodejs"

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  if (!process.env.DRIVER_DISPATCH_PIN || !process.env.DRIVER_DISPATCH_SESSION_SECRET || process.env.DRIVER_DISPATCH_SESSION_SECRET.length < 32) {
    return NextResponse.json({ error: "Dispatch access is not configured." }, { status: 503 })
  }
  if (!await consumeRateLimit(request, "dispatch-pin", 5, 900)) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }
  const pin = body && typeof body === "object" ? (body as Record<string, unknown>).pin : undefined
  if (!verifyDispatchPin(pin)) return NextResponse.json({ error: "Invalid PIN." }, { status: 401 })

  const session = createDispatchSessionToken()
  if (!session) return NextResponse.json({ error: "Dispatch access is not configured." }, { status: 503 })
  await clearRateLimit(request, "dispatch-pin")
  const response = NextResponse.json({ ok: true })
  response.cookies.set(dispatchCookieName, session.value, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/api",
    maxAge: session.maxAge,
  })
  return response
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 })
  const response = NextResponse.json({ ok: true })
  response.cookies.set(dispatchCookieName, "", { httpOnly: true, secure: true, sameSite: "none", path: "/api", maxAge: 0 })
  return response
}
