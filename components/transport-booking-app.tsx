"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, BadgeCheck, BriefcaseBusiness, CalendarDays, CarFront, Check, Clock3, CreditCard, MapPin, PackageCheck, ShieldCheck, ShoppingBasket, Users, WalletCards, Clock4, Route } from "lucide-react"
import { calculateBookingTotals, calculateServiceFare, formatHoldCurrency } from "@/lib/booking-pricing"
import { BOOKINGS_UPDATED_EVENT, DEFAULT_SALON_DROPOFF_SETTINGS, DEFAULT_TRANSFER_BUFFER_MIN, DISPATCH_SETTINGS_UPDATED_EVENT, readBookings, readDispatchAvailabilitySettings, readSalonDropoffSettings, SALON_DROPOFF_SETTINGS_UPDATED_EVENT, saveBooking, saveSalonDropoffSettings, updateBooking, type DispatchAvailabilitySettings, type SalonDropoffSettings, type StoredBooking } from "@/lib/booking-store"
import { calculateFinalDeliveryBill, calculateItemVariance, formatSettlementMoney } from "@/lib/personal-shopper-settlement"
import { BookingMap } from "@/components/booking-map"
import { CardHoldForm } from "@/components/card-hold-form"
import { CustomRequestModal, type CustomRequestDraft } from "@/components/custom-request-modal"
import { DriverDispatchView } from "@/components/driver-dispatch-view"
import { ItemAdvanceReceipt } from "@/components/item-advance-receipt"
import { BookingTracker } from "@/components/booking-tracker"

type Language = "EN" | "FR" | "VI"
type Service = "cargo" | "shop"
type T = { [key: string]: string }

