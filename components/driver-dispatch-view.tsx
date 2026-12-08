"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import useSWR from "swr"
import { ArrowLeft, CarFront, Check, Clock3, CreditCard, LockKeyhole, LockKeyholeOpen, MapPin, Navigation, Phone, Route, ShieldCheck, ShoppingBasket, Tag, WalletCards } from "lucide-react"
import { calculateDriverPromotionDiscount, roundCurrency, type DriverPromotion } from "@/lib/booking-pricing"
import { updateBooking, type BookingStatus, type SalonDropoffSettings, type StoredBooking } from "@/lib/booking-store"
import { calculateFinalDeliveryBill, calculateItemVariance, formatSettlementMoney, settlementLabels } from "@/lib/personal-shopper-settlement"
import { ItemAdvanceReceipt } from "@/components/item-advance-receipt"
import { DispatchTripFlow } from "@/components/dispatch-trip-flow"
import { AppointmentDispatchCalendar } from "@/components/appointment-dispatch-calendar"
import { DriverDispatchSidebar } from "@/components/driver-dispatch-sidebar"

type Language = "EN" | "FR" | "VI"
type Props = { language: Language; onLanguageChange: (language: Language) => void; onBack: () => void; salonDropoffSettings: SalonDropoffSettings; onSalonDropoffSettingsChange: (settings: SalonDropoffSettings) => void; fuelPrice: number; onFuelPriceChange: (value: number) => void; onFuelPriceReset: () => void }

const labels = {
  EN: { title: "Driver dispatch", subtitle: "2026 Kia Carnival · Montreal operations", fuelPrice: "Fuel Price ($/L)", fuelModel: "2026 Carnival Hybrid · 7.8 L/100 km city · 8.0 L/100 km highway", fuelReset: "Apply today's default · $1.65/L", fuelDown: "Reduce fuel price by $0.05/L", fuelUp: "Increase fuel price by $0.05/L", customer: "Customer view", pending: "Awaiting confirmation", confirmed: "Card held / deposit", in_progress: "On the road", completed: "Completed", cancelled: "Cancelled", local: "Montreal local", intercity: "Montreal–Toronto", all: "All routes", today: "Bookings", promotionTitle: "Apply Customer Promotion", promotionIntro: "Discount applies to the service subtotal before tax and tip; shopping items are unchanged.", promotionType: "Discount type", promotionPercent: "Percent off", promotionFixed: "Fixed amount", promotionValue: "Custom discount", promotionApply: "Apply custom discount", promotionRemove: "Remove promotion", promotionActive: "Applied", promotion10: "10% off", promotion15: "15% off", promotion20: "20% off", promotion10Cad: "$10 CAD", promotion15Cad: "$15 CAD", promotionBeta15: "BETA15 · 15%", empty: "No bookings yet", emptyHint: "New customer reservations will appear here automatically.", confirm: "Confirm booking", start: "Start trip", complete: "Cash collected · complete", customerLabel: "Customer", route: "Route", service: "Service", storeLocation: "Store / shopping location", deliveryAddress: "Delivery address", date: "Pickup time", shopping: "Shopping list", noShoppingList: "No item list supplied", budget: "Shopping budget", due: "Cash to collect", tip: "Tip", guarantee: "Booking guarantee", cash: "Cash only", hold: "Card authorized", deposit: "Interac deposit selected", releasePending: "Release pending", holdReleased: "Released", holdCaptured: "Captured", holdUnconfigured: "Stripe not configured", releaseNote: "Cash collected and trip completed. Review the authorized Stripe hold and release it after confirming the cash payment; capture manually only for a qualifying late cancellation or no-show.", noHoldNote: "No card hold to release. Cash collection recorded for this test booking.", passenger: "Customer details", vehicle: "Assigned vehicle", cleared: "Card hold released / handled", routeLocal: "Local Montreal", routeIntercity: "Intercity route", collectionNote: "Card actions run securely through Stripe. Cash collection is confirmed by the driver.", cancelOnTime: "Cancel on time · release hold", lateCancel: "Late cancel / no-show · capture hold", releaseHold: "Release card hold", captureDone: "Hold captured by Stripe.", releaseDone: "Card hold released by Stripe.", stripeSkipped: "Stripe is not configured; no card action was sent.", actionFailed: "The Stripe action failed. Retry when ready.", actionBusy: "Processing card hold…", cancelledNote: "Booking cancelled. Any card hold was handled as selected.", pickup: "Pickup", dropoff: "Drop-off", vehicleModel: "2026 Kia Carnival", subtotal: "Subtotal", gst: "GST 5%", qst: "QST 9.975%" },
  FR: { title: "Répartition chauffeur", subtitle: "Kia Carnival 2026 · opérations Montréal", fuelPrice: "Prix du carburant ($/L)", fuelModel: "Carnival hybride 2026 · 7,8 L/100 km en ville · 8,0 L/100 km sur autoroute", fuelReset: "Appliquer le tarif par défaut · 1,65 $/L", fuelDown: "Réduire le prix de 0,05 $/L", fuelUp: "Augmenter le prix de 0,05 $/L", customer: "Vue client", pending: "En attente de confirmation", confirmed: "Carte préautorisée / dépôt", in_progress: "En route", completed: "Terminé", cancelled: "Annulée", local: "Montréal local", intercity: "Montréal–Toronto", all: "Tous les trajets", today: "Réservations", promotionTitle: "Appliquer une promotion client", promotionIntro: "La réduction s’applique au sous-total du service avant les taxes et le pourboire; les achats restent inchangés.", promotionType: "Type de réduction", promotionPercent: "Pourcentage", promotionFixed: "Montant fixe", promotionValue: "Réduction personnalisée", promotionApply: "Appliquer la réduction", promotionRemove: "Retirer la promotion", promotionActive: "Appliquée", promotion10: "−10 %", promotion15: "−15 %", promotion20: "−20 %", promotion10Cad: "10 $ CAD", promotion15Cad: "15 $ CAD", promotionBeta15: "BETA15 · 15 %", empty: "Aucune réservation", emptyHint: "Les nouvelles réservations apparaîtront automatiquement ici.", confirm: "Confirmer la réservation", start: "Commencer le trajet", complete: "Comptant reçu · terminer", customerLabel: "Client", route: "Itinéraire", service: "Service", storeLocation: "Magasin / lieu d’achat", deliveryAddress: "Adresse de livraison", date: "Heure de prise en charge", shopping: "Liste d’achats", noShoppingList: "Aucune liste d’articles fournie", budget: "Budget d’achats", due: "Comptant à percevoir", tip: "Pourboire", guarantee: "Garantie de réservation", cash: "Comptant seulement", hold: "Carte préautorisée", deposit: "Dépôt Interac sélectionné", releasePending: "Libération à traiter", holdReleased: "Libérée", holdCaptured: "Débitée", holdUnconfigured: "Stripe non configuré", releaseNote: "Comptant reçu et trajet terminé. Vérifiez la préautorisation Stripe et libérez-la après confirmation du paiement comptant; capture manuelle uniquement en cas d’annulation tardive admissible ou d’absence.", noHoldNote: "Aucune préautorisation à libérer. Le paiement comptant est enregistré localement pour ce test.", passenger: "Coordonnées du client", vehicle: "Véhicule assigné", cleared: "Préautorisation libérée / traitée", routeLocal: "Trajet local Montréal", routeIntercity: "Trajet interurbain", collectionNote: "Les actions de carte passent par Stripe. Le chauffeur confirme le paiement comptant.", cancelOnTime: "Annulation à temps · libérer la préautorisation", lateCancel: "Annulation tardive / absence · débiter", releaseHold: "Libérer la préautorisation", captureDone: "Préautorisation débitée par Stripe.", releaseDone: "Préautorisation libérée par Stripe.", stripeSkipped: "Stripe n’est pas configuré; aucune action de carte n’a été envoyée.", actionFailed: "L’action Stripe a échoué. Réessayez lorsque possible.", actionBusy: "Traitement de la préautorisation…", cancelledNote: "Réservation annulée. La préautorisation a été traitée selon le choix.", pickup: "Départ", dropoff: "Arrivée", vehicleModel: "Kia Carnival 2026", subtotal: "Sous-total", gst: "TPS 5%", qst: "TVQ 9,975%" },
  VI: { title: "Điều phối tài xế", subtitle: "Kia Carnival 2026 · hoạt động Montreal", fuelPrice: "Giá nhiên liệu ($/L)", fuelModel: "Carnival Hybrid 2026 · 7,8 L/100 km trong phố · 8,0 L/100 km đường trường", fuelReset: "Áp dụng giá mặc định hôm nay · $1.65/L", fuelDown: "Giảm giá nhiên liệu $0.05/L", fuelUp: "Tăng giá nhiên liệu $0.05/L", customer: "Giao diện khách hàng", pending: "Chờ xác nhận", confirmed: "Đã giữ thẻ / đặt cọc", in_progress: "Đang chạy", completed: "Hoàn tất", cancelled: "Đã hủy", local: "Nội thành Montreal", intercity: "Montreal–Toronto", all: "Tất cả tuyến", today: "Đơn đặt lịch", promotionTitle: "Áp dụng ưu đãi cho khách", promotionIntro: "Giảm giá áp dụng vào tạm tính phí dịch vụ trước thuế và tiền boa; tiền hàng mua hộ không thay đổi.", promotionType: "Loại giảm giá", promotionPercent: "Giảm theo phần trăm", promotionFixed: "Giảm số tiền cố định", promotionValue: "Mức giảm tùy chỉnh", promotionApply: "Áp dụng mức giảm", promotionRemove: "Gỡ ưu đãi", promotionActive: "Đã áp dụng", promotion10: "Giảm 10%", promotion15: "Giảm 15%", promotion20: "Giảm 20%", promotion10Cad: "$10 CAD", promotion15Cad: "$15 CAD", promotionBeta15: "BETA15 · 15%", empty: "Chưa có đơn đặt lịch", emptyHint: "Đơn mới từ giao diện khách hàng sẽ tự động xuất hiện tại đây.", confirm: "Xác nhận lịch", start: "Bắt đầu chuyến", complete: "Đã thu tiền mặt · hoàn tất", customerLabel: "Khách hàng", route: "Lộ trình", service: "Dịch vụ", storeLocation: "Cửa hàng / địa điểm mua sắm", deliveryAddress: "Địa chỉ giao hàng", date: "Thời gian đón", shopping: "Danh sách mua sắm", noShoppingList: "Chưa cung cấp danh sách mặt hàng", budget: "Ngân sách mua hàng", due: "Tiền mặt cần thu", tip: "Tiền boa", guarantee: "Đảm bảo đặt lịch", cash: "Chỉ tiền mặt", hold: "Đã giữ thẻ", deposit: "Đã chọn đặt cọc Interac", releasePending: "Chờ xử lý hoàn giữ", holdReleased: "Đã giải phóng", holdCaptured: "Đã thu tiền", holdUnconfigured: "Stripe chưa cấu hình", releaseNote: "Đã nhận tiền mặt và hoàn tất chuyến. Kiểm tra lệnh giữ Stripe và giải phóng sau khi xác nhận tiền mặt; chỉ thu thủ công nếu đủ điều kiện hủy muộn hoặc khách vắng mặt.", noHoldNote: "Không có khoản giữ thẻ cần giải phóng. Đã ghi nhận thu tiền mặt cho đơn thử nghiệm này.", passenger: "Thông tin khách", vehicle: "Xe được phân công", cleared: "Đã giải phóng / xử lý khoản giữ", routeLocal: "Tuyến nội thành Montreal", routeIntercity: "Tuyến liên tỉnh", collectionNote: "Thao tác thẻ được xử lý an toàn qua Stripe. Tài xế xác nhận khoản tiền mặt.", cancelOnTime: "Hủy đúng hạn · giải phóng giữ thẻ", lateCancel: "Hủy muộn / khách vắng · thu tiền giữ thẻ", releaseHold: "Giải phóng giữ thẻ", captureDone: "Stripe đã thu khoản giữ thẻ.", releaseDone: "Stripe đã giải phóng khoản giữ thẻ.", stripeSkipped: "Stripe chưa được cấu hình; chưa gửi thao tác thẻ.", actionFailed: "Thao tác Stripe thất bại. Hãy thử lại.", actionBusy: "Đang xử lý khoản giữ thẻ…", cancelledNote: "Đơn đã hủy. Khoản giữ thẻ được xử lý theo lựa chọn.", pickup: "Điểm đón", dropoff: "Điểm trả", vehicleModel: "Kia Carnival 2026", subtotal: "Tạm tính", gst: "GST 5%", qst: "QST 9.975%" },
} satisfies Record<Language, Record<string, string>>

