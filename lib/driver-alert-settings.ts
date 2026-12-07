import { eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { smsDispatchSettings } from "@/lib/db/schema"

const defaultDriverAlertPhone = "+14387777043"
type RuntimeFallback = { phone: string }
const globalForSettings = globalThis as typeof globalThis & { driverAlertPhoneFallback?: RuntimeFallback }
const fallback = globalForSettings.driverAlertPhoneFallback ?? { phone: defaultDriverAlertPhone }
globalForSettings.driverAlertPhoneFallback = fallback

async function ensureSettingsTable() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sms_dispatch_settings (
      id integer PRIMARY KEY,
      driver_alert_phone text NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `)
}

export async function getDriverAlertPhone() {
  try {
    await ensureSettingsTable()
    const [settings] = await db.select({ phone: smsDispatchSettings.driverAlertPhone })
      .from(smsDispatchSettings)
      .where(eq(smsDispatchSettings.id, 1))
      .limit(1)
    if (settings?.phone) {
      fallback.phone = settings.phone
      return { phone: settings.phone, fallback: false }
    }

    await db.insert(smsDispatchSettings).values({ id: 1, driverAlertPhone: defaultDriverAlertPhone }).onConflictDoUpdate({
      target: smsDispatchSettings.id,
      set: { driverAlertPhone: defaultDriverAlertPhone, updatedAt: new Date() },
    })
    fallback.phone = defaultDriverAlertPhone
    return { phone: defaultDriverAlertPhone, fallback: false }
  } catch {
    return { phone: fallback.phone, fallback: true }
  }
}

export async function saveDriverAlertPhone(phone: string) {
  try {
    await ensureSettingsTable()
    await db.insert(smsDispatchSettings).values({ id: 1, driverAlertPhone: phone }).onConflictDoUpdate({
      target: smsDispatchSettings.id,
      set: { driverAlertPhone: phone, updatedAt: new Date() },
    })
    fallback.phone = phone
    return { phone, fallback: false }
  } catch {
    fallback.phone = phone
    return { phone, fallback: true }
  }
}
