export type BookingService = "cargo" | "shop"

export type DriverPromotion =
  | { kind: "percent"; value: number }
  | { kind: "fixed"; value: number }
  | { kind: "code"; code: "BETA15" }

export type BookingPricingInput = {
  service: BookingService
  distanceKm: number
  durationMinutes: number
  fuelPrice: number
  helpLoading: boolean
  budget: number
  tipRate: number
  isToronto: boolean
  promoCode?: string
}

export const roundCurrency = (amount: number) =>
  Math.round((amount + Number.EPSILON) * 100) / 100

export function calculateDriverPromotionDiscount(serviceSubtotal: number, promotion: DriverPromotion) {
  const base = Number.isFinite(serviceSubtotal) ? Math.max(0, roundCurrency(serviceSubtotal)) : 0
  const value = promotion.kind === "code" ? 15 : Number.isFinite(promotion.value) ? promotion.value : 0
  const rate = promotion.kind === "percent" ? Math.min(100, Math.max(0, value)) : promotion.kind === "code" ? 15 : 0
  const requested = promotion.kind === "fixed" ? Math.max(0, value) : base * rate / 100
  return Math.min(base, roundCurrency(requested))
}

export function formatHoldCurrency(amount: number, language: "EN" | "FR" | "VI") {
  const locale = language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA"
  const value = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
  return language === "FR" ? `${value} $ CAD` : `$${value} CAD`
}

export function calculateServiceFare(
  service: BookingService,
  { distanceKm, durationMinutes, fuelPrice, helpLoading, isToronto }: Pick<BookingPricingInput, "distanceKm" | "durationMinutes" | "fuelPrice" | "helpLoading" | "isToronto">,
) {
  const fuelLiters = distanceKm * (isToronto ? 8 : 7.8) / 100
  const fuelCost = fuelLiters * fuelPrice

  if (service === "cargo") {
    return 20 + 1.8 * distanceKm + 0.25 * durationMinutes + fuelCost + (helpLoading ? 20 : 0)
  }

  return 18 + 1.5 * distanceKm + 0.2 * durationMinutes + fuelCost
}

export function calculateBookingTotals(input: BookingPricingInput) {
  const fuelLiters = input.distanceKm * (input.isToronto ? 8 : 7.8) / 100
  const fuelCost = fuelLiters * input.fuelPrice
  const fee = calculateServiceFare(input.service, input)
  const promoDiscount = input.promoCode === "BETA15" ? roundCurrency(fee * 0.15) : 0
  const subtotal = roundCurrency(fee - promoDiscount)
  const gstAmount = roundCurrency(subtotal * 0.05)
  const qstAmount = roundCurrency(subtotal * 0.09975)
  const tipAmount = roundCurrency(subtotal * input.tipRate / 100)
  const serviceTotal = subtotal + gstAmount + qstAmount + tipAmount
  const orderTotal = serviceTotal + (input.service === "shop" ? input.budget : 0)
  const estimatedTotal = serviceTotal
  const holdAmountCents = Math.max(2500, Math.round((orderTotal + Number.EPSILON) * 20))

  return {
    fee,
    fuelLiters,
    fuelCost,
    subtotal,
    promoDiscount,
    gstAmount,
    qstAmount,
    tipAmount,
    estimatedTotal,
    orderTotal,
    holdAmountCents,
  }
}
