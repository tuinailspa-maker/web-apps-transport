"use client"

import { useState } from "react"
import { Copy, Mail, Printer } from "lucide-react"
import type { StoredBooking } from "@/lib/booking-store"
import { formatSettlementMoney, type SettlementLanguage } from "@/lib/personal-shopper-settlement"

type Props = {
  booking: StoredBooking
  language: SettlementLanguage
  actualItemTotal: number | undefined
  serviceTotal: number
  finalDeliveryBill: number
  itemVariance: number
  cashDueAfterSalonDeposit?: number
}

const labels = {
  EN: { title: "Item Advance Receipt", id: "Booking ID", issued: "Receipt time", scheduled: "Pickup", estimated: "Estimated item budget", received: "Upfront item budget received", receivedYes: "Received", receivedNo: "Not received", reference: "Payment reference / note", noReference: "No reference added", actual: "Actual item total", pending: "Pending receipt", difference: "Item difference", service: "Service fee after tax & tip", discount: "Beta promo discount (BETA15)", driverPromoDiscount: "Driver promo discount", final: "Final delivery bill", copy: "Copy receipt", copied: "Copied", print: "Print / Save PDF", email: "Send by email", subject: "Item advance receipt", salonDeposit: "Booking guarantee deposit received", cashDueAfterDeposit: "Cash due after booking deposit" },
  FR: { title: "Reçu d’avance pour les achats", id: "Nº de réservation", issued: "Date du reçu", scheduled: "Prise en charge", estimated: "Budget estimé des articles", received: "Budget des articles reçu à l’avance", receivedYes: "Reçu", receivedNo: "Non reçu", reference: "Référence de paiement / note", noReference: "Aucune référence ajoutée", actual: "Total réel des articles", pending: "Reçu en attente", difference: "Différence des achats", service: "Frais de service, taxes et pourboire", discount: "Rabais bêta (BETA15)", driverPromoDiscount: "Rabais appliqué par le chauffeur", final: "Facture finale à la livraison", copy: "Copier le reçu", copied: "Copié", print: "Imprimer / enregistrer PDF", email: "Envoyer par courriel", subject: "Reçu d’avance pour les achats", salonDeposit: "Dépôt de réservation reçu", cashDueAfterDeposit: "Comptant dû après le dépôt" },
  VI: { title: "Biên nhận tạm ứng tiền hàng", id: "Mã đặt lịch", issued: "Thời gian lập biên nhận", scheduled: "Thời gian đón", estimated: "Khoản tạm ứng dự kiến", received: "Tiền hàng đã nhận trước", receivedYes: "Đã nhận", receivedNo: "Chưa nhận", reference: "Mã tham chiếu / ghi chú thanh toán", noReference: "Chưa có ghi chú tham chiếu", actual: "Tiền hàng thực tế", pending: "Chưa có hóa đơn", difference: "Chênh lệch tiền hàng", service: "Phí dịch vụ sau thuế và tiền boa", discount: "Giảm giá beta (BETA15)", driverPromoDiscount: "Ưu đãi tài xế áp dụng", final: "Tổng bill cuối cùng khi giao hàng", copy: "Sao chép biên nhận", copied: "Đã sao chép", print: "In / Lưu PDF", email: "Gửi qua email", subject: "Biên nhận tạm ứng tiền hàng", salonDeposit: "Tiền guarantee giữ chỗ đã nhận", cashDueAfterDeposit: "Tiền mặt còn lại sau khi trừ guarantee" },
} satisfies Record<SettlementLanguage, Record<string, string>>