const copy: Record<Language, T> = {
  EN: {
    navSub: "Montreal · Private transport", beta: "PHASE 1 · FRIENDS & FAMILY BETA", driver: "Driver / Admin View", customer: "Customer View",
    heroEyebrow: "YOUR CITY, YOUR WAY", heroTitle: "Montreal, made easy.", heroBody: "A little more room. A lot more personal. Mini moving, cargo, and thoughtful shopping—with custom requests quoted directly by your driver.", from: "Montreal", to: "Toronto", vehicle: "2026 Kia Carnival Hybrid", servicesKicker: "THE RIGHT RIDE FOR THE MOMENT", servicesTitle: "What can we help with?", servicesHint: "Choose a service to get started", customRequest: "Custom Request", customTitle: "Tell us what you need", customIntro: "Share a few details and the driver will prepare a direct manual quote.", requestType: "Request type", requestCargo: "Mini moving & cargo", requestShop: "Personal shopping", requestMultiStop: "Multi-stop errands", requestIntercity: "Montreal–Toronto transport", requestOther: "Other custom service", customDetails: "Item / trip details", customDetailsHint: "Bulky items, number of stops, pickup instructions…", contactName: "Name", contactPhone: "Phone number", contactMethod: "Best way to reach you", contactCall: "Phone call", contactWhatsApp: "WhatsApp", contactMessenger: "Messenger", customPaymentNote: "Cash-first service. A card hold or Interac e-Transfer may be used as a booking guarantee; the driver will confirm the details with your manual quote.", customDone: "Done", customClose: "Close custom request", customPickup: "Pickup", customDropoff: "Drop-off", mapTraffic: "Live traffic", fuelPrice: "Fuel Price ($/L)", fuelEstimate: "Estimated fuel", fuelModel: "2026 Carnival Hybrid · 7.8 L/100 km city · 8.0 L/100 km highway",
    ride: "Private ride & airport", rideDesc: "Door-to-door rides, YUL pickup, and longer city-to-city trips.", cargo: "Mini moving & cargo", cargoDesc: "Luggage, boxes, and small moves in an enclosed, spacious cabin.", shop: "Personal shopper", shopDesc: "Costco, Asian markets, and everyday grocery runs, handled for you.", fromPrice: "From $35", quote: "Custom quote", shopFee: "From $25 + shop",
    stepOne: "Trip details", stepOneSub: "Where and when should we meet?", pickup: "Pickup location", dropoff: "Drop-off location", storeLocation: "Store / shopping location", deliveryAddress: "Delivery address", deliveryPlaceholder: "Enter home or apartment delivery address", storeOptional: "Optional · choose a store or enter its name/address", storeQuickCostco: "Costco", storeQuickAsian: "Asian Market", storeQuickNearest: "Nearest supermarket", deliveryRequired: "Enter the home or apartment delivery address.", when: "Date & time", date: "Date", time: "Pickup time preference", morning: "Morning", morningHours: "6 AM–11 AM", afternoon: "Afternoon", afternoonHours: "11 AM–5 PM", evening: "Evening", eveningHours: "5 PM–10 PM", flexible: "Flexible / Flight time", preferredPickupTime: "Preferred pickup time", passenger: "Passengers", luggage: "Luggage pieces", itemDesc: "What are we moving?", boxes: "Estimated boxes / size", loading: "I need help loading or unloading", store: "Store name", list: "Shopping list", budget: "Estimated item budget (CAD)", notes: "Anything else we should know?", notesHint: "Child seat, fragile items, building access…", smsConsent: "I agree to receive booking updates by SMS. Message and data rates may apply.", smsConsentRequired: "Please consent to booking texts to continue.", smsError: "Your booking was saved, but SMS notifications could not be sent. Please contact dispatch.", next: "Continue to payment", back: "Back", quick: "QUICK PICK",
    stepTwo: "Payment & guarantee", stepTwoSub: "Clear pricing, no surprises.", estimate: "Estimated service fee", local: "Local trip", cash: "Cash payment upon completion", cashDesc: "Pay your service fee in cash when your ride or service is complete.", guarantee: "Booking guarantee", cardHold: "Credit / debit card hold", interac: "Interac e-Transfer deposit", holdDesc: "Temporary authorization only—not charged upfront. Automatically released after cash payment.", noShow: "Captured only for late cancellation or no-show.", interacDesc: "For shopping, send your item budget upfront; for Toronto trips, a trip deposit. Remaining service balance paid in cash.", total: "Estimated cash due", confirm: "Confirm booking", paymentNote: "No card details are collected in this demo.", betaPromoTag: "FRIENDS & FAMILY · BETA", betaPromoTitle: "Friends & family beta offer", betaPromoBody: "Special introductory pricing during our friends & family trial. Save 15% on the service fee with BETA15.", betaPromoApply: "Apply beta offer (−15% service fee)", betaPromoApplied: "BETA15 applied · 15% off service fee", betaPromoRemove: "Remove", betaPromoDiscount: "Beta promo discount (BETA15)", driverPromoDiscount: "Driver promo discount", subtotal: "Subtotal", gstDisabled: "GST (0%)", qstDisabled: "QST (0%)", gstEnabled: "GST (5%)", qstEnabled: "QST (9.975%)", estimatedTotal: "Estimated total", tip: "Optional tip", customPercent: "Custom %", tipCashNote: "Tip is optional and included in the cash-first amount due at completion.",
    successTitle: "You’re on the list.", successSub: "We’ll confirm your trip shortly. Here’s your booking overview.", requested: "Requested", confirmed: "Confirmed", progress: "In progress", completed: "Done · hold released", booking: "BOOKING ID", due: "Cash due", guaranteeStatus: "Guarantee", holdPending: "Card hold pending", depositStatus: "Deposit selected", release: "Release hold on completion", active: "Awaiting confirmation",
    adminTitle: "Driver desk", adminCount: "1 booking · Today", adminRide: "Downtown Montreal → YUL Airport", adminMeta: "10:30 AM · Private ride · 2 passengers", start: "Start trip / shopping", received: "Cash received · release hold", cancel: "Late cancel / no-show", cancelled: "Cancelled · late cancellation / no-show", depositDue: "Interac deposit due", interacUnavailable: "Available for shopping or Montreal ↔ Toronto bookings.", interacRelease: "Interac deposit recorded · service balance due in cash", interacCompleted: "Done · cash balance paid", interacReceived: "Cash received · close booking", interacCompletedToast: "Cash received · booking completed", startedToast: "Trip marked in progress", releasedToast: "Cash received · card hold released", cancelToast: "Booking marked late cancel / no-show", completedToast: "Trip completed and hold released", reset: "Book another service", service: "SERVICE", route: "ROUTE", eta: "WHEN", footer: "Independent local service · Montréal, Québec", whereTo: "Where to?", mapAirport: "YUL Airport", mapDowntown: "Downtown Montreal", mapCostco: "Costco Marché Central", mapToronto: "Toronto", mapPickup: "Pickup", mapDestination: "Drop-off", mapRecenter: "Recenter map", mapMe: "Me", mapMyLocation: "My Location", mapLocationNotice: "Location unavailable — showing Downtown Montreal.", mapDistance: "Distance", mapDuration: "Est. duration", mapRoute: "Driving route", mapApiNotice: "Google Maps could not load. Check that the Maps JavaScript API is enabled and this site is an allowed referrer.", mapLoading: "Loading Google Maps…", routeError: "No driving route was found. Check both addresses and try again.", directionsUnavailable: "Google Maps could not calculate this route. Enable the Routes API or legacy Directions API for this key.", tierRide: "Private Ride & Airport · Kia Carnival VIP", tierCargo: "Mini Moving & Cargo", tierShop: "Personal Shopper", breakdown: "View fare breakdown", baseFare: "Base fare", loadingFee: "Loading / unloading help", shoppingFee: "Shopping fee", perKm: "Distance charge", perMinute: "Time charge", flatRate: "Montreal ↔ Toronto flat rate", upfront: "Upfront guarantee / deposit", dueCompletion: "Cash due upon completion", budgetUpfront: "Grocery budget via Interac",
  },
  FR: {
    navSub: "Montréal · Transport privé", beta: "PHASE 1 · BÊTA AMIS ET FAMILLE", driver: "Vue chauffeur / admin", customer: "Vue client",
    heroEyebrow: "VOTRE VILLE, À VOTRE FAÇON", heroTitle: "Montréal, tout simplement.", heroBody: "Plus d’espace, plus d’attention. Petits déménagements, transport d’objets et magasinage, avec devis direct du chauffeur pour les demandes sur mesure.", from: "Montréal", to: "Toronto", vehicle: "Kia Carnival hybride 2026", servicesKicker: "LE BON SERVICE, AU BON MOMENT", servicesTitle: "Comment peut-on vous aider?", servicesHint: "Choisissez un service pour commencer", customRequest: "Demande sur mesure", customTitle: "Parlez-nous de vos besoins", customIntro: "Quelques détails suffisent pour que le chauffeur prépare un devis manuel personnalisé.", requestType: "Type de demande", requestCargo: "Petit déménagement et transport", requestShop: "Magasinage personnel", requestMultiStop: "Courses avec plusieurs arrêts", requestIntercity: "Transport Montréal–Toronto", requestOther: "Autre service sur mesure", customDetails: "Détails des articles / du trajet", customDetailsHint: "Articles volumineux, nombre d’arrêts, instructions de collecte…", contactName: "Nom", contactPhone: "Numéro de téléphone", contactMethod: "Meilleur moyen de vous joindre", contactCall: "Appel téléphonique", contactWhatsApp: "WhatsApp", contactMessenger: "Messenger", customPaymentNote: "Service avec paiement comptant en priorité. Une préautorisation de carte ou un virement Interac peut servir de garantie; le chauffeur confirmera les modalités avec son devis manuel.", customDone: "Terminé", customClose: "Fermer la demande sur mesure", customPickup: "Prise en charge", customDropoff: "Dépôt", mapTraffic: "Trafic en direct", fuelPrice: "Prix du carburant ($/L)", fuelEstimate: "Carburant estimé", fuelModel: "Kia Carnival hybride 2026 · 7,8 L/100 km en ville · 8,0 L/100 km sur autoroute",
    ride: "Trajet privé et aéroport", rideDesc: "Transport porte-à-porte, YUL et trajets entre les villes.", cargo: "Petit déménagement et livraison", cargoDesc: "Bagages, boîtes et petits déménagements dans une cabine spacieuse.", shop: "Magasinage personnel", shopDesc: "Costco, épiceries asiatiques et courses du quotidien, pour vous.", fromPrice: "Dès 35 $", quote: "Sur mesure", shopFee: "Dès 25 $ + achats",
    stepOne: "Détails du trajet", stepOneSub: "Où et quand se retrouve-t-on?", pickup: "Lieu de prise en charge", dropoff: "Lieu de dépôt", storeLocation: "Magasin / lieu d’achat", deliveryAddress: "Adresse de livraison", deliveryPlaceholder: "Saisissez l’adresse de livraison de la maison ou de l’appartement", storeOptional: "Facultatif · choisissez un magasin ou saisissez son nom/adresse", storeQuickCostco: "Costco", storeQuickAsian: "Marché asiatique", storeQuickNearest: "Supermarché le plus proche", deliveryRequired: "Saisissez l’adresse de la maison ou de l’appartement.", when: "Date et heure", date: "Date", time: "Préférence de prise en charge", morning: "Matin", morningHours: "6 h–11 h", afternoon: "Après-midi", afternoonHours: "11 h–17 h", evening: "Soir", eveningHours: "17 h–22 h", flexible: "Flexible / heure du vol", preferredPickupTime: "Heure de prise en charge souhaitée", passenger: "Passagers", luggage: "Nombre de bagages", itemDesc: "Que faut-il transporter?", boxes: "Boîtes / volume estimé", loading: "J’ai besoin d’aide pour charger ou décharger", store: "Nom du magasin", list: "Liste d’achats", budget: "Budget estimé pour les articles (CAD)", notes: "Autre chose à savoir?", notesHint: "Siège d’enfant, objets fragiles, accès à l’immeuble…", smsConsent: "J’accepte de recevoir les mises à jour de réservation par SMS. Des frais de messagerie peuvent s’appliquer.", smsConsentRequired: "Veuillez accepter les SMS de réservation pour continuer.", smsError: "Votre réservation a été enregistrée, mais les SMS n’ont pas pu être envoyés. Contactez le service de répartition.", next: "Continuer au paiement", back: "Retour", quick: "CHOIX RAPIDE",
    stepTwo: "Paiement et garantie", stepTwoSub: "Des tarifs clairs, sans surprise.", estimate: "Frais de service estimés", local: "Trajet local", cash: "Paiement comptant à la fin", cashDesc: "Payez les frais de service en argent comptant à la fin du trajet ou du service.", guarantee: "Garantie de réservation", cardHold: "Préautorisation par carte", interac: "Dépôt Interac", holdDesc: "Autorisation temporaire seulement — aucun débit à l’avance. Libérée automatiquement après le paiement comptant.", noShow: "Débitée seulement en cas d’annulation tardive ou d’absence.", interacDesc: "Pour le magasinage, versez le budget des articles à l’avance; pour Toronto, un dépôt de voyage. Le solde du service est payé comptant.", total: "Total comptant estimé", confirm: "Confirmer la réservation", paymentNote: "Aucun renseignement de carte n’est recueilli dans cette démo.", betaPromoTag: "AMIS ET FAMILLE · BÊTA", betaPromoTitle: "Offre bêta amis et famille", betaPromoBody: "Tarif spécial de lancement pendant notre essai avec les amis et la famille. Économisez 15 % sur les frais de service avec BETA15.", betaPromoApply: "Appliquer l’offre bêta (−15 % sur les frais de service)", betaPromoApplied: "BETA15 appliqué · 15 % de rabais sur le service", betaPromoRemove: "Retirer", betaPromoDiscount: "Rabais bêta (BETA15)", driverPromoDiscount: "Rabais appliqué par le chauffeur", subtotal: "Sous-total", gstDisabled: "GST (0%)", qstDisabled: "QST (0%)", gstEnabled: "TPS (5%)", qstEnabled: "TVQ (9,975%)", estimatedTotal: "Total estimé", tip: "Pourboire facultatif", customPercent: "% personnalisé", tipCashNote: "Le pourboire est facultatif et inclus dans le montant comptant à payer à la fin.",
    successTitle: "Votre demande est envoyée.", successSub: "Nous confirmerons votre trajet sous peu. Voici le récapitulatif.", requested: "Demandé", confirmed: "Confirmé", progress: "En cours", completed: "Terminé · autorisation libérée", booking: "RÉSERVATION", due: "Montant comptant", guaranteeStatus: "Garantie", holdPending: "Autorisation en attente", depositStatus: "Dépôt sélectionné", release: "Libération à la fin du service", active: "En attente de confirmation",
    adminTitle: "Tableau du chauffeur", adminCount: "1 réservation · Aujourd’hui", adminRide: "Centre-ville de Montréal → Aéroport YUL", adminMeta: "10 h 30 · Trajet privé · 2 passagers", start: "Commencer le trajet / magasinage", received: "Comptant reçu · libérer l’autorisation", cancel: "Annulation tardive / absence", cancelled: "Annulée · annulation tardive / absence", depositDue: "Dépôt Interac à verser", interacUnavailable: "Offert pour le magasinage ou les trajets Montréal ↔ Toronto.", interacRelease: "Dépôt Interac noté · solde du service payable comptant", interacCompleted: "Terminé · solde comptant payé", interacReceived: "Comptant reçu · fermer la réservation", interacCompletedToast: "Paiement reçu · réservation terminée", startedToast: "Trajet marqué en cours", releasedToast: "Paiement reçu · autorisation libérée", cancelToast: "Réservation marquée annulée / absence", completedToast: "Trajet terminé et autorisation libérée", reset: "Réserver un autre service", service: "SERVICE", route: "TRAJET", eta: "QUAND", footer: "Service local indépendant · Montréal, Québec", whereTo: "Où allez-vous?", mapAirport: "Aéroport YUL", mapDowntown: "Centre-ville de Montréal", mapCostco: "Costco Marché Central", mapToronto: "Toronto", mapPickup: "Départ", mapDestination: "Arrivée", mapRecenter: "Recentrer la carte", mapMe: "Moi", mapMyLocation: "Ma position", mapLocationNotice: "Position indisponible — le centre-ville de Montréal est affiché.", mapDistance: "Distance", mapDuration: "Durée estimée", mapRoute: "Itinéraire en voiture", mapApiNotice: "Google Maps n’a pas pu être chargé. Vérifiez que l’API Maps JavaScript est activée et que ce site est un référent autorisé.", mapLoading: "Chargement de Google Maps…", routeError: "Aucun itinéraire en voiture trouvé. Vérifiez les deux adresses et réessayez.", directionsUnavailable: "Google Maps n’a pas pu calculer ce trajet. Activez l’API Routes ou Directions héritée pour cette clé.", tierRide: "Trajet privé et aéroport · Kia Carnival VIP", tierCargo: "Petit déménagement et transport", tierShop: "Magasinage personnel", breakdown: "Voir le détail du tarif", baseFare: "Tarif de base", loadingFee: "Aide au chargement / déchargement", shoppingFee: "Frais de magasinage", perKm: "Tarif kilométrique", perMinute: "Tarif à la minute", flatRate: "Tarif fixe Montréal ↔ Toronto", upfront: "Garantie / dépôt à l’avance", dueCompletion: "Comptant à la fin du service", budgetUpfront: "Budget d’achats par Interac",
  },
  VI: {
    navSub: "Montreal · Dịch vụ đưa đón riêng", beta: "GIAI ĐOẠN 1 · BETA BẠN BÈ & GIA ĐÌNH", driver: "Chế độ tài xế / quản trị", customer: "Chế độ khách hàng",
    heroEyebrow: "THÀNH PHỐ CỦA BẠN, THEO CÁCH CỦA BẠN", heroTitle: "Montreal, thật dễ dàng.", heroBody: "Rộng rãi hơn, chu đáo hơn. Chuyển đồ gọn, vận chuyển hàng hóa và mua sắm hộ; tài xế sẽ báo giá trực tiếp cho yêu cầu riêng.", from: "Montreal", to: "Toronto", vehicle: "Kia Carnival Hybrid 2026", servicesKicker: "DỊCH VỤ PHÙ HỢP CHO BẠN", servicesTitle: "Chúng tôi có thể giúp gì?", servicesHint: "Chọn dịch vụ để bắt đầu", customRequest: "Yêu cầu riêng", customTitle: "Cho chúng tôi biết nhu cầu của bạn", customIntro: "Chia sẻ một vài chi tiết để tài xế chuẩn bị báo giá thủ công trực tiếp.", requestType: "Loại yêu cầu", requestCargo: "Chuyển đồ nhỏ", requestShop: "Mua sắm hộ", requestMultiStop: "Việc vặt nhiều điểm dừng", requestIntercity: "Vận chuyển Montreal–Toronto", requestOther: "Dịch vụ riêng khác", customDetails: "Chi tiết đồ đạc / chuyến đi", customDetailsHint: "Đồ cồng kềnh, số điểm dừng, hướng dẫn nhận hàng…", contactName: "Tên", contactPhone: "Số điện thoại", contactMethod: "Cách liên hệ thuận tiện nhất", contactCall: "Gọi điện", contactWhatsApp: "WhatsApp", contactMessenger: "Messenger", customPaymentNote: "Ưu tiên thanh toán tiền mặt. Có thể giữ thẻ hoặc đặt cọc Interac e-Transfer để đảm bảo lịch; tài xế sẽ xác nhận chi tiết trong báo giá thủ công.", customDone: "Hoàn tất", customClose: "Đóng yêu cầu riêng", customPickup: "Điểm đón", customDropoff: "Điểm trả", mapTraffic: "Giao thông trực tiếp", fuelPrice: "Giá nhiên liệu ($/L)", fuelEstimate: "Nhiên liệu ước tính", fuelModel: "Kia Carnival Hybrid 2026 · 7,8 L/100 km trong phố · 8,0 L/100 km đường trường",
    ride: "Xe riêng & đưa đón sân bay", rideDesc: "Đưa đón tận nơi, đón tại YUL và đi liên tỉnh.", cargo: "Chuyển đồ nhỏ & giao hàng", cargoDesc: "Hành lý, thùng đồ và chuyển nhà nhỏ với khoang xe rộng rãi.", shop: "Mua sắm hộ cá nhân", shopDesc: "Costco, chợ châu Á và mua nhu yếu phẩm hằng ngày.", fromPrice: "Từ $35", quote: "Báo giá riêng", shopFee: "Từ $25 + mua hàng",
    stepOne: "Chi tiết chuyến đi", stepOneSub: "Đón ở đâu và khi nào?", pickup: "Địa điểm đón", dropoff: "Điểm đến", storeLocation: "Cửa hàng / địa điểm mua sắm", deliveryAddress: "Địa chỉ giao hàng", deliveryPlaceholder: "Nhập địa chỉ nhà hoặc căn hộ cần giao hàng", storeOptional: "Không bắt buộc · chọn cửa hàng hoặc nhập tên/địa chỉ", storeQuickCostco: "Costco", storeQuickAsian: "Chợ Á Châu", storeQuickNearest: "Siêu thị gần nhất", deliveryRequired: "Vui lòng nhập địa chỉ nhà hoặc căn hộ nhận hàng.", when: "Ngày và giờ", date: "Ngày", time: "Khung giờ đón mong muốn", morning: "Buổi sáng", morningHours: "6:00–11:00", afternoon: "Buổi chiều", afternoonHours: "11:00–17:00", evening: "Buổi tối", eveningHours: "17:00–22:00", flexible: "Linh hoạt / theo giờ bay", preferredPickupTime: "Giờ đón mong muốn", passenger: "Số hành khách", luggage: "Số kiện hành lý", itemDesc: "Bạn cần chuyển món gì?", boxes: "Số thùng / kích cỡ ước tính", loading: "Tôi cần hỗ trợ bốc hoặc dỡ đồ", store: "Tên cửa hàng", list: "Danh sách mua sắm", budget: "Ngân sách mua hàng ước tính (CAD)", notes: "Bạn có lưu ý nào khác không?", notesHint: "Ghế trẻ em, đồ dễ vỡ, hướng dẫn vào nhà…", smsConsent: "Tôi đồng ý nhận cập nhật đặt lịch qua SMS. Có thể áp dụng phí tin nhắn và dữ liệu.", smsConsentRequired: "Vui lòng đồng ý nhận SMS đặt lịch để tiếp tục.", smsError: "Đã lưu lịch đặt nhưng không gửi được SMS. Vui lòng liên hệ bộ phận điều phối.", next: "Tiếp tục thanh toán", back: "Quay lại", quick: "CHỌN NHANH",
    stepTwo: "Thanh toán & đảm bảo", stepTwoSub: "Giá rõ ràng, không phát sinh bất ngờ.", estimate: "Phí dịch vụ ước tính", local: "Chuyến nội thành", cash: "Thanh toán tiền mặt sau khi hoàn tất", cashDesc: "Thanh toán phí dịch vụ bằng tiền mặt khi chuyến đi hoặc dịch vụ kết thúc.", guarantee: "Đảm bảo đặt lịch", cardHold: "Tạm giữ thẻ tín dụng / ghi nợ", interac: "Đặt cọc Interac e-Transfer", holdDesc: "Chỉ tạm giữ, không trừ tiền trước. Tự động hoàn lại sau khi thanh toán tiền mặt.", noShow: "Chỉ thu phí khi hủy muộn hoặc không đến.", interacDesc: "Mua sắm: chuyển trước ngân sách hàng hóa; chuyến Toronto: đặt cọc chuyến đi. Phần phí dịch vụ còn lại trả bằng tiền mặt.", total: "Tiền mặt cần trả ước tính", confirm: "Xác nhận đặt lịch", paymentNote: "Bản demo này không thu thập thông tin thẻ.", betaPromoTag: "BẠN BÈ & GIA ĐÌNH · BETA", betaPromoTitle: "Ưu đãi beta dành cho bạn bè và gia đình", betaPromoBody: "Giá đặc biệt trong giai đoạn chạy thử cùng người quen, bạn bè và gia đình. Giảm 15% phí dịch vụ với mã BETA15.", betaPromoApply: "Áp dụng ưu đãi beta (−15% phí dịch vụ)", betaPromoApplied: "Đã áp dụng BETA15 · giảm 15% phí dịch vụ", betaPromoRemove: "Gỡ mã", betaPromoDiscount: "Giảm giá beta (BETA15)", driverPromoDiscount: "Ưu đãi tài xế áp dụng", subtotal: "Tạm tính", gstDisabled: "GST (0%)", qstDisabled: "QST (0%)", gstEnabled: "GST (5%)", qstEnabled: "QST (9.975%)", estimatedTotal: "Tổng ước tính", tip: "Tiền boa tùy chọn", customPercent: "% tùy chỉnh", tipCashNote: "Tiền boa không bắt buộc và được tính vào khoản tiền mặt thanh toán khi hoàn tất.",
    successTitle: "Đã gửi yêu cầu.", successSub: "Chúng tôi sẽ sớm xác nhận chuyến đi. Đây là thông tin đặt lịch.", requested: "Đã yêu cầu", confirmed: "Đã xác nhận", progress: "Đang thực hiện", completed: "Hoàn tất · đã trả giữ thẻ", booking: "MÃ ĐẶT LỊCH", due: "Tiền mặt cần trả", guaranteeStatus: "Đảm bảo", holdPending: "Đang giữ thẻ", depositStatus: "Đã chọn đặt cọc", release: "Hoàn giữ thẻ khi hoàn tất", active: "Đang chờ xác nhận",
    adminTitle: "Bảng điều khiển tài xế", adminCount: "1 lịch đặt · Hôm nay", adminRide: "Trung tâm Montreal → Sân bay YUL", adminMeta: "10:30 · Xe riêng · 2 hành khách", start: "Bắt đầu chuyến / mua sắm", received: "Đã nhận tiền · hoàn giữ thẻ", cancel: "Hủy muộn / khách vắng mặt", cancelled: "Đã hủy · hủy muộn / khách vắng mặt", depositDue: "Tiền đặt cọc Interac cần trả", interacUnavailable: "Dành cho mua sắm hoặc chuyến Montreal ↔ Toronto.", interacRelease: "Đã ghi nhận tiền cọc Interac · phần phí còn lại trả bằng tiền mặt", interacCompleted: "Hoàn tất · đã thanh toán số dư", interacReceived: "Đã nhận tiền mặt · kết thúc đặt lịch", interacCompletedToast: "Đã nhận tiền · đặt lịch hoàn tất", startedToast: "Chuyến đi đang được thực hiện", releasedToast: "Đã nhận tiền · hoàn giữ thẻ", cancelToast: "Đã đánh dấu hủy muộn / khách vắng mặt", completedToast: "Đã hoàn tất và hoàn giữ thẻ", reset: "Đặt dịch vụ khác", service: "DỊCH VỤ", route: "LỘ TRÌNH", eta: "THỜI GIAN", footer: "Dịch vụ địa phương độc lập · Montreal, Quebec", whereTo: "Bạn muốn đi đâu?", mapAirport: "Sân bay YUL", mapDowntown: "Trung tâm Montreal", mapCostco: "Costco Marché Central", mapToronto: "Toronto", mapPickup: "Điểm đón", mapDestination: "Điểm đến", mapRecenter: "Định tâm bản đồ", mapMe: "Tôi", mapMyLocation: "Vị trí của tôi", mapLocationNotice: "Không thể xác định vị trí — đang hiển thị trung tâm Montreal.", mapDistance: "Khoảng cách", mapDuration: "Thời gian dự kiến", mapRoute: "Lộ trình lái xe", mapApiNotice: "Không thể tải Google Maps. Hãy bật Maps JavaScript API và cho phép tên miền của trang web này.", mapLoading: "Đang tải Google Maps…", routeError: "Không tìm thấy lộ trình lái xe. Hãy kiểm tra hai địa chỉ rồi thử lại.", directionsUnavailable: "Google Maps không tính được lộ trình này. Hãy bật Routes API hoặc Directions API cũ cho khóa này.", tierRide: "Xe riêng & sân bay · Kia Carnival VIP", tierCargo: "Chuyển đồ gọn", tierShop: "Mua sắm cá nhân", breakdown: "Xem chi tiết giá", baseFare: "Phí cơ bản", loadingFee: "Hỗ trợ bốc / dỡ hàng", shoppingFee: "Phí mua sắm", perKm: "Phí theo quãng đường", perMinute: "Phí theo thời gian", flatRate: "Giá cố định Montreal ↔ Toronto", upfront: "Đảm bảo / đặt cọc trước", dueCompletion: "Tiền mặt trả sau khi hoàn tất", budgetUpfront: "Ngân sách hàng hóa qua Interac",
  },
}

