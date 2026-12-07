type TwilioMessage = { to: string; body: string }

export async function sendTwilioSms({ to, body }: TwilioMessage): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const from = process.env.TWILIO_PHONE_NUMBER
  if (!accountSid || !authToken || !from) throw new Error("SMS service is not configured")
  if (!/^AC[a-f\d]{32}$/i.test(accountSid)) throw new Error("SMS service is not configured")

  const form = new URLSearchParams({ To: to, From: from, Body: body })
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
  if (!response.ok) throw new Error("SMS service rejected the message")
}
