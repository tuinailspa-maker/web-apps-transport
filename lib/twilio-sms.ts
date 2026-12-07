import { normalizePhoneNumber } from "@/lib/sms-phone"

type TwilioMessage = { to: string; body: string }

export class TwilioSmsError extends Error {
  constructor(message: string, public readonly code: number | null = null) {
    super(message)
    this.name = "TwilioSmsError"
  }
}

export async function sendTwilioSms({ to, body }: TwilioMessage): Promise<string> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const from = process.env.TWILIO_PHONE_NUMBER
  if (!accountSid || !authToken || !from) throw new Error("SMS service is not configured")
  if (!/^AC[a-f\d]{32}$/i.test(accountSid)) throw new Error("SMS service is not configured")
  const normalizedTo = normalizePhoneNumber(to)
  if (!normalizedTo) throw new Error("Enter a valid US or Canadian phone number.")

  const form = new URLSearchParams({ To: normalizedTo, From: from, Body: body })
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { message?: unknown; code?: unknown } | null
    const message = typeof payload?.message === "string" && payload.message.trim()
      ? payload.message.trim().slice(0, 300)
      : `Twilio returned HTTP ${response.status}.`
    const code = typeof payload?.code === "number" ? ` (Twilio ${payload.code})` : ""
    throw new TwilioSmsError(`${message}${code}`, typeof payload?.code === "number" ? payload.code : null)
  }

  const payload = await response.json().catch(() => null) as { sid?: unknown } | null
  if (typeof payload?.sid !== "string" || !payload.sid.trim()) {
    throw new Error("Twilio accepted the SMS but did not return a Message SID.")
  }
  return payload.sid
}