const services: { id: Service; icon: typeof CarFront }[] = [
  { id: "cargo", icon: BriefcaseBusiness },
  { id: "shop", icon: ShoppingBasket },
]

const extraCopy: Record<Language, T> = {
  EN: {
    cashFirst: "Cash-first · no upfront charge",
    cardHoldPolicy: "Temporary card authorization only. Released after cash is received; captured manually only for a late cancellation or no-show.",
    prepareHold: "Prepare secure card hold",
    authorizeHold: "Authorize card hold",
    holdProcessing: "Processing securely…",
    holdReady: "Card authorization active",
    holdError: "The card authorization could not be completed. Try again or choose cash.",
    holdAmount: "Temporary authorization",
    cardSecurityNote: "Stripe securely collects card details. This amount is authorized, not charged upfront.",
    releaseError: "The authorization could not be released. Please try again or release it in Stripe.",
    manualCaptureNotice: "For a late cancellation or no-show only, review and capture this authorization manually in Stripe Dashboard.",
    fuelDown: "Reduce fuel price by $0.05/L",
    fuelUp: "Increase fuel price by $0.05/L",
    fuelReset: "Apply today’s default · $1.65/L",
    completedCash: "Done · cash paid",
    customSettlement: "Settlement & guarantee",
    customCashFirst: "Cash-first",
    customCardHold: "Card authorization hold",
    customInterac: "Interac e-Transfer deposit",
    customSubmit: "Continue with request",
  },
  FR: {
    cashFirst: "Comptant d’abord · aucun débit à l’avance",
    cardHoldPolicy: "Préautorisation temporaire seulement. Libérée après réception du paiement comptant; débitée manuellement uniquement en cas d’annulation tardive ou d’absence.",
    prepareHold: "Préparer la préautorisation",
    authorizeHold: "Autoriser la préautorisation",
    holdProcessing: "Traitement sécurisé…",
    holdReady: "Préautorisation active",
    holdError: "La préautorisation n’a pas pu être effectuée. Réessayez ou choisissez le paiement comptant.",
    holdAmount: "Préautorisation temporaire",
    cardSecurityNote: "Stripe recueille les renseignements de carte de façon sécurisée. Le montant est autorisé, non débité à l’avance.",
    releaseError: "La préautorisation n’a pas pu être libérée. Réessayez ou libérez-la dans Stripe.",
    manualCaptureNotice: "En cas d’annulation tardive ou d’absence seulement, vérifiez et débitez manuellement cette autorisation dans le tableau de bord Stripe.",
    fuelDown: "Réduire le prix du carburant de 0,05 $/L",
    fuelUp: "Augmenter le prix du carburant de 0,05 $/L",
    fuelReset: "Appliquer le prix par défaut · 1,65 $/L",
    completedCash: "Terminé · paiement comptant reçu",
    customSettlement: "Paiement et garantie",
    customCashFirst: "Comptant d’abord",
    customCardHold: "Préautorisation de carte",
    customInterac: "Dépôt Interac e-Transfer",
    customSubmit: "Continuer avec la demande",
  },
  VI: {
    cashFirst: "Ưu tiên tiền mặt · không thu trước",
    cardHoldPolicy: "Chỉ giữ tiền tạm thời trên thẻ. Hoàn giữ sau khi nhận tiền mặt; chỉ thu thủ công khi hủy muộn hoặc khách vắng mặt.",
    prepareHold: "Chuẩn bị giữ thẻ an toàn",
    authorizeHold: "Xác nhận giữ thẻ",
    holdProcessing: "Đang xử lý an toàn…",
    holdReady: "Đã giữ thẻ tạm thời",
    holdError: "Không thể hoàn tất giữ thẻ. Hãy thử lại hoặc chọn tiền mặt.",
    holdAmount: "Khoản giữ tạm thời",
    cardSecurityNote: "Stripe thu thập thông tin thẻ an toàn. Khoản tiền chỉ được giữ, không bị trừ trước.",
    releaseError: "Không thể hoàn giữ thẻ. Hãy thử lại hoặc hoàn giữ trong Stripe.",
    manualCaptureNotice: "Chỉ khi hủy muộn hoặc khách vắng mặt, hãy kiểm tra và thu khoản này thủ công trong Stripe Dashboard.",
    fuelDown: "Giảm giá nhiên liệu $0,05/L",
    fuelUp: "Tăng giá nhiên liệu $0,05/L",
    fuelReset: "Áp dụng giá mặc định hôm nay · $1,65/L",
    completedCash: "Hoàn tất · đã nhận tiền mặt",
    customSettlement: "Thanh toán & đảm bảo",
    customCashFirst: "Ưu tiên tiền mặt",
    customCardHold: "Giữ thẻ tạm thời",
    customInterac: "Đặt cọc Interac e-Transfer",
    customSubmit: "Tiếp tục với yêu cầu",
  },
}