export function ItemAdvanceReceipt({ booking, language, serviceTotal, actualItemTotal, finalDeliveryBill, itemVariance, cashDueAfterSalonDeposit = finalDeliveryBill }: Props) {
  const t = labels[language]
  const [copied, setCopied] = useState(false)
  const receiptTime = new Intl.DateTimeFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(booking.salonReceiptIssuedAt ?? booking.createdAt))
  const scheduledTime = `${booking.date} · ${booking.time}`
  const upfront = booking.upfrontItemBudgetConfirmed ? booking.upfrontItemBudgetReceived ?? booking.budget : 0
  const bookingCode = booking.id.slice(0, 8).toUpperCase()
  const reference = booking.receiptNote?.trim() || t.noReference
  const amount = (value: number) => formatSettlementMoney(value, language)
  const varianceLabel = `${itemVariance > 0 ? "+" : itemVariance < 0 ? "−" : ""}${amount(Math.abs(itemVariance))}`
  const receiptText = [
    t.title,
    `${t.id}: ${bookingCode}`,
    `${t.issued}: ${receiptTime}`,
    `${t.scheduled}: ${scheduledTime}`,
    `${t.estimated}: ${amount(booking.budget)}`,
    `${t.received}: ${amount(upfront)} (${booking.upfrontItemBudgetConfirmed ? t.receivedYes : t.receivedNo})`,
    ...(booking.guarantee === "salon_cash" ? [`${t.salonDeposit}: ${amount(booking.salonDepositConfirmed ? booking.salonDepositReceived ?? 0 : 0)}`, `${t.cashDueAfterDeposit}: ${amount(cashDueAfterSalonDeposit)}`] : []),
    `${t.reference}: ${reference}`,
    `${t.actual}: ${actualItemTotal === undefined ? t.pending : amount(actualItemTotal)}`,
      ...(booking.promoDiscount ? [`${t.discount}: −${amount(booking.promoDiscount)}`] : []),
      ...(booking.driverPromoDiscount ? [`${t.driverPromoDiscount}: −${amount(booking.driverPromoDiscount)}`] : []),
    `${t.service}: ${amount(serviceTotal)}`,
    `${t.difference}: ${varianceLabel}`,
    `${t.final}: ${amount(finalDeliveryBill)}`,
  ].join("\n")
  const emailHref = `mailto:?subject=${encodeURIComponent(`${t.subject} · ${bookingCode}`)}&body=${encodeURIComponent(receiptText)}`

  const copyReceipt = async () => {
    try {
      await navigator.clipboard.writeText(receiptText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      const field = document.createElement("textarea")
      field.value = receiptText
      field.setAttribute("readonly", "")
      field.style.position = "fixed"
      field.style.opacity = "0"
      document.body.appendChild(field)
      field.select()
      document.execCommand("copy")
      field.remove()
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    }
  }

  return <section className="item-receipt" aria-label={t.title}>
    <div className="item-receipt-heading"><div><span className="section-kicker">{t.title}</span><strong>#{bookingCode}</strong></div><span className={`item-receipt-status${booking.salonReceiptIssued || booking.upfrontItemBudgetConfirmed ? " received" : ""}`} role="status">{booking.salonReceiptIssued ? (language === "FR" ? "Comptant reçu · reçu émis" : language === "VI" ? "Đã nhận tiền · đã xuất biên nhận" : "Cash received · receipt issued") : booking.upfrontItemBudgetConfirmed ? t.receivedYes : t.receivedNo}</span></div>
    <div className="item-receipt-details">
      <div><span>{t.id}</span><strong>#{bookingCode}</strong></div>
      <div><span>{t.issued}</span><strong>{receiptTime}</strong></div>
      <div><span>{t.scheduled}</span><strong>{scheduledTime}</strong></div>
      <div><span>{t.estimated}</span><strong>{amount(booking.budget)}</strong></div>
      <div><span>{t.received}</span><strong>{amount(upfront)}</strong></div>
      {booking.guarantee === "salon_cash" && <><div><span>{t.salonDeposit}</span><strong>{amount(booking.salonDepositConfirmed ? booking.salonDepositReceived ?? 0 : 0)}</strong></div><div><span>{t.cashDueAfterDeposit}</span><strong>{amount(cashDueAfterSalonDeposit)}</strong></div></>}
      <div><span>{t.reference}</span><strong>{reference}</strong></div>
      <div><span>{t.actual}</span><strong>{actualItemTotal === undefined ? t.pending : amount(actualItemTotal)}</strong></div>
      {booking.promoDiscount ? <div><span>{t.discount}</span><strong>−{amount(booking.promoDiscount)}</strong></div> : null}
      {booking.driverPromoDiscount ? <div><span>{t.driverPromoDiscount}</span><strong>−{amount(booking.driverPromoDiscount)}</strong></div> : null}
      <div><span>{t.service}</span><strong>{amount(serviceTotal)}</strong></div>
      <div><span>{t.difference}</span><strong>{varianceLabel}</strong></div>
      <div className="item-receipt-final"><span>{t.final}</span><strong>{amount(finalDeliveryBill)}</strong></div>
    </div>
    <div className="item-receipt-actions" aria-label={t.title}>
      <button type="button" className="button-secondary" onClick={() => void copyReceipt()}><Copy size={14}/>{copied ? t.copied : t.copy}</button>
      <button type="button" className="button-secondary" onClick={() => window.print()}><Printer size={14}/>{t.print}</button>
      <a className="button-secondary" href={emailHref}><Mail size={14}/>{t.email}</a>
    </div>
    <span className="sr-only" aria-live="polite">{copied ? t.copied : ""}</span>
  </section>
}