const salonAdminCopy: Record<Language, { appointmentHours: string; title: string; address: string; hours: string; phone: string; phoneHint: string; receiptTitle: string; depositReceived: string; itemBudgetReceived: string; confirmReceipt: string; receiptIssued: string; cashDueAfterDeposit: string; walkNote: string }> = {
  EN: { appointmentHours: "By appointment", title: "Salon Drop-off Address", address: "Salon address", hours: "Cash drop-off hours", phone: "Contact phone", phoneHint: "Optional — leave blank to hide from customers", receiptTitle: "Cash & receipt at salon", depositReceived: "Booking guarantee cash received (CAD)", itemBudgetReceived: "Upfront item budget cash received (CAD)", confirmReceipt: "Cash received & receipt issued", receiptIssued: "Cash received · receipt issued", cashDueAfterDeposit: "Cash due after booking deposit", walkNote: "2 min walk from Berri-UQAM metro" },
  FR: { appointmentHours: "Sur rendez-vous", title: "Adresse de dépôt au salon", address: "Adresse du salon", hours: "Heures de dépôt comptant", phone: "Téléphone de contact", phoneHint: "Facultatif — laisser vide pour le masquer aux clients", receiptTitle: "Comptant et reçu au salon", depositReceived: "Dépôt de réservation reçu en comptant (CAD)", itemBudgetReceived: "Budget d’achats reçu en comptant (CAD)", confirmReceipt: "Confirmer la réception et émettre le reçu", receiptIssued: "Comptant reçu · reçu émis", cashDueAfterDeposit: "Comptant dû après le dépôt", walkNote: "À 2 min à pied du métro Berri-UQAM" },
  VI: { appointmentHours: "Theo lịch hẹn", title: "Địa chỉ nhận tiền tại tiệm", address: "Địa chỉ tiệm", hours: "Giờ nhận tiền mặt", phone: "Số điện thoại liên hệ", phoneHint: "Không bắt buộc — để trống để ẩn với khách", receiptTitle: "Tiền mặt & biên nhận tại tiệm", depositReceived: "Tiền guarantee giữ chỗ đã nhận (CAD)", itemBudgetReceived: "Tiền mua hàng tạm ứng đã nhận (CAD)", confirmReceipt: "Xác nhận đã nhận tiền & xuất biên nhận", receiptIssued: "Đã nhận tiền mặt · đã xuất biên nhận", cashDueAfterDeposit: "Tiền mặt còn lại sau khi trừ guarantee", walkNote: "Cách ga metro Berri-UQAM 2 phút đi bộ" },
}

