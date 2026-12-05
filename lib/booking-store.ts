import type { DriverPromotion } from "@/lib/booking-pricing"

export type BookingStatus = "pending" | "confirmed" | "in_progress" | "completed" | "cancelled"
export type GuaranteeType = "cash" | "hold" | "interac"
export type HoldStatus = "none" | "authorized" | "deposit_selected" | "release_pending" | "released" | "captured" | "test_skipped"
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
  paymentIntentId?: string
  driverNote?: string
  assignedDriver?: "primary" | "assistant" | null
  assistantSupport?: boolean
  dispatchStatus?: DispatchStatus
}

const STORAGE_KEY = "youber-bookings-v1"
export const BOOKINGS_UPDATED_EVENT = "youber-bookings-updated"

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

export function updateBooking(id: string, updates: Partial<StoredBooking>) {
  const next = readBookings().map(booking => booking.id === id ? { ...booking, ...updates } : booking)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(BOOKINGS_UPDATED_EVENT))
  return next
}