const paymentCopy: Record<Language, { byAppointment: string; salonOption: string; salonDescription: string; salonTitle: string; walkNote: string; hours: string; contact: string; depositLabel: string; itemBudgetLabel: string; itemBudgetToggle: string; depositHint: string; receiptPending: string; receiptIssued: string; cashDueAfterDeposit: string; salonGuaranteeStatus: string; customSalonCash: string }> = {
  EN: { byAppointment: "By appointment", salonOption: "In-person cash deposit & receipt (at salon)", salonDescription: "Bring cash to the salon and receive a receipt. The booking deposit is credited to your final cash balance.", salonTitle: "Salon cash drop-off · separate from your trip addresses", walkNote: "2 min walk from Berri-UQAM metro", hours: "Cash drop-off hours", contact: "Contact", depositLabel: "Booking guarantee deposit", itemBudgetLabel: "Upfront item budget", itemBudgetToggle: "I’ll also bring the estimated item budget", depositHint: "Suggested at 20% of the service estimate (minimum $25), like the card guarantee. You can adjust it.", receiptPending: "Receipt pending confirmation at the salon", receiptIssued: "Cash received · receipt issued", cashDueAfterDeposit: "Cash due after booking deposit", salonGuaranteeStatus: "Cash & receipt at salon", customSalonCash: "Cash deposit & receipt at salon" },
  FR: { byAppointment: "Sur rendez-vous", salonOption: "Dépôt en argent comptant et reçu en personne (au salon)", salonDescription: "Apportez l’argent comptant au salon pour recevoir un reçu. Le dépôt de réservation sera déduit du solde comptant final.", salonTitle: "Dépôt comptant au salon · distinct des adresses du trajet", walkNote: "À 2 min à pied du métro Berri-UQAM", hours: "Heures de dépôt comptant", contact: "Contact", depositLabel: "Dépôt de garantie de réservation", itemBudgetLabel: "Budget d’achats à l’avance", itemBudgetToggle: "J’apporterai aussi le budget estimé des achats", depositHint: "Suggestion : 20 % du service estimé (minimum 25 $), comme la garantie par carte. Modifiable.", receiptPending: "Reçu en attente de confirmation au salon", receiptIssued: "Comptant reçu · reçu émis", cashDueAfterDeposit: "Solde comptant après le dépôt", salonGuaranteeStatus: "Comptant et reçu au salon", customSalonCash: "Dépôt comptant et reçu au salon" },
  VI: { byAppointment: "Theo lịch hẹn", salonOption: "Đưa tiền mặt trước & nhận biên nhận tại tiệm", salonDescription: "Mang tiền mặt đến tiệm để nhận biên nhận. Tiền guarantee đặt chỗ sẽ được trừ vào số tiền mặt còn lại.", salonTitle: "Địa điểm nộp tiền tại tiệm · tách biệt địa chỉ chuyến đi", walkNote: "Cách ga metro Berri-UQAM 2 phút đi bộ", hours: "Giờ nhận tiền mặt", contact: "Liên hệ", depositLabel: "Tiền guarantee giữ chỗ", itemBudgetLabel: "Tiền đi chợ tạm ứng", itemBudgetToggle: "Tôi cũng sẽ nộp ngân sách mua hàng ước tính", depositHint: "Gợi ý bằng 20% phí dịch vụ ước tính (tối thiểu $25), theo cách tính giữ thẻ. Có thể chỉnh sửa.", receiptPending: "Đang chờ tiệm xác nhận biên nhận", receiptIssued: "Đã nhận tiền mặt · đã xuất biên nhận", cashDueAfterDeposit: "Tiền mặt còn lại sau khi trừ tiền guarantee", salonGuaranteeStatus: "Tiền mặt & biên nhận tại tiệm", customSalonCash: "Đặt cọc tiền mặt & nhận biên nhận tại tiệm" },
}

const fuelPriceStorageKey = "youber-fuel-price-cad-per-litre"
const fuelPriceUpdatedEvent = "youber-fuel-price-updated"

function Field({ label, children, full = false }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <div className={`field${full ? " full" : ""}`}><label>{label}</label>{children}</div>
}