const statusOrder: BookingStatus[] = ["pending", "confirmed", "in_progress", "completed", "cancelled"]
const money = (amount: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(amount)

async function fetchDispatchBookings(url: string): Promise<StoredBooking[]> {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Dispatch bookings unavailable")
  const result = await response.json()
  return Array.isArray(result.bookings) ? result.bookings as StoredBooking[] : []
}

const dispatchPinCopy = {
  EN: { title: "Driver / Dispatch access", description: "Enter the PIN to open the operations screen.", label: "Access PIN", submit: "Unlock dispatch", invalid: "That PIN is not correct. Try again.", lock: "Lock dispatch", hint: "Dispatch access expires after 8 hours" },
  FR: { title: "Accès chauffeur / répartition", description: "Entrez le NIP pour ouvrir l’écran des opérations.", label: "NIP d’accès", submit: "Déverrouiller", invalid: "NIP incorrect. Réessayez.", lock: "Verrouiller", hint: "L’accès expire après 8 heures" },
  VI: { title: "Truy cập tài xế / điều phối", description: "Nhập mã PIN để mở màn hình điều hành.", label: "Mã PIN truy cập", submit: "Mở điều phối", invalid: "Mã PIN không đúng. Hãy thử lại.", lock: "Khóa điều phối", hint: "Quyền truy cập hết hạn sau 8 giờ" },
} satisfies Record<Language, Record<string, string>>

  const smsDispatchCopy: Record<Language, { title: string; description: string; phone: string; save: string; test: string; saved: string; savedFallback: string; testSent: string; twilioCode: string; error: string }> = {
  EN: { title: "Booking SMS alerts", description: "The customer receives a confirmation and this number receives each new booking.", phone: "Driver alert phone", save: "Save phone", test: "Send test SMS", saved: "Driver phone saved.", savedFallback: "Phone saved temporarily in server memory; Neon is unavailable.", testSent: "Test text sent.", twilioCode: "Twilio error code", error: "Could not update SMS settings. Check the phone number and try again." },
  FR: { title: "Alertes SMS de réservation", description: "Le client reçoit une confirmation et ce numéro reçoit chaque nouvelle réservation.", phone: "Téléphone du chauffeur", save: "Enregistrer", test: "Envoyer un SMS test", saved: "Téléphone enregistré.", savedFallback: "Numéro enregistré temporairement en mémoire serveur; Neon est indisponible.", testSent: "SMS test envoyé.", twilioCode: "Code d’erreur Twilio", error: "Impossible de modifier les paramètres SMS. Vérifiez le numéro et réessayez." },
  VI: { title: "Thông báo đặt lịch qua SMS", description: "Khách nhận xác nhận và số này nhận thông tin mỗi lịch đặt mới.", phone: "Số điện thoại tài xế", save: "Lưu số điện thoại", test: "Gửi SMS thử", saved: "Đã lưu số điện thoại tài xế.", savedFallback: "Đã lưu tạm số trong bộ nhớ máy chủ; Neon hiện không khả dụng.", testSent: "Đã gửi SMS thử.", twilioCode: "Mã lỗi Twilio", error: "Không thể cập nhật cài đặt SMS. Hãy kiểm tra số điện thoại và thử lại." },

}

const rescheduleCopy: Record<Language, { edit: string; date: string; time: string; save: string; saving: string; cancel: string; saved: string; savedSmsFailed: string; error: string }> = {
  EN: { edit: "Edit / Reschedule", date: "New date", time: "New time", save: "Save & Notify SMS", saving: "Saving…", cancel: "Cancel", saved: "Schedule updated and SMS notification sent.", savedSmsFailed: "Schedule updated, but the SMS could not be sent. Please retry.", error: "Could not update this appointment. Please try again." },
  FR: { edit: "Modifier / Reporter", date: "Nouvelle date", time: "Nouvelle heure", save: "Enregistrer et aviser par SMS", saving: "Enregistrement…", cancel: "Annuler", saved: "Horaire modifié et notification SMS envoyée.", savedSmsFailed: "Horaire modifié, mais le SMS n’a pas pu être envoyé. Réessayez.", error: "Impossible de modifier ce rendez-vous. Réessayez." },
  VI: { edit: "Sửa / Dời lịch", date: "Ngày mới", time: "Giờ mới", save: "Lưu & Gửi SMS thông báo", saving: "Đang lưu…", cancel: "Hủy", saved: "Đã cập nhật lịch và gửi SMS thông báo.", savedSmsFailed: "Đã cập nhật lịch nhưng chưa gửi được SMS. Vui lòng thử lại.", error: "Không thể cập nhật lịch hẹn. Vui lòng thử lại." },
}

export function DriverDispatchView({ language, onLanguageChange, onBack, salonDropoffSettings, onSalonDropoffSettingsChange, fuelPrice, onFuelPriceChange, onFuelPriceReset }: Props) {
  const t = labels[language]
  const salonT = salonAdminCopy[language]
  const settlement = settlementLabels[language]
  const [bookings, setBookings] = useState<StoredBooking[]>([])
  const [routeStartRequest, setRouteStartRequest] = useState<{ date: string; bookingIds: string[]; token: number } | null>(null)
  const [activeStatus, setActiveStatus] = useState<BookingStatus>("pending")
  const [trafficOpenRequest, setTrafficOpenRequest] = useState(0)
  const [isMobileViewport, setIsMobileViewport] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [routeFilter, setRouteFilter] = useState<"all" | "local" | "intercity">("all")
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionErrorBookingId, setActionErrorBookingId] = useState<string | null>(null)
  const [unlocked, setUnlocked] = useState(false)
  const [pin, setPin] = useState("")
  const [pinError, setPinError] = useState(false)
  const [driverAlertPhone, setDriverAlertPhone] = useState("")
  const [savedDriverAlertPhone, setSavedDriverAlertPhone] = useState("")
  const [smsBusy, setSmsBusy] = useState(false)
  const [smsMessage, setSmsMessage] = useState("")
  const [testSmsResult, setTestSmsResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [rescheduleBookingId, setRescheduleBookingId] = useState<string | null>(null)
  const [rescheduleDate, setRescheduleDate] = useState("")
  const [rescheduleTime, setRescheduleTime] = useState("")
  const [rescheduleBusyId, setRescheduleBusyId] = useState<string | null>(null)
  const [rescheduleFeedback, setRescheduleFeedback] = useState<{ bookingId: string; text: string; ok: boolean } | null>(null)
  const [customPromotionKind, setCustomPromotionKind] = useState<"percent" | "fixed">("percent")
  const [customPromotionValue, setCustomPromotionValue] = useState(10)
  const [billReviewBookingId, setBillReviewBookingId] = useState<string | null>(null)
  const { data: sharedBookings, mutate: refreshBookings } = useSWR(unlocked ? "/api/booking-tracking?dispatch=1" : null, fetchDispatchBookings, { refreshInterval: 10_000, revalidateOnFocus: true })
  const pinText = dispatchPinCopy[language]
  const smsText = smsDispatchCopy[language]

  useEffect(() => {
    const viewport = window.matchMedia("(max-width: 760px)")
    const updateViewport = () => setIsMobileViewport(viewport.matches)
    updateViewport()
    viewport.addEventListener("change", updateViewport)
    return () => viewport.removeEventListener("change", updateViewport)
  }, [])

  const unlockDispatch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const response = await fetch("/api/dispatch-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    }).catch(() => null)
    if (!response?.ok) {
      setPinError(true)
      return
    }
    setPinError(false)
    setPin("")
    setUnlocked(true)
    const settingsResponse = await fetch("/api/driver-alert-phone", { cache: "no-store" }).catch(() => null)
    if (settingsResponse?.ok) {
      const settings = await settingsResponse.json().catch(() => null)
      if (typeof settings?.phone === "string") {
        setDriverAlertPhone(settings.phone)
        setSavedDriverAlertPhone(settings.phone)
      }
    }
  }

  const lockDispatch = () => {
    void fetch("/api/dispatch-auth", { method: "DELETE" })
    setUnlocked(false)
    setDriverAlertPhone("")
    setSmsMessage("")
    setTestSmsResult(null)
  }

  const saveDriverAlertPhone = async () => {
    setSmsBusy(true)
    setSmsMessage("")
    setTestSmsResult(null)
    const response = await fetch("/api/driver-alert-phone", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: driverAlertPhone }),
    }).catch(() => null)
    const result = await response?.json().catch(() => null)
    if (response?.ok && typeof result?.phone === "string") {
      setDriverAlertPhone(result.phone)
      setSavedDriverAlertPhone(result.phone)
      setSmsMessage(result.fallback ? smsText.savedFallback : smsText.saved)
    } else {
      setSmsMessage(typeof result?.error === "string" ? result.error : smsText.error)
    }
    setSmsBusy(false)
  }

  const sendTestSms = async () => {
    setSmsBusy(true)
    setTestSmsResult(null)
    const response = await fetch("/api/send-booking-sms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "test" }),
    }).catch(() => null)
    const result = await response?.json().catch(() => null)
    if (response?.ok && typeof result?.sid === "string") {
      setTestSmsResult({ ok: true, text: `${smsText.testSent} Message SID: ${result.sid}` })
    } else {
      const message = typeof result?.error === "string" ? result.error : smsText.error
      const text = typeof result?.code === "number" ? `${smsText.twilioCode}: ${result.code}. ${message}` : message
      setTestSmsResult({ ok: false, text })
    }
    setSmsBusy(false)
  }

  const openReschedule = (booking: StoredBooking) => {
    setRescheduleBookingId(booking.id)
    setRescheduleDate(booking.date)
    setRescheduleTime(booking.time)
    setRescheduleFeedback(null)
  }

  const saveReschedule = async (booking: StoredBooking, nextDate = rescheduleDate, nextTime = rescheduleTime) => {
  setRescheduleBusyId(booking.id)
    setRescheduleFeedback(null)
    const response = await fetch("/api/reschedule-booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id, date: nextDate, time: nextTime }),
    }).catch(() => null)
    const result = await response?.json().catch(() => null)
    if (result?.saved === true) {
      setBookings(current => current.map(item => item.id === booking.id ? { ...item, date: rescheduleDate, time: rescheduleTime } : item))
      void refreshBookings()
      const smsSent = result.smsSent === true
      setRescheduleFeedback({ bookingId: booking.id, text: smsSent ? rescheduleCopy[language].saved : rescheduleCopy[language].savedSmsFailed, ok: smsSent })
      if (smsSent) setRescheduleBookingId(null)
    } else {
      setRescheduleFeedback({ bookingId: booking.id, text: typeof result?.error === "string" ? result.error : rescheduleCopy[language].error, ok: false })
    }
    setRescheduleBusyId(null)
  }

  useEffect(() => {
    if (!sharedBookings) return
    setBookings(sharedBookings)
  }, [sharedBookings])

  const counts = useMemo(() => statusOrder.reduce((result, status) => {
    result[status] = bookings.filter(booking => booking.status === status).length
    return result
  }, {} as Record<BookingStatus, number>), [bookings])
  const visibleBookings = bookings.filter(booking => booking.status === activeStatus && (routeFilter === "all" || booking.routeType === routeFilter))
  const trafficTargetBookingId = bookings.filter(booking => booking.status === "in_progress").sort((left, right) => left.time.localeCompare(right.time))[0]?.id
  const statusLabel = (status: BookingStatus) => t[status]

  const updateStatus = (booking: StoredBooking, status: BookingStatus) => {
    setActionError(null)
    const dispatchStatus = status === "confirmed" ? "assigned" : status === "in_progress" ? "in_progress" : status === "completed" ? "completed" : "pending"
    setBookings(updateBooking(booking.id, { status, dispatchStatus }))
  }

  const startTripGroup = (requestedBookings: StoredBooking[]) => {
    const eligible = requestedBookings.filter(booking => booking.status === "confirmed")
    if (!eligible.length) return
    setActionError(null)
    let nextBookings = bookings
    const routeTripId = eligible[0].id
    const routeStopIds = eligible.flatMap(booking => [booking.pickup.trim() ? `${booking.id}:pickup` : null, booking.dropoff.trim() ? `${booking.id}:dropoff` : null].filter((id): id is string => Boolean(id)))
    window.localStorage.setItem(`youber-trip-route-v1:${routeTripId}`, JSON.stringify(routeStopIds))
    for (const booking of eligible) {
      nextBookings = updateBooking(booking.id, { status: "in_progress", dispatchStatus: "in_progress", routeTripId })
    }
    setBookings(nextBookings)
    setRouteStartRequest(previous => ({ date: eligible[0].date, bookingIds: eligible.map(booking => booking.id), token: (previous?.token ?? 0) + 1 }))
  }

  const startTripForBooking = (booking: StoredBooking) => {
    const hour = booking.time.slice(0, 2)
    startTripGroup(bookings.filter(item => item.status === "confirmed" && item.date === booking.date && item.time.slice(0, 2) === hour))
  }

  const applyDriverPromotion = (booking: StoredBooking, promotion?: DriverPromotion) => {
    const baseSubtotal = booking.preDriverPromoSubtotal ?? booking.subtotal
    const previousServiceTotal = booking.subtotal + booking.gst + booking.qst + booking.tipAmount
    const cashAdjustment = booking.cashDue - previousServiceTotal
    const discount = promotion ? calculateDriverPromotionDiscount(baseSubtotal, promotion) : 0
    const subtotal = roundCurrency(baseSubtotal - discount)
    const gst = roundCurrency(subtotal * 0.05)
    const qst = roundCurrency(subtotal * 0.09975)
    const tipAmount = roundCurrency(subtotal * booking.tipRate / 100)
    const serviceTotal = subtotal + gst + qst + tipAmount

    setBookings(updateBooking(booking.id, {
      driverPromotion: promotion,
      driverPromoDiscount: promotion ? discount : undefined,
      preDriverPromoSubtotal: promotion ? baseSubtotal : undefined,
      subtotal,
      gst,
      qst,
      tipAmount,
      cashDue: roundCurrency(serviceTotal + cashAdjustment),
    }))
  }

  const updateTip = (booking: StoredBooking, rate: number) => {
    const tipRate = Math.min(100, Math.max(0, rate))
    const tipAmount = roundCurrency(booking.subtotal * tipRate / 100)
    const serviceTotal = booking.subtotal + booking.gst + booking.qst + tipAmount
    const upfront = booking.upfrontItemBudgetConfirmed ? booking.upfrontItemBudgetReceived ?? booking.budget : 0
    const variance = calculateItemVariance(booking.actualItemTotal ?? booking.budget, upfront)
    const finalDeliveryBill = booking.service === "shop" ? calculateFinalDeliveryBill(serviceTotal, variance) : serviceTotal
    const salonCredit = booking.guarantee === "salon_cash" && booking.salonDepositConfirmed ? booking.salonDepositReceived ?? 0 : 0
    const cashDue = booking.service === "shop"
      ? Math.max(0, finalDeliveryBill - salonCredit)
      : Math.max(0, booking.cashDue - booking.tipAmount + tipAmount)
    setBookings(updateBooking(booking.id, { tipRate, tipAmount, finalDeliveryBill, cashDue }))
  }

  const renderCompletionTip = (booking: StoredBooking) => booking.status === "in_progress" ? <div className="fare-adjustments"><div className="tip-control"><span className="tip-control-label">{t.tip}</span><div className="tip-presets" role="group" aria-label={t.tip}>{[0, 10, 15, 20].map(rate => <button type="button" key={rate} className={booking.tipRate === rate ? "active" : ""} aria-pressed={booking.tipRate === rate} onClick={() => updateTip(booking, rate)}>{rate}%</button>)}</div><label className="fare-adjustment-field"><span>{language === "FR" ? "Montant personnalisé (CAD)" : language === "VI" ? "Số tiền tùy chỉnh (CAD)" : "Custom amount (CAD)"}</span><span className="percent-input"><input aria-label={`${t.tip} custom amount CAD`} type="number" min="0" step="0.01" value={booking.tipRate === 0 ? booking.tipAmount : 0} onChange={event => { const tipAmount = Math.max(0, roundCurrency(Number(event.target.value) || 0)); const serviceTotal = booking.subtotal + booking.gst + booking.qst + tipAmount; const upfront = booking.upfrontItemBudgetConfirmed ? booking.upfrontItemBudgetReceived ?? booking.budget : 0; const variance = calculateItemVariance(booking.actualItemTotal ?? booking.budget, upfront); const finalDeliveryBill = booking.service === "shop" ? calculateFinalDeliveryBill(serviceTotal, variance) : serviceTotal; const salonCredit = booking.guarantee === "salon_cash" && booking.salonDepositConfirmed ? booking.salonDepositReceived ?? 0 : 0; const cashDue = booking.service === "shop" ? Math.max(0, finalDeliveryBill - salonCredit) : Math.max(0, booking.cashDue - booking.tipAmount + tipAmount); setBookings(updateBooking(booking.id, { tipRate: 0, tipAmount, finalDeliveryBill, cashDue })) }}/><span>CAD</span></span></label><small className="tip-cash-note">{language === "FR" ? "Le pourboire est facultatif et ajouté au montant final." : language === "VI" ? "Tiền boa không bắt buộc và được cộng vào tổng tiền cuối." : "Tip is optional and added to the final amount."}</small></div></div> : null

  const updateShopperSettlement = (booking: StoredBooking, updates: Partial<StoredBooking>) => {
    const confirmed = updates.upfrontItemBudgetConfirmed ?? booking.upfrontItemBudgetConfirmed ?? booking.guarantee === "interac"
    const upfrontAmount = confirmed ? updates.upfrontItemBudgetReceived ?? booking.upfrontItemBudgetReceived ?? booking.budget : 0
    const actual = updates.actualItemTotal ?? booking.actualItemTotal ?? booking.budget
    const variance = calculateItemVariance(actual, upfrontAmount)
    const serviceTotal = booking.subtotal + booking.gst + booking.qst + booking.tipAmount
    const finalDeliveryBill = calculateFinalDeliveryBill(serviceTotal, variance)
    setBookings(updateBooking(booking.id, {
      ...updates,
      upfrontItemBudgetConfirmed: confirmed,
      upfrontItemBudgetReceived: upfrontAmount,
      finalDeliveryBill,
      cashDue: Math.max(0, finalDeliveryBill - (booking.salonDepositConfirmed ? booking.salonDepositReceived ?? 0 : 0)),
    }))
  }

  const confirmSalonReceipt = (booking: StoredBooking) => {
    const recordedDeposit = booking.salonDepositReceived ?? booking.salonDepositAmount ?? 0
    const depositAmount = Math.min(Math.max(0, booking.salonDepositAmount ?? 0), Math.max(0, recordedDeposit))
    const itemBudgetReceived = booking.service === "shop" ? Math.max(0, booking.upfrontItemBudgetReceived ?? 0) : 0
    const itemBudgetConfirmed = booking.service === "shop" && itemBudgetReceived > 0
    const serviceTotal = booking.subtotal + booking.gst + booking.qst + booking.tipAmount
    const itemVariance = calculateItemVariance(booking.actualItemTotal ?? booking.budget, itemBudgetConfirmed ? itemBudgetReceived : 0)
    const finalDeliveryBill = booking.service === "shop" ? calculateFinalDeliveryBill(serviceTotal, itemVariance) : serviceTotal
    setBookings(updateBooking(booking.id, {
      salonDepositReceived: depositAmount,
      salonDepositConfirmed: true,
      salonReceiptIssued: true,
      salonReceiptIssuedAt: new Date().toISOString(),
      upfrontItemBudgetReceived: itemBudgetReceived,
      upfrontItemBudgetConfirmed: itemBudgetConfirmed,
      finalDeliveryBill: booking.service === "shop" ? finalDeliveryBill : booking.finalDeliveryBill,
      cashDue: Math.max(0, finalDeliveryBill - depositAmount),
    }))
  }

  const handleHoldAction = async (booking: StoredBooking, action: "release" | "capture", finalStatus: "completed" | "cancelled", amountToCapture?: number) => {
    setBusyBookingId(booking.id)
    setActionError(null)
    setActionErrorBookingId(null)
    const held = (booking.holdStatus === "authorized" || (action === "release" && booking.holdStatus === "release_pending")) && Boolean(booking.paymentIntentId)

    try {
      let holdStatus: StoredBooking["holdStatus"] = booking.holdStatus
      let driverNote = finalStatus === "completed" ? t.noHoldNote : t.cancelledNote

      if (held) {
        const response = await fetch("/api/manage-hold", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentIntentId: booking.paymentIntentId, bookingId: booking.id, action, ...(amountToCapture === undefined ? {} : { amountToCapture }) }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || t.actionFailed)
        if (result.status === "skipped") {
          holdStatus = "test_skipped"
          driverNote = t.stripeSkipped
        } else if (result.status === "captured") {
          holdStatus = "captured"
          driverNote = t.captureDone
        } else {
          holdStatus = "released"
          driverNote = t.releaseDone
        }
      }

      setBookings(updateBooking(booking.id, { status: finalStatus, dispatchStatus: finalStatus === "completed" ? "completed" : booking.dispatchStatus, holdStatus, driverNote }))
      return true
    } catch {
      setActionError(t.actionFailed)
      setActionErrorBookingId(booking.id)
      return false
    } finally {
      setBusyBookingId(null)
    }
  }

  const cancelTripOrder = async (booking: StoredBooking) => {
    const cancelled = await handleHoldAction(booking, "release", "cancelled")
    if (!cancelled) return
    const routeTripId = booking.routeTripId ?? booking.id
    const remaining = bookings.filter(item => item.status === "in_progress" && item.id !== booking.id && (item.routeTripId ?? item.id) === routeTripId)
    if (!remaining.length) return
    const nextRouteTripId = remaining[0].id
    let nextBookings = bookings
    for (const item of remaining) nextBookings = updateBooking(item.id, { routeTripId: nextRouteTripId })
    setBookings(nextBookings)
  }

  return <section className="driver-shell" aria-label={t.title}>
    <header className="driver-topbar">
      <div className="driver-brand"><span className="driver-brand-mark"><CarFront/></span><div><strong>youber</strong><span>{t.subtitle}</span></div></div>
      <div className="driver-top-actions">
        {!unlocked && <>
          <div className="lang-switch" aria-label="Choose language">{(["EN", "FR", "VI"] as Language[]).map(lang => <button key={lang} className={`lang-button${language === lang ? " active" : ""}`} onClick={() => onLanguageChange(lang)} aria-pressed={language === lang}>{lang}</button>)}</div>
          <button className="role-button" onClick={onBack}><ArrowLeft size={15}/>{t.customer}</button>
        </>}
      </div>
    </header>
    {unlocked ? <div className="dispatch-workspace">
      <DriverDispatchSidebar language={language} onLanguageChange={onLanguageChange} onLock={() => { setMobileMenuOpen(false); lockDispatch() }} onCustomerView={() => { setMobileMenuOpen(false); lockDispatch(); onBack() }} onTrafficClick={() => { setActiveStatus("in_progress"); setTrafficOpenRequest(request => request + 1) }} onMobileOpenChange={setMobileMenuOpen} isMobileViewport={isMobileViewport}/>
      <main className="dispatch-content" aria-hidden={isMobileViewport && mobileMenuOpen} inert={isMobileViewport && mobileMenuOpen}>
      <div className="dispatch-heading"><div><span className="section-kicker">{t.vehicle}</span><h1>{t.title}</h1><p>{t.subtitle}</p></div><div className="dispatch-vehicle"><CarFront size={19}/><span>2026 Kia Carnival Hybrid</span></div></div>
      <div className="fuel-price-field" id="dispatch-settings"><span className="fuel-copy"><label htmlFor="dispatch-fuel-price"><strong>{t.fuelPrice}</strong></label><small>{t.fuelModel}</small></span><div className="fuel-price-tools"><div className="fuel-adjust-buttons"><button type="button" aria-label={t.fuelDown} onClick={() => onFuelPriceChange(Math.max(0, Math.round((fuelPrice - 0.05) * 100) / 100))}>−0.05</button><button type="button" aria-label={t.fuelUp} onClick={() => onFuelPriceChange(Math.min(5, Math.round((fuelPrice + 0.05) * 100) / 100))}>+0.05</button><button type="button" onClick={onFuelPriceReset}>{t.fuelReset}</button></div><span className="fuel-price-input"><input id="dispatch-fuel-price" type="number" min="0" max="5" step="0.01" value={fuelPrice.toFixed(2)} onChange={event => onFuelPriceChange(Math.min(5, Math.max(0, Number(event.target.value) || 0)))}/><span>CAD/L</span></span></div></div>
      <section className="salon-settings-panel" aria-labelledby="sms-settings-title">
        <div className="salon-settings-heading"><Phone size={17}/><div><h2 id="sms-settings-title">{smsText.title}</h2><p>{smsText.description}</p></div></div>
        <div className="salon-settings-fields">
          <label htmlFor="driver-alert-phone">{smsText.phone}<input id="driver-alert-phone" type="tel" autoComplete="tel" value={driverAlertPhone} onChange={event => { setDriverAlertPhone(event.target.value); setTestSmsResult(null) }} placeholder="+1 514 555 0123"/></label>
        </div>
        {smsMessage && <p role="status" className={[smsText.saved, smsText.savedFallback, smsText.testSent].includes(smsMessage) ? "dispatch-footnote" : "form-error"}>{smsMessage}</p>}
        <div className="dispatch-actions"><button type="button" className="button-primary" onClick={() => void saveDriverAlertPhone()} disabled={smsBusy || !driverAlertPhone.trim()}>{smsText.save}</button><div className="dispatch-test-sms"><button type="button" className="button-secondary" onClick={() => void sendTestSms()} disabled={smsBusy || !driverAlertPhone.trim() || driverAlertPhone !== savedDriverAlertPhone}>{smsText.test}</button>{testSmsResult && <p role={testSmsResult.ok ? "status" : "alert"} className={`dispatch-test-sms-result ${testSmsResult.ok ? "dispatch-footnote" : "form-error"}`}>{testSmsResult.text}</p>}</div></div>
      </section>
      <section className="salon-settings-panel" aria-labelledby="salon-settings-title">
        <div className="salon-settings-heading"><MapPin size={17}/><div><h2 id="salon-settings-title">{salonT.title}</h2><p>{salonT.walkNote}</p></div></div>
        <div className="salon-settings-fields">
          <label>{salonT.address}<input value={salonDropoffSettings.address} onChange={event => onSalonDropoffSettingsChange({ ...salonDropoffSettings, address: event.target.value })}/></label>
          <label>{salonT.hours}<input value={salonDropoffSettings.hours === "By appointment" ? salonT.appointmentHours : salonDropoffSettings.hours} onChange={event => onSalonDropoffSettingsChange({ ...salonDropoffSettings, hours: event.target.value })}/></label>
          <label>{salonT.phone}<input type="tel" value={salonDropoffSettings.contactPhone} placeholder={salonT.phoneHint} onChange={event => onSalonDropoffSettingsChange({ ...salonDropoffSettings, contactPhone: event.target.value })}/></label>
        </div>
      </section>
      <AppointmentDispatchCalendar language={language} bookings={bookings} onBookingsChange={setBookings} onStartTrip={startTripGroup} routeStartRequest={routeStartRequest} actionError={actionError} onStatusChange={(booking, status) => {
        if (status === "completed") {
          if (booking.status !== "in_progress") return
          setBillReviewBookingId(booking.id)
          return
        }
        if (status === "in_progress") updateStatus(booking, "in_progress")
      }} />
      <span id="billing-settlement" className="dispatch-section-anchor" aria-hidden="true" />
      <div className="dispatch-status-tabs" role="tablist" aria-label={t.today}>{statusOrder.map(status => <button key={status} role="tab" aria-selected={activeStatus === status} className={activeStatus === status ? "active" : ""} onClick={() => setActiveStatus(status)}><span>{statusLabel(status)}</span><strong>{counts[status]}</strong></button>)}</div>
      <div className="dispatch-filters" role="group" aria-label={t.route}>{(["all", "local", "intercity"] as const).map(route => <button key={route} className={routeFilter === route ? "active" : ""} aria-pressed={routeFilter === route} onClick={() => setRouteFilter(route)}><Route size={14}/>{route === "all" ? t.all : route === "local" ? t.local : t.intercity}</button>)}</div>
      <div className="dispatch-list" aria-live="polite">
        {visibleBookings.length === 0 ? <div className="dispatch-empty"><span className="dispatch-empty-icon"><Clock3/></span><h2>{t.empty}</h2><p>{t.emptyHint}</p></div> : visibleBookings.map(booking => {
          const upfrontConfirmed = booking.upfrontItemBudgetConfirmed ?? booking.guarantee === "interac"
          const upfrontReceived = upfrontConfirmed ? booking.upfrontItemBudgetReceived ?? booking.budget : 0
          const actualItemTotal = booking.actualItemTotal ?? booking.budget
          const itemVariance = calculateItemVariance(actualItemTotal, upfrontReceived)
          const serviceTotal = booking.subtotal + booking.gst + booking.qst + booking.tipAmount
          const finalDeliveryBill = calculateFinalDeliveryBill(serviceTotal, itemVariance)
          const salonCashCredit = booking.guarantee === "salon_cash" && booking.salonDepositConfirmed ? booking.salonDepositReceived ?? 0 : 0
          const cashDueAfterSalonDeposit = Math.max(0, finalDeliveryBill - salonCashCredit)
          const canCapture = Boolean(booking.paymentIntentId && booking.holdStatus === "authorized")
          const captureExceedsHold = finalDeliveryBill > booking.holdAmount
          const hasActualItemTotal = booking.actualItemTotal !== undefined && Number.isFinite(booking.actualItemTotal) && booking.actualItemTotal >= 0
          const promotionDescription = booking.driverPromotion?.kind === "code"
            ? booking.driverPromotion.code
            : booking.driverPromotion?.kind === "percent"
              ? `${booking.driverPromotion.value}%`
              : booking.driverPromotion?.kind === "fixed"
                ? money(booking.driverPromotion.value)
                : ""
          return <article className="dispatch-card" key={booking.id}>
          <div className="dispatch-card-head"><div><span className={`dispatch-status dispatch-status-${booking.status}`}>{statusLabel(booking.status)}</span><span className="dispatch-id">{booking.id.slice(0, 8).toUpperCase()}</span></div><strong>{booking.routeType === "intercity" ? t.routeIntercity : t.routeLocal}</strong></div>
          <div className="dispatch-route"><div className="dispatch-route-line"><span/><i/><span/></div><div><div><small>{booking.service === "shop" ? t.storeLocation : t.pickup}</small><strong>{booking.pickup || "—"}</strong></div><div><small>{booking.service === "shop" ? t.deliveryAddress : t.dropoff}</small><strong>{booking.dropoff || "—"}</strong></div></div></div>
          <div className="dispatch-info-grid"><div><span>{t.customerLabel}</span><strong>{booking.customerName || "—"}</strong><a href={`tel:${booking.customerPhone}`}><Phone size={13}/>{booking.customerPhone || "—"}</a></div><div className="dispatch-schedule-field"><span>{t.date}</span><strong>{booking.date} · {booking.time}</strong><small><MapPin size={13}/>{booking.routeType === "intercity" ? t.intercity : t.local}</small>{booking.status !== "completed" && booking.status !== "cancelled" && (rescheduleBookingId === booking.id ? <div className="dispatch-reschedule-editor"><label>{rescheduleCopy[language].date}<input type="date" value={rescheduleDate} onChange={event => setRescheduleDate(event.target.value)} required/></label><label>{rescheduleCopy[language].time}<input type="time" value={rescheduleTime} onChange={event => setRescheduleTime(event.target.value)} required/></label><div className="dispatch-reschedule-actions"><button type="button" className="button-primary" disabled={rescheduleBusyId === booking.id || !rescheduleDate || !rescheduleTime} onClick={() => void saveReschedule(booking)}>{rescheduleBusyId === booking.id ? rescheduleCopy[language].saving : rescheduleCopy[language].save}</button><button type="button" className="button-secondary" disabled={rescheduleBusyId === booking.id} onClick={() => setRescheduleBookingId(null)}>{rescheduleCopy[language].cancel}</button></div></div> : <button type="button" className="dispatch-reschedule-trigger" onClick={() => openReschedule(booking)}>{rescheduleCopy[language].edit}</button>)}{rescheduleFeedback?.bookingId === booking.id && <small role={rescheduleFeedback.ok ? "status" : "alert"} className={rescheduleFeedback.ok ? "dispatch-reschedule-success" : "dispatch-reschedule-error"}>{rescheduleFeedback.text}</small>}</div><div><span>{t.service}</span><strong>{booking.requestType || (booking.service === "shop" ? "Personal shopper" : "Cargo")}</strong><small><CarFront size={13}/>{t.vehicleModel}</small></div><div><span>{t.guarantee}</span><strong className="dispatch-payment"><ShieldCheck size={14}/>{booking.guarantee === "salon_cash" ? salonT.receiptTitle : booking.holdStatus === "authorized" ? t.hold : booking.holdStatus === "deposit_selected" ? t.deposit : booking.holdStatus === "release_pending" ? t.releasePending : booking.holdStatus === "released" ? t.holdReleased : booking.holdStatus === "captured" ? t.holdCaptured : booking.holdStatus === "test_skipped" ? t.holdUnconfigured : t.cash}</strong>{booking.holdAmount > 0 && <small>{money(booking.holdAmount)} · {booking.guarantee === "salon_cash" ? "Cash" : booking.paymentIntentId ? "Stripe" : "Interac"}</small>}</div></div>
          {booking.guarantee === "salon_cash" && <section className="salon-dispatch-receipt" aria-label={salonT.receiptTitle}>
            <div className="salon-settings-heading"><MapPin size={16}/><div><strong>{salonT.receiptTitle}</strong><p>{salonDropoffSettings.address} · {salonT.walkNote}</p></div></div>
            <div className="salon-dispatch-amounts">
              <label>{salonT.depositReceived}<input type="number" min="0" max={booking.salonDepositAmount ?? booking.cashDue} step="0.01" value={booking.salonReceiptIssued ? booking.salonDepositReceived ?? 0 : booking.salonDepositReceived ?? booking.salonDepositAmount ?? 0} disabled={Boolean(booking.salonReceiptIssued)} onChange={event => setBookings(updateBooking(booking.id, { salonDepositReceived: Math.min(booking.salonDepositAmount ?? booking.cashDue, Math.max(0, Number(event.target.value) || 0)) }))}/></label>
              {booking.service === "shop" && <label>{salonT.itemBudgetReceived}<input type="number" min="0" step="0.01" value={booking.upfrontItemBudgetReceived ?? 0} disabled={Boolean(booking.salonReceiptIssued)} onChange={event => setBookings(updateBooking(booking.id, { upfrontItemBudgetReceived: Math.max(0, Number(event.target.value) || 0) }))}/></label>}
            </div>
            {booking.salonReceiptIssued ? <div className="salon-receipt-status-line" role="status"><Check size={15}/>{salonT.receiptIssued}</div> : <button type="button" className="button-primary" disabled={(booking.salonDepositReceived ?? booking.salonDepositAmount ?? 0) <= 0} onClick={() => confirmSalonReceipt(booking)}><Check size={15}/>{salonT.confirmReceipt}</button>}
            {booking.salonDepositConfirmed && <div className="salon-receipt-amount"><span>{salonT.cashDueAfterDeposit}</span><strong>{money(booking.cashDue)}</strong></div>}
          </section>}
          {(booking.shoppingList || booking.budget > 0) && <div className="dispatch-shopping"><div><ShoppingBasket size={15}/><strong>{t.shopping}</strong></div><p>{booking.shoppingList || t.noShoppingList}</p>{booking.budget > 0 && <small>{t.budget}: {money(booking.budget)}</small>}</div>}
          <section className="driver-promo-control" aria-label={`${t.promotionTitle} · ${booking.customerName || booking.id.slice(0, 8)}`}>
            <div className="driver-promo-heading"><Tag size={16}/><h3>{t.promotionTitle}</h3></div>
            <p>{t.promotionIntro}</p>
            <div className="driver-promo-presets" role="group" aria-label={t.promotionTitle}>
              <button type="button" onClick={() => applyDriverPromotion(booking, { kind: "percent", value: 10 })}>{t.promotion10}</button>
              <button type="button" onClick={() => applyDriverPromotion(booking, { kind: "percent", value: 15 })}>{t.promotion15}</button>
              <button type="button" onClick={() => applyDriverPromotion(booking, { kind: "percent", value: 20 })}>{t.promotion20}</button>
              <button type="button" onClick={() => applyDriverPromotion(booking, { kind: "fixed", value: 10 })}>{t.promotion10Cad}</button>
              <button type="button" onClick={() => applyDriverPromotion(booking, { kind: "fixed", value: 15 })}>{t.promotion15Cad}</button>
              <button type="button" onClick={() => applyDriverPromotion(booking, { kind: "code", code: "BETA15" })}>{t.promotionBeta15}</button>
            </div>
            <div className="driver-promo-custom">
              <label>{t.promotionType}<select value={customPromotionKind} onChange={event => setCustomPromotionKind(event.target.value as "percent" | "fixed")}><option value="percent">{t.promotionPercent}</option><option value="fixed">{t.promotionFixed}</option></select></label>
              <label>{t.promotionValue}<span><input type="number" min="0" max={customPromotionKind === "percent" ? 100 : 100000} step="0.01" value={customPromotionValue} onChange={event => setCustomPromotionValue(Math.max(0, Number(event.target.value) || 0))}/>{customPromotionKind === "percent" ? "%" : "CAD"}</span></label>
              <button type="button" className="button-secondary" onClick={() => applyDriverPromotion(booking, { kind: customPromotionKind, value: customPromotionValue })} disabled={customPromotionValue <= 0}>{t.promotionApply}</button>
            </div>
            {booking.driverPromotion && <div className="driver-promo-active" role="status"><strong>{t.promotionActive}: {promotionDescription}{booking.driverPromoDiscount ? ` · −${money(booking.driverPromoDiscount)}` : ""}</strong><button type="button" onClick={() => applyDriverPromotion(booking)}>{t.promotionRemove}</button></div>}
          </section>
          {booking.service === "shop" ? <section className="dispatch-settlement" aria-labelledby={`settlement-${booking.id}`}>
            <h3 id={`settlement-${booking.id}`}>{settlement.title}</h3>
            <div className="settlement-fields">
              <label>{settlement.actualItemTotal}<input type="number" min="0" step="0.01" inputMode="decimal" value={booking.actualItemTotal ?? ""} onChange={event => updateShopperSettlement(booking, { actualItemTotal: Number(event.target.value) || 0 })}/></label>
              <label className="settlement-checkbox"><input type="checkbox" checked={upfrontConfirmed} onChange={event => updateShopperSettlement(booking, { upfrontItemBudgetConfirmed: event.target.checked, ...(event.target.checked ? { upfrontItemBudgetReceived: booking.upfrontItemBudgetReceived || booking.budget } : {}) })}/>{settlement.upfrontBudgetConfirmed}</label>
              <label>{settlement.upfrontBudgetReceived}<input type="number" min="0" step="0.01" inputMode="decimal" disabled={!upfrontConfirmed} value={upfrontConfirmed ? booking.upfrontItemBudgetReceived ?? booking.budget : 0} onChange={event => updateShopperSettlement(booking, { upfrontItemBudgetReceived: Number(event.target.value) || 0 })}/></label>
              <label>{settlement.receiptNote}<textarea value={booking.receiptNote ?? ""} placeholder={settlement.receiptPlaceholder} onChange={event => updateShopperSettlement(booking, { receiptNote: event.target.value })}/></label>
            </div>
            <div className="settlement-summary">
              {booking.promoDiscount ? <div><span>{settlement.promoDiscount}</span><strong>−{formatSettlementMoney(booking.promoDiscount, language)}</strong></div> : null}
              <div><span>{settlement.serviceAfterTax}</span><strong>{formatSettlementMoney(serviceTotal, language)}</strong></div>
              <div><span>{settlement.upfrontReceived}</span><strong>{formatSettlementMoney(upfrontReceived, language)}</strong></div>
              <div><span>{settlement.actualInvoice}</span><strong>{formatSettlementMoney(actualItemTotal, language)}</strong></div>
              <div className="settlement-variance"><span>{settlement.itemVariance}</span><strong className={itemVariance > 0 ? "settlement-positive" : itemVariance < 0 ? "settlement-negative" : ""}>{itemVariance > 0 ? "+" : itemVariance < 0 ? "−" : ""}{formatSettlementMoney(Math.abs(itemVariance), language)}{itemVariance > 0 ? ` · ${settlement.shortfall}` : itemVariance < 0 ? ` · ${settlement.surplus}` : ` · ${settlement.matched}`}</strong></div>
              <div className="settlement-final"><span>{settlement.finalBill}</span><strong>{formatSettlementMoney(finalDeliveryBill, language)}</strong></div>
              {booking.guarantee === "salon_cash" && <><div><span>{salonT.depositReceived}</span><strong>−{formatSettlementMoney(salonCashCredit, language)}</strong></div><div className="settlement-final"><span>{salonT.cashDueAfterDeposit}</span><strong>{formatSettlementMoney(cashDueAfterSalonDeposit, language)}</strong></div></>}
            </div>
            {canCapture && captureExceedsHold && <p className="settlement-warning" role="status">{settlement.captureUnavailable}</p>}
            <ItemAdvanceReceipt booking={booking} language={language} actualItemTotal={hasActualItemTotal ? actualItemTotal : undefined} serviceTotal={serviceTotal} itemVariance={itemVariance} finalDeliveryBill={finalDeliveryBill} cashDueAfterSalonDeposit={cashDueAfterSalonDeposit} />
          </section> : <><div className="dispatch-financials"><div><span>{t.due}</span><strong>{money(booking.cashDue)}</strong></div>{booking.promoDiscount ? <div><span>{settlement.promoDiscount}</span><strong>−{money(booking.promoDiscount)}</strong></div> : null}<div><span>{t.subtotal}</span><strong>{money(booking.subtotal)}</strong></div><div><span>{t.gst}</span><strong>{money(booking.gst)}</strong></div><div><span>{t.qst}</span><strong>{money(booking.qst)}</strong></div></div></>}
          {booking.status === "in_progress" && bookings.filter(item => item.status === "in_progress" && (item.routeTripId ?? item.id) === (booking.routeTripId ?? booking.id)).sort((left, right) => left.time.localeCompare(right.time))[0]?.id === booking.id && <DispatchTripFlow booking={booking} bookings={bookings} language={language} openRerouteRequest={booking.id === trafficTargetBookingId ? trafficOpenRequest : 0} isTrafficTarget={booking.id === trafficTargetBookingId} otherTrips={bookings.filter(item => item.status === "in_progress" && item.id !== booking.id && item.date === booking.date && (item.routeTripId ?? item.id) !== (booking.routeTripId ?? booking.id))} onFinish={() => setBillReviewBookingId(booking.id)} onReschedule={(bookingId, date, time) => { const target = bookings.find(item => item.id === bookingId); if (target) void saveReschedule(target, date, time) }} onCancel={bookingId => { const target = bookings.find(item => item.id === bookingId); if (target) void cancelTripOrder(target) }} onTransfer={(bookingId, trip) => setBookings(updateBooking(bookingId, { routeTripId: trip.routeTripId ?? trip.id, assignedDriver: trip.assignedDriver ?? null }))}/>}
          {billReviewBookingId === booking.id && booking.status === "in_progress" && <section className="dispatch-bill-review" aria-labelledby={`bill-review-${booking.id}`}><div className="dispatch-trip-flow-heading"><div><WalletCards size={16}/><strong id={`bill-review-${booking.id}`}>{language === "FR" ? "Facture et pourboire" : language === "VI" ? "Hóa đơn & tiền boa" : "Bill & tip"}</strong></div><button type="button" className="dispatch-reschedule-trigger" onClick={() => setBillReviewBookingId(null)}>{rescheduleCopy[language].cancel}</button></div>{booking.service === "shop" && <label className="bill-actual-total">{settlement.actualItemTotal}<input type="number" min="0" step="0.01" inputMode="decimal" value={booking.actualItemTotal ?? ""} onChange={event => updateShopperSettlement(booking, { actualItemTotal: Math.max(0, Number(event.target.value) || 0) })}/></label>}{renderCompletionTip(booking)}<div className="settlement-summary"><div><span>{settlement.serviceAfterTax}</span><strong>{money(serviceTotal)}</strong></div><div><span>{t.gst} (5%)</span><strong>{money(booking.gst)}</strong></div><div><span>{t.qst} (9.975%)</span><strong>{money(booking.qst)}</strong></div>{booking.service === "shop" && <div><span>{settlement.itemVariance}</span><strong>{money(itemVariance)}</strong></div>}<div className="settlement-final"><span>{settlement.finalBill}</span><strong>{money(booking.service === "shop" ? finalDeliveryBill : serviceTotal)}</strong></div></div>{booking.service === "shop" && !hasActualItemTotal && <p className="settlement-warning" role="alert">{settlement.actualRequired}</p>}<p className="dispatch-payment-method">{language === "FR" ? "Mode de paiement" : language === "VI" ? "Phương thức thanh toán" : "Payment method"}: {canCapture ? "Card" : language === "FR" ? "Comptant" : language === "VI" ? "Tiền mặt" : "Cash"}</p><div className="dispatch-actions">{canCapture ? <><button className="button-secondary" disabled={busyBookingId === booking.id || (booking.service === "shop" && !hasActualItemTotal)} onClick={() => void handleHoldAction(booking, "release", "completed")}>{settlement.completeAndRelease}</button><button className="button-primary" disabled={busyBookingId === booking.id || (booking.service === "shop" && !hasActualItemTotal) || captureExceedsHold || finalDeliveryBill < 0.5} onClick={() => void handleHoldAction(booking, "capture", "completed", Math.round((booking.service === "shop" ? finalDeliveryBill : serviceTotal) * 100))}>{settlement.completeAndCapture}</button></> : <button className="button-primary" disabled={busyBookingId === booking.id || (booking.service === "shop" && !hasActualItemTotal)} onClick={() => void handleHoldAction(booking, "release", "completed")}>{busyBookingId === booking.id ? t.actionBusy : t.complete}</button>}</div></section>}
          {booking.driverNote && <div className={`dispatch-release-note${booking.holdStatus === "release_pending" ? " pending" : ""}`} role="status"><WalletCards size={16}/><span>{booking.holdStatus === "release_pending" ? t.releaseNote : booking.driverNote}</span></div>}
          {booking.status === "in_progress" && booking.service === "shop" && !hasActualItemTotal && <p className="settlement-warning" role="status">{settlement.actualRequired}</p>}
          {actionError && actionErrorBookingId === booking.id && <p className="form-error" role="alert">{actionError}</p>}
          <div className="dispatch-actions">
            {booking.status === "pending" && <button className="button-primary" onClick={() => updateStatus(booking, "confirmed")}><Check size={15}/>{t.confirm}</button>}
            {booking.status === "confirmed" && <>
              <button className="button-primary" onClick={() => startTripForBooking(booking)}><Navigation size={15}/>{t.start}</button>
              <button className="button-secondary" disabled={busyBookingId === booking.id} onClick={() => void handleHoldAction(booking, "release", "cancelled")}>{t.cancelOnTime}</button>
              <button className="button-secondary" disabled={busyBookingId === booking.id} onClick={() => void handleHoldAction(booking, "capture", "cancelled")}>{busyBookingId === booking.id ? t.actionBusy : t.lateCancel}</button>
            </>}
            {booking.status === "in_progress" && <button className="button-primary" onClick={() => setBillReviewBookingId(booking.id)}><Check size={15}/>{language === "FR" ? "Examiner la facture" : language === "VI" ? "Xem hóa đơn" : "Review bill & finish"}</button>}
            {booking.status === "completed" && <><span className="dispatch-completed"><Check size={15}/>{booking.holdStatus === "release_pending" ? t.releasePending : t.completed}</span>{booking.holdStatus === "release_pending" && <button className="button-secondary" disabled={busyBookingId === booking.id} onClick={() => void handleHoldAction(booking, "release", "completed")}>{t.releaseHold}</button>}</>}
          </div>
        </article>})}
      </div>
      <p className="dispatch-footnote"><ShieldCheck size={14}/>{t.collectionNote}</p>
      </main>
    </div> : <section className="dispatch-pin-screen">
      <form className="dispatch-pin-card" onSubmit={unlockDispatch}>
        <span className="dispatch-pin-icon"><LockKeyholeOpen/></span>
        <h1>{pinText.title}</h1>
        <p>{pinText.description}</p>
        <label htmlFor="dispatch-pin">{pinText.label}</label>
        <input id="dispatch-pin" type="password" inputMode="numeric" autoComplete="current-password" maxLength={12} value={pin} onChange={event => { setPin(event.target.value); setPinError(false) }} aria-invalid={pinError} aria-describedby={pinError ? "dispatch-pin-error" : "dispatch-pin-hint"} autoFocus />
        {pinError ? <small id="dispatch-pin-error" className="dispatch-pin-error" role="alert">{pinText.invalid}</small> : <small id="dispatch-pin-hint">{pinText.hint}</small>}
        <button type="submit" className="button-primary">{pinText.submit}</button>
      </form>
    </section>}
  </section>
}
