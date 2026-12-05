export type SettlementLanguage = "EN" | "FR" | "VI"

export const settlementLabels: Record<SettlementLanguage, {
  title: string
  serviceAfterTax: string
  promoDiscount: string
  upfrontReceived: string
  actualInvoice: string
  itemVariance: string
  shortfall: string
  surplus: string
  matched: string
  finalBill: string
  actualItemTotal: string
  upfrontBudgetReceived: string
  upfrontBudgetConfirmed: string
  receiptNote: string
  receiptPlaceholder: string
  completeAndRelease: string
  completeAndCapture: string
  saving: string
  captureUnavailable: string
  actualRequired: string
}> = {
  EN: {
    title: "Personal shopper · final reconciliation",
    serviceAfterTax: "Service fee after tax & tip",
    promoDiscount: "Beta promo discount (BETA15)",
    upfrontReceived: "Upfront item budget received",
    actualInvoice: "Actual item total (receipt)",
    itemVariance: "Item difference",
    shortfall: "Customer owes more for items",
    surplus: "Refund / deduct for customer",
    matched: "Items reconciled",
    finalBill: "Final delivery bill",
    actualItemTotal: "Actual item total (CAD)",
    upfrontBudgetReceived: "Upfront item budget received (CAD)",
    upfrontBudgetConfirmed: "Upfront item budget received",
    receiptNote: "Receipt photo / invoice number / note",
    receiptPlaceholder: "Invoice number, receipt photo reference, or note…",
    completeAndRelease: "Confirm complete · release card hold",
    completeAndCapture: "Confirm complete · capture final bill",
    saving: "Saving reconciliation…",
    captureUnavailable: "Final bill exceeds the authorized card hold. Release the hold and collect the balance separately.",
    actualRequired: "Enter the actual receipt total before completing this shopping order.",
  },
  FR: {
    title: "Magasinage · rapprochement final",
    serviceAfterTax: "Frais de service, taxes et pourboire",
    promoDiscount: "Rabais bêta (BETA15)",
    upfrontReceived: "Budget d’achats reçu à l’avance",
    actualInvoice: "Total réel des achats (reçu)",
    itemVariance: "Différence des achats",
    shortfall: "Supplément dû pour les achats",
    surplus: "Remboursement / déduction au client",
    matched: "Achats équilibrés",
    finalBill: "Facture finale à la livraison",
    actualItemTotal: "Total réel des achats (CAD)",
    upfrontBudgetReceived: "Budget d’achats reçu à l’avance (CAD)",
    upfrontBudgetConfirmed: "Budget d’achats reçu à l’avance",
    receiptNote: "Photo du reçu / numéro de facture / note",
    receiptPlaceholder: "Numéro de facture, référence photo du reçu ou note…",
    completeAndRelease: "Confirmer · libérer la préautorisation",
    completeAndCapture: "Confirmer · débiter la facture finale",
    saving: "Enregistrement du rapprochement…",
    captureUnavailable: "La facture finale dépasse la préautorisation. Libérez-la et percevez le solde séparément.",
    actualRequired: "Saisissez le total réel du reçu avant de terminer le magasinage.",
  },
  VI: {
    title: "Mua sắm hộ · đối soát cuối",
    serviceAfterTax: "Phí dịch vụ sau thuế & tiền boa",
    promoDiscount: "Giảm giá beta (BETA15)",
    upfrontReceived: "Tiền ngân sách hàng đã nhận trước",
    actualInvoice: "Tổng tiền hàng thực tế (hóa đơn)",
    itemVariance: "Chênh lệch tiền hàng",
    shortfall: "Khách cần trả thêm tiền hàng",
    surplus: "Cần trừ / hoàn lại cho khách",
    matched: "Tiền hàng đã khớp",
    finalBill: "Tổng bill cuối cùng khi giao hàng",
    actualItemTotal: "Tổng tiền hàng thực tế (CAD)",
    upfrontBudgetReceived: "Ngân sách hàng đã nhận trước (CAD)",
    upfrontBudgetConfirmed: "Đã nhận ngân sách hàng trước",
    receiptNote: "Ảnh ghi chú / số hóa đơn / ghi chú",
    receiptPlaceholder: "Số hóa đơn, tham chiếu ảnh hóa đơn hoặc ghi chú…",
    completeAndRelease: "Xác nhận hoàn tất · giải phóng giữ thẻ",
    completeAndCapture: "Xác nhận hoàn tất · thu bill qua thẻ",
    saving: "Đang lưu đối soát…",
    captureUnavailable: "Bill cuối vượt quá hạn mức giữ thẻ. Hãy giải phóng giữ thẻ và thu phần còn lại riêng.",
    actualRequired: "Nhập tổng tiền thực tế trên hóa đơn trước khi hoàn tất đơn mua sắm.",
  },
}

export function calculateItemVariance(actualItemTotal: number, upfrontItemBudgetReceived: number) {
  return Math.round((actualItemTotal - upfrontItemBudgetReceived + Number.EPSILON) * 100) / 100
}

export function calculateFinalDeliveryBill(serviceTotal: number, itemVariance: number) {
  return Math.max(0, Math.round((serviceTotal + itemVariance + Number.EPSILON) * 100) / 100)
}

export function formatSettlementMoney(amount: number, language: SettlementLanguage) {
  const value = new Intl.NumberFormat("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
  return language === "FR" ? `${value} $ CAD` : `$${value} CAD`
}