export default function TransportBookingApp() {
  const [language, setLanguage] = useState<Language>("EN")
  const [languageReady, setLanguageReady] = useState(false)
  const [service, setService] = useState<Service>("cargo")
  const [step, setStep] = useState(1)
  const [admin, setAdmin] = useState(false)
  const [salonDropoffSettings, setSalonDropoffSettings] = useState<SalonDropoffSettings>(DEFAULT_SALON_DROPOFF_SETTINGS)
  const [salonDepositAmount, setSalonDepositAmount] = useState<number | null>(null)
  const [salonItemBudgetSelected, setSalonItemBudgetSelected] = useState(true)
  const [booking, setBooking] = useState(false)
  const [activeBooking, setActiveBooking] = useState<StoredBooking | null>(null)
  const [status, setStatus] = useState(0)
  const [guarantee, setGuarantee] = useState<"cash" | "hold" | "interac" | "salon_cash">("cash")
  const [holdDetails, setHoldDetails] = useState<{ paymentIntentId: string; clientSecret: string; bookingId: string; amount: number; dashboardUrl: string } | null>(null)
  const [holdReleased, setHoldReleased] = useState(false)
  const [holdQuoteLocked, setHoldQuoteLocked] = useState(false)
  const [releaseError, setReleaseError] = useState("")
  const [helpLoading, setHelpLoading] = useState(false)
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerNote, setCustomerNote] = useState("")
  const [contactError, setContactError] = useState("")
  const [smsConsent, setSmsConsent] = useState(false)
  const [notificationError, setNotificationError] = useState<string | null>(null)
  const [cargoItems, setCargoItems] = useState("")
  const [storeName, setStoreName] = useState("")
  const [shoppingList, setShoppingList] = useState("")
  const [budget, setBudget] = useState(120)
  const [fuelPrice, setFuelPrice] = useState(1.65)
  const [customRequestOpen, setCustomRequestOpen] = useState(false)
  const [customRequestDraft, setCustomRequestDraft] = useState<CustomRequestDraft | null>(null)
  const [bookingDate, setBookingDate] = useState("2026-12-18")
  const [timeSlot, setTimeSlot] = useState("10:00")
  const [pickupWindow, setPickupWindow] = useState<"morning" | "afternoon" | "evening" | "flexible">("morning")
  const [availabilityBookings, setAvailabilityBookings] = useState<StoredBooking[]>([])
  const [dispatchAvailability, setDispatchAvailability] = useState<DispatchAvailabilitySettings>({ staffByDate: {} })
  const [availabilityError, setAvailabilityError] = useState("")
  const [cancelled, setCancelled] = useState(false)
  const [toast, setToast] = useState("")
  const [sheetExpanded, setSheetExpanded] = useState(true)
  const [pickup, setPickup] = useState("Me")
  const [dropoff, setDropoff] = useState("YUL Airport")
  const [routeMetrics, setRouteMetrics] = useState<{ distanceKm: number; durationMinutes: number } | null>(null)
  const pickupInputRef = useRef<HTMLInputElement>(null)
  const dropoffInputRef = useRef<HTMLInputElement>(null)
  const customRequestButtonRef = useRef<HTMLButtonElement>(null)
  const t = copy[language]
  const extra = extraCopy[language]
  const salonText = paymentCopy[language]

  useEffect(() => {
    if (!booking || !activeBooking?.id) return
    const refreshBooking = () => {
      const updated = readBookings().find(item => item.id === activeBooking.id)
      if (updated) setActiveBooking(updated)
    }
    window.addEventListener(BOOKINGS_UPDATED_EVENT, refreshBooking)
    window.addEventListener("storage", refreshBooking)
    return () => {
      window.removeEventListener(BOOKINGS_UPDATED_EVENT, refreshBooking)
      window.removeEventListener("storage", refreshBooking)
    }
  }, [booking, activeBooking?.id])
  useEffect(() => {
    const refreshAvailability = () => {
      setAvailabilityBookings(readBookings())
      setDispatchAvailability(readDispatchAvailabilitySettings())
    }
    refreshAvailability()
    window.addEventListener(BOOKINGS_UPDATED_EVENT, refreshAvailability)
    window.addEventListener(DISPATCH_SETTINGS_UPDATED_EVENT, refreshAvailability)
    window.addEventListener("storage", refreshAvailability)
    return () => {
      window.removeEventListener(BOOKINGS_UPDATED_EVENT, refreshAvailability)
      window.removeEventListener(DISPATCH_SETTINGS_UPDATED_EVENT, refreshAvailability)
      window.removeEventListener("storage", refreshAvailability)
    }
  }, [])

  const routeOrigin = service === "shop" ? storeName : pickup
  const isToronto = dropoff.toLowerCase().includes("toronto") || routeOrigin.toLowerCase().includes("toronto")
  const estimatedDistanceKm = isToronto ? 545 : routeOrigin.toLowerCase().includes("yul") || dropoff.toLowerCase().includes("yul") ? 23 : routeOrigin.toLowerCase().includes("costco") || dropoff.toLowerCase().includes("costco") ? 16 : 12
  const estimatedDurationMinutes = isToronto ? 330 : routeOrigin.toLowerCase().includes("yul") || dropoff.toLowerCase().includes("yul") ? 35 : 28
  const distanceKm = routeMetrics?.distanceKm ?? estimatedDistanceKm
  const durationMinutes = routeMetrics?.durationMinutes ?? estimatedDurationMinutes
  const fareInput = { distanceKm, durationMinutes, fuelPrice, helpLoading, isToronto }
  const fareFor = (serviceType: Service) => calculateServiceFare(serviceType, fareInput)
  const interacEligible = service === "shop" || isToronto
  const interacDeposit = guarantee === "interac" && interacEligible ? service === "shop" ? budget : 75 : 0
  const quote = calculateBookingTotals({ service, ...fareInput, budget, tipRate: 0 })
  const { fee, fuelLiters, fuelCost, subtotal, gstAmount, qstAmount, estimatedTotal, holdAmountCents } = quote
  const holdAmount = holdAmountCents / 100
  const holdAmountLabel = formatHoldCurrency(holdAmount, language)
  const suggestedSalonDeposit = Math.min(estimatedTotal, Math.max(25, Math.round(estimatedTotal * 20) / 100))
  const effectiveSalonDeposit = Math.min(estimatedTotal, Math.max(0, salonDepositAmount ?? suggestedSalonDeposit))
  const quoteLocked = holdQuoteLocked && !holdReleased || Boolean(holdDetails && !holdReleased)
  const gstLabel = t.gstEnabled
  const qstLabel = t.qstEnabled
  const cashDue = service === "shop" ? estimatedTotal : estimatedTotal - interacDeposit
  const customerCashDue = activeBooking?.cashDue ?? cashDue
  useEffect(() => {
    const savedValue = window.localStorage.getItem(fuelPriceStorageKey)
    const savedFuelPrice = savedValue === null ? Number.NaN : Number(savedValue)
    if (Number.isFinite(savedFuelPrice) && savedFuelPrice >= 0 && savedFuelPrice <= 5) setFuelPrice(savedFuelPrice)
    const syncFuelPrice = () => {
      const storedValue = window.localStorage.getItem(fuelPriceStorageKey)
      const stored = storedValue === null ? Number.NaN : Number(storedValue)
      if (Number.isFinite(stored) && stored >= 0 && stored <= 5) setFuelPrice(stored)
    }
    window.addEventListener(fuelPriceUpdatedEvent, syncFuelPrice)
    window.addEventListener("storage", syncFuelPrice)
    return () => {
      window.removeEventListener(fuelPriceUpdatedEvent, syncFuelPrice)
      window.removeEventListener("storage", syncFuelPrice)
    }
  }, [])

  useEffect(() => {
    const syncSalonSettings = () => setSalonDropoffSettings(readSalonDropoffSettings())
    syncSalonSettings()
    window.addEventListener(SALON_DROPOFF_SETTINGS_UPDATED_EVENT, syncSalonSettings)
    window.addEventListener("storage", syncSalonSettings)
    return () => {
      window.removeEventListener(SALON_DROPOFF_SETTINGS_UPDATED_EVENT, syncSalonSettings)
      window.removeEventListener("storage", syncSalonSettings)
    }
  }, [])

  useEffect(() => {
    const savedLanguage = window.localStorage.getItem("youber-language")
    if (savedLanguage === "EN" || savedLanguage === "FR" || savedLanguage === "VI") setLanguage(savedLanguage)
    setLanguageReady(true)
  }, [])

  useEffect(() => {
    if (languageReady) window.localStorage.setItem("youber-language", language)
  }, [language, languageReady])

  const settlementActual = activeBooking?.actualItemTotal ?? activeBooking?.budget ?? budget
  const settlementUpfront = activeBooking?.upfrontItemBudgetConfirmed ? activeBooking.upfrontItemBudgetReceived ?? activeBooking.budget : 0
  const settlementVariance = calculateItemVariance(settlementActual, settlementUpfront)
  const settlementServiceTotal = activeBooking ? activeBooking.subtotal + activeBooking.gst + activeBooking.qst + activeBooking.tipAmount : subtotal + gstAmount + qstAmount
  const finalDeliveryBill = calculateFinalDeliveryBill(settlementServiceTotal, settlementVariance)
  const salonDepositCredit = activeBooking?.salonDepositConfirmed ? activeBooking.salonDepositReceived ?? 0 : 0
  const customerFinalBillDue = Math.max(0, finalDeliveryBill - salonDepositCredit)
  const dateLabel = new Intl.DateTimeFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${bookingDate}T00:00:00Z`))
  const [preferredHour, preferredMinute] = timeSlot.split(":").map(Number)
  const preferredTimeMinutes = preferredHour * 60 + preferredMinute
  const isPreferredTimeInWindow = pickupWindow === "flexible" || (pickupWindow === "morning" && preferredTimeMinutes >= 360 && preferredTimeMinutes < 660) || (pickupWindow === "afternoon" && preferredTimeMinutes >= 660 && preferredTimeMinutes < 1020) || (pickupWindow === "evening" && preferredTimeMinutes >= 1020 && preferredTimeMinutes <= 1320)
  const timeLabel = new Intl.DateTimeFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA", { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, preferredHour, preferredMinute))
  const availabilityErrorMessage = (kind: "stale" | "window") => language === "FR" ? kind === "stale" ? "Cette heure vient d’être réservée. Choisissez une autre heure." : "Choisissez une heure dans la plage sélectionnée." : language === "VI" ? kind === "stale" ? "Khung giờ vừa được đặt. Vui lòng chọn giờ khác." : "Vui lòng chọn giờ nằm trong khung đã chọn." : kind === "stale" ? "That time was just booked. Please choose another time." : "Choose a time within your selected window."
  const isSlotAvailable = (candidateStart: number, serviceType = service, bookings = availabilityBookings, settings = dispatchAvailability) => {
    const hour = Math.floor(candidateStart / 60)
    const candidateWorkMin = serviceType === "shop" ? 60 + durationMinutes : durationMinutes + (helpLoading ? 30 : 15)
    const candidateBufferMin = serviceType === "shop" ? 20 : isToronto ? 60 : 25
    const candidateEnd = candidateStart + candidateWorkMin + candidateBufferMin
    const previousDate = new Date(`${bookingDate}T00:00:00`)
    previousDate.setDate(previousDate.getDate() - 1)
    const previousDateKey = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}-${String(previousDate.getDate()).padStart(2, "0")}`
    const existing = bookings.filter(item => item.status !== "cancelled" && (item.date === bookingDate || item.date === previousDateKey))
    const overlaps = existing.filter(item => {
      const [startHour, startMinute] = item.time.split(":").map(Number)
      const start = (startHour || 0) * 60 + (startMinute || 0) + (item.date === bookingDate ? 0 : -1440)
      const work = item.estimatedDurationMin ?? (item.service === "shop" ? 60 + (item.routeType === "intercity" ? 330 : 28) : item.routeType === "intercity" ? 330 : 28) + (item.service === "cargo" ? 15 : 0)
      const buffer = item.bufferMin ?? (item.routeType === "intercity" ? 60 : item.service === "shop" ? 20 : 25)
      const extendsIntoCurrentDate = item.date === bookingDate || start + work + buffer > 0
      return extendsIntoCurrentDate && candidateStart < start + work + buffer + DEFAULT_TRANSFER_BUFFER_MIN && candidateEnd + DEFAULT_TRANSFER_BUFFER_MIN > start
    })
    if (!overlaps.length) return true
    const assistantOnDuty = settings.staffByDate[bookingDate]?.hasAssistant
    const sameShoppingWindow = assistantOnDuty && serviceType === "shop" && overlaps.every(item => item.service === "shop" && Number(item.time.split(":")[0]) === hour)
    if (!sameShoppingWindow) return false
    const sameShoppingCluster = overlaps.every(item => {
      const existingStore = item.pickup.trim().toLocaleLowerCase()
      const requestedStore = storeName.trim().toLocaleLowerCase()
      return Boolean(existingStore && requestedStore && existingStore === requestedStore)
    })
    return sameShoppingCluster && existing.filter(item => item.service === "shop" && Number(item.time.split(":")[0]) === hour).length < 4
  }

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2800) }
  const releaseAuthorizedHold = async () => {
    if (!holdDetails || guarantee !== "hold" || holdReleased) return true
    setReleaseError("")
    try {
      const response = await fetch("/api/release-hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentIntentId: holdDetails.paymentIntentId, clientSecret: holdDetails.clientSecret, bookingId: holdDetails.bookingId }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || extra.releaseError)
      setHoldReleased(true)
      return true
    } catch (error) {
      setReleaseError(error instanceof Error ? error.message : extra.releaseError)
      return false
    }
  }
  const markCashReceived = async () => {
    const released = await releaseAuthorizedHold()
    if (!released) return
    setCancelled(false)
    setStatus(3)
    notify(guarantee === "hold" ? t.releasedToast : guarantee === "interac" ? t.interacCompletedToast : extra.completedCash)
  }
  const changeGuarantee = async (next: "cash" | "hold" | "interac" | "salon_cash") => {
    const released = await releaseAuthorizedHold()
    if (!released) return
    setHoldDetails(null)
    setHoldReleased(false)
    setHoldQuoteLocked(false)
    setGuarantee(next)
  }
  const closeCustomRequest = () => {
    setCustomRequestOpen(false)
    window.requestAnimationFrame(() => customRequestButtonRef.current?.focus())
  }
  const submitCustomRequest = (request: CustomRequestDraft) => {
    const requestedService: Service = request.requestType === "shop" ? "shop" : "cargo"
    const torontoRoute = `${request.pickup} ${request.dropoff}`.toLowerCase().includes("toronto")
    setCustomRequestDraft(request)
    setPickup(request.pickup)
    setStoreName(requestedService === "shop" ? request.pickup : "")
    setDropoff(request.dropoff)
    setBookingDate(request.date)
    setTimeSlot(request.time)
    setService(requestedService)
    setGuarantee(request.guarantee === "interac" && requestedService !== "shop" && !torontoRoute ? "cash" : request.guarantee)
    setHoldDetails(null)
    setHoldReleased(false)
    setHoldQuoteLocked(false)
    setBooking(false)
    setStep(2)
    closeCustomRequest()
  }
  const handleRouteMetrics = useCallback((distanceKm: number, durationMinutes: number) => {
    if (!quoteLocked) setRouteMetrics({ distanceKm, durationMinutes })
  }, [quoteLocked])
  const handleLocationSelect = useCallback((value: string, target: "pickup" | "dropoff") => {
    if (quoteLocked) return
    if (target === "pickup") {
      if (service === "shop") setStoreName(value)
      else setPickup(value)
    } else setDropoff(value)
    setRouteMetrics(null)
  }, [quoteLocked, service])
  const setLocation = (value: string, target: "pickup" | "dropoff") => {
    if (quoteLocked) return
    setRouteMetrics(null)
    const nextPickup = target === "pickup" ? value : routeOrigin
    const nextDropoff = target === "dropoff" ? value : dropoff
    const nextIsToronto = nextPickup.toLowerCase().includes("toronto") || nextDropoff.toLowerCase().includes("toronto")
    if (guarantee === "interac" && service !== "shop" && !nextIsToronto) setGuarantee("cash")
    if (target === "pickup") {
      if (service === "shop") setStoreName(value)
      else setPickup(value)
    } else setDropoff(value)
  }
  const customRequestTypeLabel = (requestType: string) => ({
    cargo: t.requestCargo,
    shop: t.requestShop,
    "multi-stop": t.requestMultiStop,
    intercity: t.requestIntercity,
    other: t.requestOther,
  })[requestType] ?? t.requestOther
  const updateCustomerTip = (rate: number) => {
    if (!activeBooking) return
    const tipRate = Math.min(100, Math.max(0, rate))
    const tipAmount = Math.round((activeBooking.subtotal * tipRate / 100 + Number.EPSILON) * 100) / 100
    const serviceTotal = activeBooking.subtotal + activeBooking.gst + activeBooking.qst + tipAmount
    const upfront = activeBooking.upfrontItemBudgetConfirmed ? activeBooking.upfrontItemBudgetReceived ?? activeBooking.budget : 0
    const variance = calculateItemVariance(activeBooking.actualItemTotal ?? activeBooking.budget, upfront)
    const finalDeliveryBill = activeBooking.service === "shop" ? calculateFinalDeliveryBill(serviceTotal, variance) : serviceTotal
    const cashDue = activeBooking.service === "shop"
      ? Math.max(0, finalDeliveryBill - (activeBooking.salonDepositConfirmed ? activeBooking.salonDepositReceived ?? 0 : 0))
      : Math.max(0, activeBooking.cashDue - activeBooking.tipAmount + tipAmount)
    const updated = { tipRate, tipAmount, finalDeliveryBill, cashDue }
    updateBooking(activeBooking.id, updated, false)
    setActiveBooking({ ...activeBooking, ...updated })
  }
  const persistConfirmedBooking = () => {
    const bookingId = crypto.randomUUID()
    const customType = customRequestDraft?.requestType
    const holdStatus = guarantee === "hold" && holdDetails ? "authorized" : guarantee === "interac" || guarantee === "salon_cash" ? "deposit_selected" : "none"
    const savedBooking: StoredBooking = {
      id: bookingId,
      createdAt: new Date().toISOString(),
      status: "pending",
      service,
      requestType: customType ? customRequestTypeLabel(customType) : service === "shop" ? t.tierShop : t.tierCargo,
      customerName: customRequestDraft?.contactName || customerName,
      customerPhone: customRequestDraft?.contactPhone || customerPhone,
      pickup: service === "shop" ? storeName : pickup,
      dropoff,
      date: bookingDate,
      time: timeSlot,
      routeType: isToronto ? "intercity" : "local",
      estimatedDurationMin: service === "shop" ? Math.round(60 + durationMinutes) : Math.round(durationMinutes + (helpLoading ? 30 : 15)),
      estimatedTravelMin: Math.round(durationMinutes),
      shoppingDurationMin: service === "shop" ? 60 : 0,
      loadingDurationMin: service === "cargo" ? helpLoading ? 30 : 15 : 0,
      bufferMin: isToronto ? 60 : service === "shop" ? 20 : 25,
      estimatedDistanceKm: Math.round(distanceKm * 10) / 10,
      shoppingList: customRequestDraft?.details || (service === "shop" ? `${storeName ? `${storeName}: ` : ""}${shoppingList}` : cargoItems),
      customerNote,
      budget: service === "shop" ? budget : 0,
      subtotal,
      gst: gstAmount,
      qst: qstAmount,
      tipRate: 0,
      tipAmount: 0,
      cashDue,
      actualItemTotal: undefined,
      upfrontItemBudgetReceived: service === "shop" && guarantee === "interac" ? budget : service === "shop" && guarantee === "salon_cash" && salonItemBudgetSelected ? budget : 0,
      upfrontItemBudgetConfirmed: service === "shop" && guarantee === "interac",
      guarantee,
      holdStatus,
      holdAmount: holdDetails?.amount ? holdDetails.amount / 100 : guarantee === "interac" ? interacDeposit : guarantee === "salon_cash" ? effectiveSalonDeposit : 0,
      salonDepositAmount: guarantee === "salon_cash" ? effectiveSalonDeposit : undefined,
      salonDepositReceived: undefined,
      salonDepositConfirmed: false,
      salonReceiptIssued: false,
      paymentIntentId: holdDetails?.paymentIntentId,
    }
    saveBooking(savedBooking)
    setActiveBooking(savedBooking)
    return savedBooking
  }

  return <div className="app-shell">
    <main>
      <section className="map-booking" aria-label={t.whereTo} hidden={admin}>
        <div className="map-topline"><span className="eyebrow"><span className="map-live-dot"/>{t.whereTo}</span><span className="vehicle-pill"><CarFront size={15}/>{t.vehicle}</span></div>
        <aside className="booking-sidebar">
          <header className="topbar"><div className="topbar-inner">
            <div className="brand"><div className="brand-mark"><CarFront size={21}/></div><div><div className="brand-name">youber</div><div className="brand-sub">{t.navSub}</div></div><span className="beta-pill">{t.beta}</span></div>
            <div className="top-actions"><div className="lang-switch" aria-label="Choose language">{(["EN", "FR", "VI"] as Language[]).map(lang => <button key={lang} className={`lang-button${language === lang ? " active" : ""}`} onClick={() => setLanguage(lang)} aria-pressed={language === lang}>{lang}</button>)}</div><button className="role-button" aria-label={admin ? t.customer : t.driver} onClick={() => setAdmin(!admin)}><Users size={15}/><span>{admin ? t.customer : t.driver}</span></button></div>
          </div></header>
          <div className={`booking-sheet${sheetExpanded ? " expanded" : " collapsed"}`}>
          <div className="booking-location-card">
          <button className="sheet-handle" aria-label={sheetExpanded ? "Collapse booking options" : "Expand booking options"} aria-expanded={sheetExpanded} onClick={() => setSheetExpanded(!sheetExpanded)}><span/></button>
          <div className="route-metrics"><div><span className="metric-icon"><Route size={16}/></span><span><strong>{distanceKm.toFixed(1)} km</strong><small>{t.mapDistance}</small></span></div><div><span className="metric-icon"><Clock4 size={16}/></span><span><strong>{durationMinutes >= 60 ? `${Math.floor(durationMinutes / 60)} h ${Math.round(durationMinutes % 60)} min` : `${Math.round(durationMinutes)} min`}</strong><small>{routeMetrics ? t.mapTraffic : t.mapDuration}</small></span></div><span className="metric-city">{isToronto ? "MTL → TOR" : "MONTRÉAL"}</span></div>
          {sheetExpanded && <div className="sheet-content booking-location-content">
            <div className="destination-fields">
              {service === "shop" ? <>
                <label className="map-field"><span className="field-marker pickup-marker"/><span className="map-field-label">{t.storeLocation}</span><input ref={pickupInputRef} aria-label={t.storeLocation} value={storeName} onChange={event => setLocation(event.target.value, "pickup")} placeholder={t.storeOptional} readOnly={quoteLocked}/></label>
                <label className="map-field"><span className="field-marker dropoff-marker"/><span className="map-field-label">{t.deliveryAddress}</span><input ref={dropoffInputRef} aria-label={t.deliveryAddress} value={dropoff} aria-required="true" aria-invalid={Boolean(contactError && !dropoff.trim())} onChange={event => { setLocation(event.target.value, "dropoff"); setContactError("") }} placeholder={t.deliveryAddress} readOnly={quoteLocked}/></label>
              </> : <>
                <label className="map-field"><span className="field-marker pickup-marker"/><span className="map-field-label">{t.pickup}</span><input ref={pickupInputRef} aria-label={t.pickup} value={pickup} onChange={event => setLocation(event.target.value, "pickup")} placeholder={t.pickup} readOnly={quoteLocked}/></label>
                <span className="route-connector" aria-hidden="true"/>
                <label className="map-field"><span className="field-marker dropoff-marker"/><span className="map-field-label">{t.dropoff}</span><input ref={dropoffInputRef} aria-label={t.dropoff} value={dropoff} onChange={event => setLocation(event.target.value, "dropoff")} placeholder={t.dropoff} readOnly={quoteLocked}/></label>
              </>}
            </div>
            <div className="preset-row" aria-label={t.quick}>{(service === "shop" ? [t.storeQuickCostco, t.storeQuickAsian, t.storeQuickNearest] : [t.mapAirport, t.mapDowntown, t.mapCostco, t.mapToronto]).map((location, index) => {
              const value = service === "shop" ? ["Costco", language === "FR" ? "Marché asiatique" : language === "VI" ? "Chợ Á Châu" : "Asian Market", language === "FR" ? "Supermarché le plus proche" : language === "VI" ? "Siêu thị gần nhất" : "Nearest supermarket"][index] : ["YUL Airport", "Downtown Montreal", "Costco Marché Central", "Toronto"][index]
              const selected = service === "shop" ? storeName === value : dropoff === value
              return <button type="button" key={location} disabled={quoteLocked} className={`preset-chip${selected ? " active" : ""}`} onClick={() => service === "shop" ? setLocation(value, "pickup") : setLocation(value, "dropoff")}><MapPin size={13}/>{location}</button>
            })}</div>
            </div>}
            </div>
            </div></aside>
            <BookingMap pickup={routeOrigin} dropoff={dropoff} pickupInputRef={pickupInputRef} dropoffInputRef={dropoffInputRef} onRouteMetrics={handleRouteMetrics} onLocationSelect={handleLocationSelect} onUseMe={value => setLocation(value, "pickup")} labels={{ pickup: service === "shop" ? t.storeLocation : t.mapPickup, destination: service === "shop" ? t.deliveryAddress : t.mapDestination, recenter: t.mapRecenter, me: t.mapMe, myLocation: t.mapMyLocation, locationNotice: t.mapLocationNotice, route: t.mapRoute, traffic: t.mapTraffic, mapApiNotice: t.mapApiNotice, mapLoading: t.mapLoading, routeError: t.routeError, directionsUnavailable: t.directionsUnavailable }} />
            <section className={`booking-options-card${sheetExpanded ? " expanded" : " collapsed"}`}>
            {sheetExpanded && <div className="sheet-content booking-options-content">
            <div className="tier-heading"><div><span className="section-kicker">{t.servicesKicker}</span><h2>{t.servicesTitle}</h2></div><span className="currency-tag">CAD</span></div>
            <div className="tier-list">{services.map(({ id, icon: Icon }) => <div className={`tier-card${service === id ? " selected" : ""}`} key={id}>
              <button className="tier-select" disabled={quoteLocked} aria-pressed={service === id} onClick={() => { setService(id); setStep(1); setGuarantee("cash"); setHoldDetails(null); setHoldReleased(false); setHoldQuoteLocked(false); setCustomRequestDraft(null); setPickup(id === "shop" ? "" : pickup || "Me"); setDropoff(id === "shop" ? "" : dropoff || "YUL Airport"); setStoreName(id === "shop" ? "" : storeName); setRouteMetrics(null) }}><span className="tier-icon"><Icon size={19}/></span><span className="tier-info"><strong>{id === "cargo" ? t.tierCargo : t.tierShop}</strong><small>{id === "cargo" ? t.cargoDesc : t.shopDesc}</small></span><span className="tier-price"><strong>${(fareFor(id)).toFixed(2)}</strong><small>CAD</small></span><span className={`tier-radio${service === id ? " checked" : ""}`}>{service === id && <Check size={13}/>}</span></button>
              {service === id && <details className="fare-details"><summary>{t.breakdown}<span>+</span></summary><div className="fare-rows">{id === "cargo" ? <><div><span>{t.baseFare}</span><strong>$20.00</strong></div><div><span>{t.perKm} · {distanceKm.toFixed(1)} km</span><strong>${(distanceKm * 1.8).toFixed(2)}</strong></div><div><span>{t.perMinute} · {Math.round(durationMinutes)} min</span><strong>${(durationMinutes * .25).toFixed(2)}</strong></div>{helpLoading && <div><span>{t.loadingFee}</span><strong>$20.00</strong></div>}</> : <><div><span>{t.shoppingFee}</span><strong>$18.00</strong></div><div><span>{t.perKm} · {distanceKm.toFixed(1)} km</span><strong>${(distanceKm * 1.5).toFixed(2)}</strong></div><div><span>{t.perMinute} · {Math.round(durationMinutes)} min</span><strong>${(durationMinutes * .2).toFixed(2)}</strong></div></>}<div><span>{t.fuelEstimate} · {fuelLiters.toFixed(2)} L</span><strong>${fuelCost.toFixed(2)}</strong></div><div><span>{t.subtotal}</span><strong>${subtotal.toFixed(2)}</strong></div><div><span>{gstLabel}</span><strong>${gstAmount.toFixed(2)}</strong></div><div><span>{qstLabel}</span><strong>${qstAmount.toFixed(2)}</strong></div><div className="fare-breakdown-total"><span>{t.estimatedTotal}</span><strong>${estimatedTotal.toFixed(2)}</strong></div></div></details>}
            </div>)}</div>
            {service === "cargo" && <label className="loading-option"><input type="checkbox" checked={helpLoading} disabled={quoteLocked} onChange={event => setHelpLoading(event.target.checked)}/><span>{t.loading}</span><strong>+$20</strong></label>}
            {service === "shop" && <label className="budget-option"><span>{t.budget}</span><span className="budget-input"><span>$</span><input id="budget" aria-label={t.budget} type="number" min="0" max="100000" value={budget} disabled={quoteLocked} onChange={event => setBudget(Math.min(100000, Math.max(0, Number(event.target.value) || 0)))}/><small>CAD</small></span></label>}
            <div className="payment-strip"><div className="payment-guarantee"><span className="payment-label">{t.upfront}</span><strong>{guarantee === "hold" ? `${holdAmountLabel} · ${t.cardHold}` : guarantee === "interac" ? `${service === "shop" ? `$${budget.toFixed(2)}` : "$75"} CAD · Interac` : guarantee === "salon_cash" ? `${formatHoldCurrency(effectiveSalonDeposit, language)} · ${salonText.salonOption}` : extra.cashFirst}</strong><small>{guarantee === "hold" ? extra.cardHoldPolicy : guarantee === "interac" ? t.interacDesc : guarantee === "salon_cash" ? salonText.salonDescription : t.cashDesc}</small></div><div className="payment-divider"/><div className="payment-cash"><span className="payment-label">{t.dueCompletion}</span><strong>${cashDue.toFixed(2)} <small>CAD</small></strong><small>{t.cashDesc}</small></div></div>
            <section className="booking-payment-controls" aria-label={t.guarantee}>
              <div className="guarantee-title"><ShieldCheck size={17}/>{t.guarantee}</div>
              <div className="guarantee-options">
                <label className={`guarantee-card${guarantee === "cash" ? " selected" : ""}`}><input type="radio" name="guarantee" value="cash" checked={guarantee === "cash"} onChange={() => void changeGuarantee("cash")}/><span><strong>{extra.cashFirst}</strong><span>{t.cashDesc}</span></span></label>
                <label className={`guarantee-card${guarantee === "hold" ? " selected" : ""}`}><input type="radio" name="guarantee" value="hold" checked={guarantee === "hold"} onChange={() => void changeGuarantee("hold")}/><span><strong>{t.cardHold} · {holdAmountLabel}</strong><span>{extra.cardHoldPolicy}</span></span></label>
                <label className={`guarantee-card${guarantee === "interac" ? " selected" : ""}`}><input type="radio" name="guarantee" value="interac" checked={guarantee === "interac"} onChange={() => void changeGuarantee("interac")} disabled={!interacEligible}/><span><strong>{t.interac}</strong><span>{t.interacDesc}</span>{!interacEligible && <span className="option-hint">{t.interacUnavailable}</span>}</span></label>
                <label className={`guarantee-card${guarantee === "salon_cash" ? " selected" : ""}`}><input type="radio" name="guarantee" value="salon_cash" checked={guarantee === "salon_cash"} onChange={() => void changeGuarantee("salon_cash")}/><span><strong>{salonText.salonOption}</strong><span>{salonText.salonDescription}</span></span></label>
              </div>
              {guarantee === "hold" && (holdDetails ? <div className="hold-authorized" role="status"><ShieldCheck size={16}/><span><strong>{extra.holdReady}</strong><small>{formatHoldCurrency(holdDetails.amount / 100, language)} · {extra.cardHoldPolicy}</small></span></div> : <CardHoldForm service={service} pickup={pickup} dropoff={dropoff} language={language} distanceKm={distanceKm} durationMinutes={durationMinutes} fuelPrice={fuelPrice} helpLoading={helpLoading} budget={budget} tipRate={0} labels={{ prepareHold: extra.prepareHold, authorizeHold: extra.authorizeHold, holdProcessing: extra.holdProcessing, holdReady: extra.holdReady, holdError: extra.holdError, holdAmount: extra.holdAmount, cardSecurityNote: extra.cardSecurityNote }} onPrepared={() => setHoldQuoteLocked(true)} onAuthorized={details => { setHoldDetails(details); setHoldReleased(false); notify(extra.holdReady) }}/>) }
              {guarantee === "salon_cash" && <section className="salon-deposit-panel" aria-label={salonText.salonTitle}>
                <div className="salon-deposit-heading"><MapPin size={16}/><strong>{salonText.salonTitle}</strong></div>
                <address>{salonDropoffSettings.address}<span>{salonText.walkNote}</span></address>
                <div className="salon-dropoff-meta"><span><small>{salonText.hours}</small><strong>{salonDropoffSettings.hours === "By appointment" ? salonText.byAppointment : salonDropoffSettings.hours}</strong></span>{salonDropoffSettings.contactPhone.trim() && <span><small>{salonText.contact}</small><a href={`tel:${salonDropoffSettings.contactPhone}`}>{salonDropoffSettings.contactPhone}</a></span>}</div>
                <label className="salon-deposit-amount"><span>{salonText.depositLabel}<small>{salonText.depositHint}</small></span><span className="money-input"><span>$</span><input aria-label={salonText.depositLabel} type="number" min="0.01" max={estimatedTotal} step="0.01" value={salonDepositAmount ?? suggestedSalonDeposit} onChange={event => setSalonDepositAmount(Math.min(estimatedTotal, Math.max(0, Number(event.target.value) || 0)))}/><small>CAD</small></span></label>
                {service === "shop" && <><label className="salon-item-budget-toggle"><input type="checkbox" checked={salonItemBudgetSelected} onChange={event => setSalonItemBudgetSelected(event.target.checked)}/><span>{salonText.itemBudgetToggle}</span></label><div className="salon-deposit-amount"><span>{salonText.itemBudgetLabel}</span><strong>{salonItemBudgetSelected ? formatHoldCurrency(budget, language) : formatHoldCurrency(0, language)}</strong></div></>}
              </section>}
              {releaseError && <p className="form-error" role="alert">{releaseError}</p>}
              <div className="summary-line"><span>{t.subtotal}</span><strong>${subtotal.toFixed(2)} CAD</strong></div>
              <div className="summary-line"><span>{gstLabel}</span><strong>${gstAmount.toFixed(2)} CAD</strong></div>
              <div className="summary-line"><span>{qstLabel}</span><strong>${qstAmount.toFixed(2)} CAD</strong></div>
              <div className="summary-line fare-grand-total"><span>{t.estimatedTotal}</span><strong>${estimatedTotal.toFixed(2)} CAD</strong></div>
            </section>
            <button ref={customRequestButtonRef} className="custom-request-button" type="button" disabled={quoteLocked} onClick={() => setCustomRequestOpen(true)}><span>{t.customRequest}</span><ArrowRight size={16}/></button>
          </div>}
            </section>
      </section>

      <div className="section-head" hidden={admin}><div><div className="section-kicker">{t.stepOne}</div><h2 className="section-title">{t.stepOneSub}</h2></div><div className="section-caption">{t.vehicle}</div></div>

      <div hidden={admin}><BookingTracker language={language}/></div>

      {!booking ? <div className="booking-layout" hidden={admin}>
        <section className="form-panel">
          <div className="step-header"><div className="step-title"><div className="step-number">{step}</div><div><h2>{step === 1 ? t.stepOne : t.stepTwo}</h2><p>{step === 1 ? t.stepOneSub : t.stepTwoSub}</p></div></div><div className="step-dots"><span className={`step-dot${step >= 1 ? " active" : ""}`}/><span className={`step-dot${step >= 2 ? " active" : ""}`}/></div></div>
          {step === 1 ? <>
            <div className="field-grid">
              <Field label={t.contactName}><input aria-label={t.contactName} autoComplete="name" value={customerName} aria-invalid={Boolean(contactError && !customerName.trim())} onChange={event => { setCustomerName(event.target.value); setContactError("") }} required /></Field>
              <Field label={t.contactPhone}><input aria-label={t.contactPhone} type="tel" autoComplete="tel" value={customerPhone} aria-invalid={Boolean(contactError && !customerPhone.trim())} onChange={event => { setCustomerPhone(event.target.value); setContactError("") }} required /></Field>
              <Field label={t.date}><div className="input-wrap"><CalendarDays size={15}/><input aria-label={t.date} type="date" value={bookingDate} onChange={e => { setBookingDate(e.target.value); setAvailabilityError("") }}/></div></Field>
              <div className="field full availability-field">
                <span className="field-label">{t.time}</span>
                <div className="pickup-window-grid" role="group" aria-label={t.time}>
                  {([
                    { key: "morning", label: t.morning, hours: t.morningHours, start: 6, end: 11, defaultTime: "06:00" },
                    { key: "afternoon", label: t.afternoon, hours: t.afternoonHours, start: 11, end: 17, defaultTime: "11:00" },
                    { key: "evening", label: t.evening, hours: t.eveningHours, start: 17, end: 22, defaultTime: "17:00" },
                    { key: "flexible", label: t.flexible, hours: "", start: 0, end: 24, defaultTime: timeSlot },
                  ] as const).map(option => <button key={option.key} type="button" className={`pickup-window-option${pickupWindow === option.key ? " is-selected" : ""}`} aria-pressed={pickupWindow === option.key} onClick={() => {
                    setPickupWindow(option.key)
                    const hour = Number(timeSlot.split(":")[0])
                    if (option.key !== "flexible" && (hour < option.start || hour >= option.end)) setTimeSlot(option.defaultTime)
                    setAvailabilityError("")
                  }}><strong>{option.label}</strong>{option.hours && <small>{option.hours}</small>}</button>)}
                </div>
                <div className="preferred-time-field">
                  <label htmlFor="preferred-pickup-time">{t.preferredPickupTime}</label>
                  <input id="preferred-pickup-time" aria-label={t.preferredPickupTime} type="time" value={timeSlot} min={pickupWindow === "flexible" ? undefined : pickupWindow === "morning" ? "06:00" : pickupWindow === "afternoon" ? "11:00" : "17:00"} max={pickupWindow === "morning" ? "10:59" : pickupWindow === "afternoon" ? "16:59" : pickupWindow === "evening" ? "22:00" : undefined} onChange={event => {
                    const value = event.target.value
                    setTimeSlot(value)
                    const hour = Number(value.split(":")[0])
                    if (hour >= 6 && hour < 11) setPickupWindow("morning")
                    else if (hour >= 11 && hour < 17) setPickupWindow("afternoon")
                    else if (hour >= 17 && hour <= 22) setPickupWindow("evening")
                    else setPickupWindow("flexible")
                    setAvailabilityError("")
                  }}/>
                </div>
                {availabilityError && <p className="form-error" role="alert">{availabilityError}</p>}
              </div>
              {service === "cargo" && <><Field label={t.itemDesc}><input aria-label={t.itemDesc} value={cargoItems} onChange={event => setCargoItems(event.target.value)} placeholder={language === "FR" ? "Ex. canapé, boîtes…" : language === "VI" ? "VD: sofa, thùng đồ…" : "e.g. sofa, moving boxes…"}/></Field><Field label={t.boxes}><select aria-label={t.boxes} defaultValue="few"><option value="few">1–5</option><option value="some">6–10</option><option value="large">Large item</option></select></Field></>}
              {service === "shop" && <><Field label={t.storeLocation}><input aria-label={t.storeLocation} value={storeName} onChange={event => { setStoreName(event.target.value); setRouteMetrics(null) }} placeholder={t.storeOptional}/></Field><Field label={t.deliveryAddress}><input aria-label={t.deliveryAddress} aria-required="true" aria-invalid={Boolean(contactError && !dropoff.trim())} required value={dropoff} onChange={event => { setLocation(event.target.value, "dropoff"); setContactError("") }} placeholder={t.deliveryPlaceholder}/></Field><Field label={t.list} full><textarea aria-label={t.list} value={shoppingList} onChange={event => setShoppingList(event.target.value)} placeholder={language === "FR" ? "Ajoutez des articles, quantités ou préférences…" : language === "VI" ? "Ghi mặt hàng, số lượng hoặc yêu cầu…" : "Add items, quantities, or preferences…"}/></Field></>}
              <Field label={t.notes} full><textarea aria-label={t.notes} value={customerNote} onChange={event => setCustomerNote(event.target.value.slice(0, 1000))} maxLength={1000} placeholder={t.notesHint}/></Field>
            </div>
            <label className="sms-consent"><input type="checkbox" checked={smsConsent} onChange={event => { setSmsConsent(event.target.checked); if (event.target.checked) setContactError("") }}/><span>{t.smsConsent}</span></label>
            {contactError && <p className="form-error" role="alert">{contactError}</p>}
            <div className="panel-actions"><span/><button className="button-primary" onClick={() => { if (!customerName.trim() || !customerPhone.trim() || (service === "shop" && !dropoff.trim()) || !smsConsent) { setContactError(service === "shop" && !dropoff.trim() ? t.deliveryRequired : !customerName.trim() || !customerPhone.trim() ? language === "FR" ? "Veuillez saisir votre nom et votre numéro de téléphone." : language === "VI" ? "Vui lòng nhập tên và số điện thoại của bạn." : "Enter your name and phone number to continue." : t.smsConsentRequired); return } setContactError(""); if (!isPreferredTimeInWindow) { setAvailabilityError(availabilityErrorMessage("window")); return } if (!isSlotAvailable(preferredTimeMinutes, service, readBookings(), readDispatchAvailabilitySettings())) { setAvailabilityError(availabilityErrorMessage("stale")); return } setAvailabilityError(""); setStep(2) }}>{t.next}<ArrowRight size={15}/></button></div>
          </> : <>
            {customRequestDraft && <div className="custom-request-summary"><strong>{customRequestTypeLabel(customRequestDraft.requestType)}</strong><p>{customRequestDraft.details}</p><small>{customRequestDraft.contactName} · {customRequestDraft.contactPhone} · {customRequestDraft.contactMethod}</small></div>}
            {guarantee === "hold" && holdDetails && <div className="hold-authorized" role="status"><ShieldCheck size={16}/><span><strong>{extra.holdReady}</strong><small>{formatHoldCurrency(holdDetails.amount / 100, language)} · {extra.cardHoldPolicy}</small></span></div>}
            {releaseError && <p className="form-error" role="alert">{releaseError}</p>}
              {guarantee === "salon_cash" ? <div className="salon-receipt-status" role="status"><WalletCards size={15}/><span>{salonText.receiptPending}</span></div> : <div className="hold-note"><CreditCard size={15} style={{flex:"none",marginTop:1}}/><span><strong>{t.cash}</strong><br/>{t.cashDesc} {guarantee === "hold" ? extra.cardHoldPolicy : guarantee === "interac" ? t.interacDesc : extra.cashFirst}</span></div>}
            <div className="panel-actions"><button className="button-secondary" onClick={async () => { if (!await releaseAuthorizedHold()) return; setHoldDetails(null); setHoldReleased(false); setHoldQuoteLocked(false); setStep(1) }}><ArrowLeft size={14}/>{t.back}</button><button className="button-primary" disabled={guarantee === "hold" && !holdDetails || guarantee === "salon_cash" && effectiveSalonDeposit <= 0} onClick={() => { if (!isPreferredTimeInWindow) { setAvailabilityError(availabilityErrorMessage("window")); setStep(1); return } if (!isSlotAvailable(preferredTimeMinutes, service, readBookings(), readDispatchAvailabilitySettings())) { setAvailabilityError(availabilityErrorMessage("stale")); setStep(1); return } setAvailabilityError(""); const savedBooking = persistConfirmedBooking(); setBooking(true); setStatus(0); setNotificationError(null); void fetch("/api/send-booking-sms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "booking", smsConsent, bookingId: savedBooking.id, customerName: savedBooking.customerName, customerPhone: savedBooking.customerPhone, service: savedBooking.service, requestType: savedBooking.requestType, pickup: savedBooking.pickup || "To be confirmed", dropoff: savedBooking.dropoff || "To be confirmed", date: savedBooking.date, time: savedBooking.time, feeCents: Math.round((savedBooking.subtotal + savedBooking.gst + savedBooking.qst + savedBooking.tipAmount) * 100), booking: savedBooking }) }).then(async response => {
                const result = await response.json().catch(() => null)
                if (response.ok) return
                const failures = Array.isArray(result?.failures) ? result.failures.filter((failure: unknown): failure is { recipient: string; error: string; code: number | null } => Boolean(failure) && typeof failure === "object" && typeof (failure as { recipient?: unknown }).recipient === "string" && typeof (failure as { error?: unknown }).error === "string") : []
                const details = failures.map((failure: { recipient: string; error: string; code: number | null }) => `${failure.recipient === "driver" ? "Driver" : "Customer"}: ${failure.error}${typeof failure.code === "number" ? ` (Twilio code: ${failure.code})` : ""}`).join("; ")
                const fallback = typeof result?.error === "string" ? `${result.error}${typeof result.code === "number" ? ` (Twilio code: ${result.code})` : ""}` : t.smsError
                setNotificationError(details ? `${t.smsError} ${details}` : fallback)
              }).catch(() => setNotificationError(t.smsError)) }}>{t.confirm}<ArrowRight size={14}/></button></div>
            <div className="bottom-note">{guarantee === "hold" ? extra.cardHoldPolicy : guarantee === "interac" ? t.interacDesc : extra.cashFirst}</div>
          </>}
        </section>
        <aside className="summary-panel"><div className="summary-top"><h3>{t.estimate}</h3><span className="live-badge"><span className="live-dot"/>{t.local}</span></div><div className="summary-service"><span className="summary-service-icon">{service === "cargo" ? <BriefcaseBusiness size={17}/> : <ShoppingBasket size={18}/>}</span><span><strong>{t[service]}</strong><span>{t.vehicle}</span></span></div><div className="summary-line"><span>{service === "shop" ? t.storeLocation : t.pickup}</span><strong>{service === "shop" ? storeName || t.storeOptional : pickup || "—"}</strong></div><div className="summary-line"><span>{service === "shop" ? t.deliveryAddress : t.dropoff}</span><strong>{dropoff || "—"}</strong></div><div className="summary-line"><span>{t.date}</span><strong>{dateLabel} · {timeLabel}</strong></div><div className="price-total"><span>{t.total}</span><strong>${cashDue.toFixed(2)} <span className="cad">CAD</span></strong></div><div className="cash-note"><WalletCards size={15} style={{flex:"none"}}/><span><strong>{t.cash}</strong><br/>{t.cashDesc}</span></div></aside>
      </div> : <section className="confirmation-panel" hidden={admin}><div className="confirmation-head"><div style={{display:"flex",alignItems:"center",gap:13}}><span className="confirmed-icon"><BadgeCheck size={24}/></span><div><h2>{t.successTitle}</h2><p>{t.successSub}</p>{notificationError && <p className="form-error" role="alert">{notificationError}</p>}</div></div><span className="booking-id">{t.booking} #{activeBooking?.id.slice(0, 8).toUpperCase()}</span></div>
        <div className="tracker">{[t.requested,t.confirmed,t.progress,guarantee === "hold" ? t.completed : guarantee === "interac" ? t.interacCompleted : extra.completedCash].map((label,index) => <div key={label} className={`tracker-step${index <= status ? " done" : ""}`}><span className="tracker-dot">{index < status ? <Check size={13}/> : index + 1}</span>{label}</div>)}</div>
        <div className="confirm-details"><div className="detail-box"><span>{t.service}</span><strong>{t[service]}</strong></div><div className="detail-box"><span>{service === "shop" ? t.deliveryAddress : t.route}</span><strong>{service === "shop" ? dropoff : `${pickup} → ${dropoff}`}</strong></div><div className="detail-box"><span>{t.eta}</span><strong>{dateLabel} · {timeLabel}</strong></div></div>
        {customRequestDraft && <div className="custom-request-summary"><strong>{customRequestTypeLabel(customRequestDraft.requestType)}</strong><p>{customRequestDraft.details}</p><small>{customRequestDraft.contactName} · {customRequestDraft.contactPhone} · {customRequestDraft.contactMethod}</small></div>}
        {activeBooking?.driverPromoDiscount ? <div className="summary-line promo-discount-row"><span>{t.driverPromoDiscount}</span><strong>−{formatSettlementMoney(activeBooking.driverPromoDiscount, language)}</strong></div> : null}
        {status === 2 && activeBooking && <div className="fare-adjustments"><div className="tip-control"><span className="tip-control-label">{t.tip}</span><div className="tip-presets" role="group" aria-label={t.tip}>{[0, 5, 10, 15].map(rate => <button type="button" key={rate} className={activeBooking.tipRate === rate ? "active" : ""} aria-pressed={activeBooking.tipRate === rate} onClick={() => updateCustomerTip(rate)}>{rate}%</button>)}</div><label className={`fare-adjustment-field${![0, 5, 10, 15].includes(activeBooking.tipRate) ? " is-custom-active" : ""}`}><span>{t.customPercent}</span><span className="percent-input"><input aria-label={`${t.tip} ${t.customPercent}`} type="number" min="0" max="100" step="0.01" value={activeBooking.tipRate} onChange={event => updateCustomerTip(Number(event.target.value) || 0)}/><span>%</span></span></label><small className="tip-cash-note">{t.tipCashNote}</small></div></div>}
        <div className="confirm-amount"><span>{guarantee === "salon_cash" && activeBooking?.salonDepositConfirmed ? salonText.cashDueAfterDeposit : t.due}<br/><small>{language === "FR" ? "À payer à la fin du service" : language === "VI" ? "Thanh toán sau khi hoàn tất" : "Payable at service completion"}</small></span><strong>{service === "shop" ? formatSettlementMoney(customerFinalBillDue, language) : formatSettlementMoney(customerCashDue, language)}</strong></div>
        {guarantee === "salon_cash" && activeBooking && <section className="salon-confirmation-receipt" aria-label={salonText.salonTitle}>
          <div className="salon-deposit-heading"><MapPin size={16}/><strong>{salonText.salonTitle}</strong></div>
          <address>{salonDropoffSettings.address}<span>{salonText.walkNote}</span></address>
          <div className="salon-dropoff-meta"><span><small>{salonText.hours}</small><strong>{salonDropoffSettings.hours === "By appointment" ? salonText.byAppointment : salonDropoffSettings.hours}</strong></span>{salonDropoffSettings.contactPhone.trim() && <span><small>{salonText.contact}</small><a href={`tel:${salonDropoffSettings.contactPhone}`}>{salonDropoffSettings.contactPhone}</a></span>}</div>
          <div className="salon-receipt-amount"><span>{salonText.depositLabel}</span><strong>{formatSettlementMoney(activeBooking.salonDepositConfirmed ? activeBooking.salonDepositReceived ?? 0 : activeBooking.salonDepositAmount ?? 0, language)}</strong></div>
          {service === "shop" && <div className="salon-receipt-amount"><span>{salonText.itemBudgetLabel}</span><strong>{formatSettlementMoney(activeBooking.upfrontItemBudgetConfirmed ? activeBooking.upfrontItemBudgetReceived ?? 0 : 0, language)}</strong></div>}
          <div className="salon-receipt-status-line" role="status"><WalletCards size={15}/>{activeBooking.salonReceiptIssued ? salonText.receiptIssued : salonText.receiptPending}</div>
          {activeBooking.salonDepositConfirmed && <div className="salon-receipt-amount"><span>{salonText.cashDueAfterDeposit}</span><strong>{formatSettlementMoney(service === "shop" ? customerFinalBillDue : customerCashDue, language)}</strong></div>}
        </section>}
        {service === "shop" && activeBooking && <ItemAdvanceReceipt booking={activeBooking} language={language} actualItemTotal={activeBooking.actualItemTotal} serviceTotal={settlementServiceTotal} itemVariance={settlementVariance} finalDeliveryBill={finalDeliveryBill} cashDueAfterSalonDeposit={customerFinalBillDue} />}
        <div className="summary-line"><span>{t.guaranteeStatus}</span><strong>{guarantee === "hold" ? holdDetails ? t.holdPending : t.cash : guarantee === "interac" ? t.depositStatus : guarantee === "salon_cash" ? salonText.salonGuaranteeStatus : extra.cashFirst}{guarantee === "hold" && holdDetails ? ` · $${(holdDetails.amount / 100).toFixed(2)} CAD` : guarantee === "interac" ? ` · ${interacDeposit.toFixed(2)} CAD` : guarantee === "salon_cash" ? ` · ${formatSettlementMoney(activeBooking?.salonDepositAmount ?? effectiveSalonDeposit, language)}` : ""}</strong></div><div className={`status-note${cancelled ? " cancelled" : ""}`} role="status"><PackageCheck size={14}/>{cancelled ? t.cancelled : status >= 3 ? (guarantee === "hold" ? holdReleased ? t.completed : t.release : guarantee === "interac" ? t.interacCompleted : extra.completedCash) : (guarantee === "hold" ? t.release : guarantee === "interac" ? t.interacRelease : extra.cashFirst)}</div>
{cancelled && holdDetails && <div className="manual-capture-note"><p>{extra.manualCaptureNotice}</p><a href={holdDetails.dashboardUrl} target="_blank" rel="noopener noreferrer">Stripe Dashboard</a></div>}
        <div className="panel-actions"><button className="button-secondary" onClick={async () => { if (!await releaseAuthorizedHold()) return; setBooking(false); setActiveBooking(null); setStep(1); setStatus(0); setCancelled(false); setHoldDetails(null); setHoldReleased(false); setCustomRequestDraft(null); setSmsConsent(false); setNotificationError(null) }}>{t.reset}</button></div>
      </section>}

      <div className="bottom-note" hidden={admin}>{t.footer} · {t.vehicle}</div>
      {admin && <DriverDispatchView language={language} onLanguageChange={setLanguage} onBack={() => setAdmin(false)} salonDropoffSettings={salonDropoffSettings} onSalonDropoffSettingsChange={settings => { setSalonDropoffSettings(settings); saveSalonDropoffSettings(settings) }} fuelPrice={fuelPrice} onFuelPriceChange={value => { const next = Math.min(5, Math.max(0, Number(value.toFixed(2)))); setFuelPrice(next); window.localStorage.setItem(fuelPriceStorageKey, String(next)); window.dispatchEvent(new Event(fuelPriceUpdatedEvent)) }} onFuelPriceReset={() => { setFuelPrice(1.65); window.localStorage.setItem(fuelPriceStorageKey, "1.65"); window.dispatchEvent(new Event(fuelPriceUpdatedEvent)) }} />}
    </main>
    <CustomRequestModal open={customRequestOpen} language={language} initialPickup={pickup} initialDropoff={dropoff} initialDate={bookingDate} initialTime={timeSlot} labels={{ ...t, ...extra }} onClose={closeCustomRequest} onSubmit={submitCustomRequest} />
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>
}
