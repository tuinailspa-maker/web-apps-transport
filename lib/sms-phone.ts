export function normalizePhoneNumber(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null
  const trimmed = value.trim()
  const compact = trimmed.replace(/[\s().\/-]/g, "")
  if (!/^\+?\d+$/.test(compact)) return null
  if (compact.startsWith("+")) {
    return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null
  }
  if (compact.length === 10) return `+1${compact}`
  if (compact.length === 11 && compact.startsWith("1")) return `+${compact}`
  return null
}
