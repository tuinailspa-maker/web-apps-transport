import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const smsDispatchSettings = pgTable("sms_dispatch_settings", {
  id: integer("id").primaryKey(),
  driverAlertPhone: text("driver_alert_phone").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const smsDispatches = pgTable("sms_dispatches", {
  bookingId: uuid("booking_id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const smsDispatchRateLimits = pgTable("sms_dispatch_rate_limits", {
  ipHash: text("ip_hash").primaryKey(),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull().defaultNow(),
  requestCount: integer("request_count").notNull().default(0),
})
