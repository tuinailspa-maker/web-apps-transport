import { createHmac, timingSafeEqual } from "node:crypto"
import { and, eq } from "drizzle-orm"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { smsDispatchRateLimits } from "@/lib/db/schema"

export const dispatchCookieName = "youber_dispatch_session"
const sessionLifetimeSeconds = 8 * 60 * 60

function sessionSecret() {
  const secret = process.env.DRIVER_DISPATCH_SESSION_SECRET
  return secret && secret.length >= 32 ? secret : null
}

function secureCompare(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

export function isSameOrigin(request: Request) {
  const requestUrl = new URL(request.url)
  const forwardedHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? requestUrl.protocol.slice(0, -1)
  const expectedOrigins = new Set([requestUrl.origin])
  if (forwardedHost) expectedOrigins.add(`${forwardedProtocol}://${forwardedHost}`)

  const origin = request.headers.get("origin")
  if (origin !== null) return expectedOrigins.has(origin)

  const referer = request.headers.get("referer")
  if (request.headers.get("sec-fetch-site") !== "same-origin" || !referer) return false
  try {
    return expectedOrigins.has(new URL(referer).origin)
  } catch {
    return false
  }
}

export function createDispatchSessionToken() {
  const secret = sessionSecret()
  if (!secret) return null
  const expiresAt = Math.floor(Date.now() / 1000) + sessionLifetimeSeconds
  const signature = createHmac("sha256", secret).update(`dispatch:v1:${expiresAt}`).digest("hex")
  return { value: `${expiresAt}.${signature}`, maxAge: sessionLifetimeSeconds }
}

export function verifyDispatchSession(request: Request) {
  const secret = sessionSecret()
  if (!secret) return false
  const cookie = request.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(`${dispatchCookieName}=`))
  const token = cookie?.slice(dispatchCookieName.length + 1)
  if (!token) return false
  const [expiresAtText, signature, ...extra] = token.split(".")
  if (extra.length || !/^\d{10}$/.test(expiresAtText) || !/^[a-f\d]{64}$/.test(signature)) return false
  const expiresAt = Number(expiresAtText)
  const now = Math.floor(Date.now() / 1000)
  if (expiresAt <= now || expiresAt > now + sessionLifetimeSeconds) return false
  const expected = createHmac("sha256", secret).update(`dispatch:v1:${expiresAt}`).digest("hex")
  return secureCompare(signature, expected)
}

export function hashCustomerPhone(phone: string) {
  const secret = sessionSecret()
  return secret ? createHmac("sha256", secret).update(`booking-phone:${phone}`).digest("hex") : null
}

export function hashCustomerPhoneLastTen(phone: string) {
  const digits = phone.replace(/\D/g, "")
  if (digits.length < 10) return null
  const secret = sessionSecret()
  return secret ? createHmac("sha256", secret).update(`booking-phone:${digits.slice(-10)}`).digest("hex") : null
}

export function verifyDispatchPin(input: unknown) {
  const configuredPin = process.env.DRIVER_DISPATCH_PIN
  return typeof input === "string" && input.length <= 64 && Boolean(configuredPin) && secureCompare(input, configuredPin!)
}

function lastForwardedAddress(value: string | null) {
  if (!value) return null
  const addresses = value.split(",").map(address => address.trim()).filter(Boolean)
  return addresses.at(-1) ?? null
}

function clientAddress(request: Request) {
  const trustedAddress = request.headers.get("x-real-ip") || lastForwardedAddress(request.headers.get("x-vercel-forwarded-for")) || lastForwardedAddress(request.headers.get("x-forwarded-for"))
  if (trustedAddress) return trustedAddress.slice(0, 128)
  if (process.env.NODE_ENV === "development") return "localhost"
  return null
}

export async function consumeRateLimit(request: Request, scope: string, maxRequests: number, windowSeconds: number, identity?: string) {
  const secret = sessionSecret()
  const address = identity ?? clientAddress(request)
  if (!secret || !address) return false
  const ipHash = createHmac("sha256", secret).update(`${scope}:${address}`).digest("hex")
  const result = await db.execute(sql`
    INSERT INTO sms_dispatch_rate_limits (ip_hash, window_started_at, request_count)
    VALUES (${ipHash}, now(), 1)
    ON CONFLICT (ip_hash) DO UPDATE SET
      request_count = CASE
        WHEN sms_dispatch_rate_limits.window_started_at < now() - (${windowSeconds} * interval '1 second') THEN 1
        ELSE sms_dispatch_rate_limits.request_count + 1
      END,
      window_started_at = CASE
        WHEN sms_dispatch_rate_limits.window_started_at < now() - (${windowSeconds} * interval '1 second') THEN now()
        ELSE sms_dispatch_rate_limits.window_started_at
      END
    RETURNING request_count
  `)
  return Number(result.rows[0]?.request_count) <= maxRequests
}

export async function clearRateLimit(request: Request, scope: string) {
  const secret = sessionSecret()
  const address = clientAddress(request)
  if (!secret || !address) return
  const ipHash = createHmac("sha256", secret).update(`${scope}:${address}`).digest("hex")
  await db.delete(smsDispatchRateLimits).where(and(eq(smsDispatchRateLimits.ipHash, ipHash)))
}
