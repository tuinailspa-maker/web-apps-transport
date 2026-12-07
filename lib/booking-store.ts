import type { DriverPromotion } from "@/lib/booking-pricing"

export type BookingStatus = "pending" | "confirmed" | "in_progress" | "completed" | "cancelled"
export type GuaranteeType = "cash" | "hold" | "interac" | "salon_cash"
export type HoldStatus = "none" | "authorized" | "deposit_selected" | "release_pending" | "released" | "captured" | "test_skipped"
export type SalonDropoffSettings = { address: string; hours: string; contactPhone: string }

export const DEFAULT_SALON_DROPOFF_SETTINGS: SalonDropoffSettings = {
  address: "1570 Rue Saint-Timothée, Montréal, QC H2L 3N9",
  hours: "By appointment",
  contactPhone: "",
}

const SALON_DROPOFF_SETTINGS_KEY = "youber-salon-dropoff-settings-v1"
export const SALON_DROPOFF_SETTINGS_UPDATED_EVENT = "youber-salon-dropoff-settings-updated"

export function readSalonDropoffSettings(): SalonDropoffSettings {
  try {
    const stored = window.localStorage.getItem(SALON_DROPOFF_SETTINGS_KEY)
    if (!stored) return DEFAULT_SALON_DROPOFF_SETTINGS
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== "object") return DEFAULT_SALON_DROPOFF_SETTINGS
    const settings = parsed as Partial<SalonDropoffSettings>
    return {
      address: typeof settings.address === "string" && settings.address.trim() ? settings.address : DEFAULT_SALON_DROPOFF_SETTINGS.address,
      hours: typeof settings.hours === "string" && settings.hours.trim() ? settings.hours : DEFAULT_SALON_DROPOFF_SETTINGS.hours,
      contactPhone: typeof settings.contactPhone === "string" ? settings.contactPhone : DEFAULT_SALON_DROPOFF_SETTINGS.contactPhone,
    }
  } catch {
    return DEFAULT_SALON_DROPOFF_SETTINGS
  }
}

export function saveSalonDropoffSettings(settings: SalonDropoffSettings) {
  window.localStorage.setItem(SALON_DROPOFF_SETTINGS_KEY, JSON.stringify(settings))
  window.dispatchEvent(new Event(SALON_DROPOFF_SETTINGS_UPDATED_EVENT))
}
export type DispatchStatus = "pending" | "assigned" | "in_progress" | "completed"

export type StoredBooking = {
  id: string
  createdAt: string
  status: BookingStatus
  service: "cargo" | "shop"
  requestType: string
  customerName: string
  customerPhone: string
  pickup: string
  dropoff: string
  date: string
  time: string
  routeType: "local" | "intercity"
  shoppingList: string
  customerNote?: string
  budget: number
  subtotal: number
  promoCode?: string
  promoDiscount?: number
  driverPromotion?: DriverPromotion
  driverPromoDiscount?: number
  preDriverPromoSubtotal?: number
  gst: number
  qst: number
  tipRate: number
  tipAmount: number
  cashDue: number
  actualItemTotal?: number
  upfrontItemBudgetReceived?: number
  upfrontItemBudgetConfirmed?: boolean
  receiptNote?: string
  finalDeliveryBill?: number
  guarantee: GuaranteeType
  holdStatus: HoldStatus
  holdAmount: number
  salonDepositAmount?: number
  salonDepositReceived?: number
  salonDepositConfirmed?: boolean
  salonReceiptIssued?: boolean
  salonReceiptIssuedAt?: string
  paymentIntentId?: string
  driverNote?: string
  assignedDriver?: "primary" | "assistant" | null
  assistantSupport?: boolean
  estimatedDurationMin?: number
  estimatedTravelMin?: number
  shoppingDurationMin?: number
  loadingDurationMin?: number
  bufferMin?: number
  estimatedDistanceKm?: number
  dispatchStatus?: DispatchStatus
  routeTripId?: string
}

export const DEFAULT_TRANSFER_BUFFER_MIN = 20

export function bookingWorkDuration(booking: Pick<StoredBooking, "service" | "routeType" | "estimatedDurationMin">) {
  return booking.estimatedDurationMin ?? (booking.service === "shop" ? 75 : booking.routeType === "intercity" ? 330 : 35)
}

export function bookingBuffer(booking: Pick<StoredBooking, "service" | "routeType" | "bufferMin">) {
  return booking.bufferMin ?? (booking.routeType === "intercity" ? 60 : booking.service === "shop" ? 20 : 25)
}

export function bookingStartMinutes(booking: Pick<StoredBooking, "time">) {
  const [hours, minutes] = booking.time.split(":").map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}

export function bookingEndMinutes(booking: Pick<StoredBooking, "service" | "routeType" | "estimatedDurationMin" | "bufferMin" | "time">) {
  return bookingStartMinutes(booking) + bookingWorkDuration(booking) + bookingBuffer(booking)
}

const STORAGE_KEY = "youber-bookings-v1"
export const BOOKINGS_UPDATED_EVENT = "youber-bookings-updated"
export const DISPATCH_SETTINGS_KEY = "youber-dispatch-calendar-v2"
export const DISPATCH_SETTINGS_UPDATED_EVENT = "youber-dispatch-settings-updated"

export type DayAvailabilitySettings = { hasAssistant: boolean }
export type DispatchAvailabilitySettings = { staffByDate: Record<string, DayAvailabilitySettings> }

export function readDispatchAvailabilitySettings(): DispatchAvailabilitySettings {
  try {
    const stored = window.localStorage.getItem(DISPATCH_SETTINGS_KEY)
    if (!stored) return { staffByDate: {} }
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== "object") return { staffByDate: {} }
    const staffByDate = (parsed as Partial<DispatchAvailabilitySettings>).staffByDate
    return staffByDate && typeof staffByDate === "object" ? { staffByDate } : { staffByDate: {} }
  } catch {
    return { staffByDate: {} }
  }
}

export function readBookings(): StoredBooking[] {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((booking): booking is StoredBooking => Boolean(
      booking && typeof booking === "object" &&
      typeof booking.id === "string" &&
      ["pending", "confirmed", "in_progress", "completed", "cancelled"].includes(booking.status),
    ))
  } catch {
    return []
  }
}

export function saveBooking(booking: StoredBooking) {
  const current = readBookings()
  const next = [booking, ...current.filter(item => item.id !== booking.id)]
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(BOOKINGS_UPDATED_EVENT))
  return next
}

export function updateBooking(id: string, updates: Partial<StoredBooking>, syncDispatch = true) {
  const next = readBookings().map(booking => booking.id === id ? { ...booking, ...updates } : booking)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(BOOKINGS_UPDATED_EVENT))
  if (syncDispatch) {
    void fetch("/api/booking-tracking", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: id, updates }),
      keepalive: true,
    }).catch(() => undefined)
  }
  return next
}
