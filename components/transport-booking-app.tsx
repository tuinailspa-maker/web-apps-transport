"use client"

import { useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, BadgeCheck, BriefcaseBusiness, CalendarDays, CarFront, Check, CheckCircle2, Clock3, CreditCard, MapPin, PackageCheck, ShieldCheck, ShoppingBasket, Sparkles, Users, WalletCards } from "lucide-react"

type Language = "EN" | "FR" | "VI"
type Service = "ride" | "cargo" | "shop"
type T = { [key: string]: string }

const copy: Record<Language, T> = {
  EN: {
    navSub: "Montreal · Private transport", beta: "PHASE 1 · FRIENDS & FAMILY BETA", driver: "Driver / Admin View", customer: "Customer View",
    heroEyebrow: "YOUR CITY, YOUR WAY", heroTitle: "Montreal, made easy.", heroBody: "A little more room. A lot more personal. Private rides, mini moves, and thoughtful errands—all in one comfortable Carnival.", from: "Montreal", to: "Toronto", vehicle: "2026 Kia Carnival", servicesKicker: "THE RIGHT RIDE FOR THE MOMENT", servicesTitle: "What can we help with?", servicesHint: "Choose a service to get started",
    ride: "Private ride & airport", rideDesc: "Door-to-door rides, YUL pickup, and longer city-to-city trips.", cargo: "Mini moving & cargo", cargoDesc: "Luggage, boxes, and small moves in an enclosed, spacious cabin.", shop: "Personal shopper", shopDesc: "Costco, Asian markets, and everyday grocery runs, handled for you.", fromPrice: "From $35", quote: "Custom quote", shopFee: "From $25 + shop",
    stepOne: "Trip details", stepOneSub: "Where and when should we meet?", pickup: "Pickup location", dropoff: "Drop-off location", when: "Date & time", date: "Date", time: "Time slot", passenger: "Passengers", luggage: "Luggage pieces", itemDesc: "What are we moving?", boxes: "Estimated boxes / size", loading: "I need help loading or unloading", store: "Store name", list: "Shopping list", budget: "Estimated item budget (CAD)", notes: "Anything else we should know?", notesHint: "Child seat, fragile items, building access…", next: "Continue to payment", back: "Back", quick: "QUICK PICK",
    stepTwo: "Payment & guarantee", stepTwoSub: "Clear pricing, no surprises.", estimate: "Estimated service fee", local: "Local trip", cash: "Cash payment upon completion", cashDesc: "Pay your service fee in cash when your ride or service is complete.", guarantee: "Booking guarantee", cardHold: "Credit / debit card hold", interac: "Interac e-Transfer deposit", localHold: "$25 local · $75 Toronto", holdDesc: "Temporary authorization only—not charged upfront. Automatically released after cash payment.", noShow: "Captured only for late cancellation or no-show.", interacDesc: "For shopping, send your item budget upfront; for Toronto trips, a trip deposit. Remaining service balance paid in cash.", total: "Estimated cash due", confirm: "Confirm booking", paymentNote: "No card details are collected in this demo.",
    successTitle: "You’re on the list.", successSub: "We’ll confirm your trip shortly. Here’s your booking overview.", requested: "Requested", confirmed: "Confirmed", progress: "In progress", completed: "Done · hold released", booking: "BOOKING ID", due: "Cash due", guaranteeStatus: "Guarantee", holdPending: "Card hold pending", depositStatus: "Deposit selected", release: "Release hold on completion", active: "Awaiting confirmation",
    adminTitle: "Driver desk", adminCount: "1 booking · Today", adminRide: "Downtown Montreal → YUL Airport", adminMeta: "10:30 AM · Private ride · 2 passengers", start: "Start trip / shopping", received: "Cash received · release hold", cancel: "Late cancel / no-show", cancelled: "Cancelled · late cancellation / no-show", depositDue: "Interac deposit due", interacUnavailable: "Available for shopping or Montreal ↔ Toronto bookings.", interacRelease: "Interac deposit recorded · service balance due in cash", interacCompleted: "Done · cash balance paid", interacReceived: "Cash received · close booking", interacCompletedToast: "Cash received · booking completed", startedToast: "Trip marked in progress", releasedToast: "Cash received · card hold released", cancelToast: "Booking marked late cancel / no-show", completedToast: "Trip completed and hold released", reset: "Book another service", service: "SERVICE", route: "ROUTE", eta: "WHEN", footer: "Independent local service · Montréal, Québec", 
  },
  FR: {
    navSub: "Montréal · Transport privé", beta: "PHASE 1 · BÊTA AMIS ET FAMILLE", driver: "Vue chauffeur / admin", customer: "Vue client",
    heroEyebrow: "VOTRE VILLE, À VOTRE FAÇON", heroTitle: "Montréal, tout simplement.", heroBody: "Un peu plus d’espace. Beaucoup plus attentionné. Trajets privés, petits déménagements et courses, dans un Carnival tout confort.", from: "Montréal", to: "Toronto", vehicle: "Kia Carnival 2026", servicesKicker: "LE BON SERVICE, AU BON MOMENT", servicesTitle: "Comment peut-on vous aider?", servicesHint: "Choisissez un service pour commencer",
    ride: "Trajet privé et aéroport", rideDesc: "Transport porte-à-porte, YUL et trajets entre les villes.", cargo: "Petit déménagement et livraison", cargoDesc: "Bagages, boîtes et petits déménagements dans une cabine spacieuse.", shop: "Magasinage personnel", shopDesc: "Costco, épiceries asiatiques et courses du quotidien, pour vous.", fromPrice: "Dès 35 $", quote: "Sur mesure", shopFee: "Dès 25 $ + achats",
    stepOne: "Détails du trajet", stepOneSub: "Où et quand se retrouve-t-on?", pickup: "Lieu de prise en charge", dropoff: "Lieu de dépôt", when: "Date et heure", date: "Date", time: "Plage horaire", passenger: "Passagers", luggage: "Nombre de bagages", itemDesc: "Que faut-il transporter?", boxes: "Boîtes / volume estimé", loading: "J’ai besoin d’aide pour charger ou décharger", store: "Nom du magasin", list: "Liste d’achats", budget: "Budget estimé pour les articles (CAD)", notes: "Autre chose à savoir?", notesHint: "Siège d’enfant, objets fragiles, accès à l’immeuble…", next: "Continuer au paiement", back: "Retour", quick: "CHOIX RAPIDE",
    stepTwo: "Paiement et garantie", stepTwoSub: "Des tarifs clairs, sans surprise.", estimate: "Frais de service estimés", local: "Trajet local", cash: "Paiement comptant à la fin", cashDesc: "Payez les frais de service en argent comptant à la fin du trajet ou du service.", guarantee: "Garantie de réservation", cardHold: "Autorisation de carte / Dépôt Interac", interac: "Dépôt Interac", localHold: "25 $ local · 75 $ Toronto", holdDesc: "Autorisation temporaire seulement — aucun débit à l’avance. Libérée automatiquement après le paiement comptant.", noShow: "Débitée seulement en cas d’annulation tardive ou d’absence.", interacDesc: "Pour le magasinage, versez le budget des articles à l’avance; pour Toronto, un dépôt de voyage. Le solde du service est payé comptant.", total: "Total comptant estimé", confirm: "Confirmer la réservation", paymentNote: "Aucun renseignement de carte n’est recueilli dans cette démo.",
    successTitle: "Votre demande est envoyée.", successSub: "Nous confirmerons votre trajet sous peu. Voici le récapitulatif.", requested: "Demandé", confirmed: "Confirmé", progress: "En cours", completed: "Terminé · autorisation libérée", booking: "RÉSERVATION", due: "Montant comptant", guaranteeStatus: "Garantie", holdPending: "Autorisation en attente", depositStatus: "Dépôt sélectionné", release: "Libération à la fin du service", active: "En attente de confirmation",
    adminTitle: "Tableau du chauffeur", adminCount: "1 réservation · Aujourd’hui", adminRide: "Centre-ville de Montréal → Aéroport YUL", adminMeta: "10 h 30 · Trajet privé · 2 passagers", start: "Commencer le trajet / magasinage", received: "Comptant reçu · libérer l’autorisation", cancel: "Annulation tardive / absence", cancelled: "Annulée · annulation tardive / absence", depositDue: "Dépôt Interac à verser", interacUnavailable: "Offert pour le magasinage ou les trajets Montréal ↔ Toronto.", interacRelease: "Dépôt Interac noté · solde du service payable comptant", interacCompleted: "Terminé · solde comptant payé", interacReceived: "Comptant reçu · fermer la réservation", interacCompletedToast: "Paiement reçu · réservation terminée", startedToast: "Trajet marqué en cours", releasedToast: "Paiement reçu · autorisation libérée", cancelToast: "Réservation marquée annulée / absence", completedToast: "Trajet terminé et autorisation libérée", reset: "Réserver un autre service", service: "SERVICE", route: "TRAJET", eta: "QUAND", footer: "Service local indépendant · Montréal, Québec",
  },
  VI: {
    navSub: "Montreal · Dịch vụ đưa đón riêng", beta: "GIAI ĐOẠN 1 · BETA BẠN BÈ & GIA ĐÌNH", driver: "Chế độ tài xế / quản trị", customer: "Chế độ khách hàng",
    heroEyebrow: "THÀNH PHỐ CỦA BẠN, THEO CÁCH CỦA BẠN", heroTitle: "Montreal, thật dễ dàng.", heroBody: "Rộng rãi hơn một chút. Chu đáo hơn rất nhiều. Đi xe riêng, chuyển đồ nhỏ và mua sắm tiện lợi trong chiếc Carnival thoải mái.", from: "Montreal", to: "Toronto", vehicle: "Kia Carnival 2026", servicesKicker: "DỊCH VỤ PHÙ HỢP CHO BẠN", servicesTitle: "Chúng tôi có thể giúp gì?", servicesHint: "Chọn dịch vụ để bắt đầu",
    ride: "Xe riêng & đưa đón sân bay", rideDesc: "Đưa đón tận nơi, đón tại YUL và đi liên tỉnh.", cargo: "Chuyển đồ nhỏ & giao hàng", cargoDesc: "Hành lý, thùng đồ và chuyển nhà nhỏ với khoang xe rộng rãi.", shop: "Mua sắm hộ cá nhân", shopDesc: "Costco, chợ châu Á và mua nhu yếu phẩm hằng ngày.", fromPrice: "Từ $35", quote: "Báo giá riêng", shopFee: "Từ $25 + mua hàng",
    stepOne: "Chi tiết chuyến đi", stepOneSub: "Đón ở đâu và khi nào?", pickup: "Địa điểm đón", dropoff: "Điểm đến", when: "Ngày và giờ", date: "Ngày", time: "Khung giờ", passenger: "Số hành khách", luggage: "Số kiện hành lý", itemDesc: "Bạn cần chuyển món gì?", boxes: "Số thùng / kích cỡ ước tính", loading: "Tôi cần hỗ trợ bốc hoặc dỡ đồ", store: "Tên cửa hàng", list: "Danh sách mua sắm", budget: "Ngân sách mua hàng ước tính (CAD)", notes: "Bạn có lưu ý nào khác không?", notesHint: "Ghế trẻ em, đồ dễ vỡ, hướng dẫn vào nhà…", next: "Tiếp tục thanh toán", back: "Quay lại", quick: "CHỌN NHANH",
    stepTwo: "Thanh toán & đảm bảo", stepTwoSub: "Giá rõ ràng, không phát sinh bất ngờ.", estimate: "Phí dịch vụ ước tính", local: "Chuyến nội thành", cash: "Thanh toán tiền mặt sau khi hoàn tất", cashDesc: "Thanh toán phí dịch vụ bằng tiền mặt khi chuyến đi hoặc dịch vụ kết thúc.", guarantee: "Đảm bảo đặt lịch", cardHold: "Giữ thẻ tín dụng / ghi nợ", interac: "Đặt cọc Interac e-Transfer", localHold: "$25 nội thành · $75 Toronto", holdDesc: "Chỉ tạm giữ, không trừ tiền trước. Tự động hoàn lại sau khi thanh toán tiền mặt.", noShow: "Chỉ thu phí khi hủy muộn hoặc không đến.", interacDesc: "Mua sắm: chuyển trước ngân sách hàng hóa; chuyến Toronto: đặt cọc chuyến đi. Phần phí dịch vụ còn lại trả bằng tiền mặt.", total: "Tiền mặt cần trả ước tính", confirm: "Xác nhận đặt lịch", paymentNote: "Bản demo này không thu thập thông tin thẻ.",
    successTitle: "Đã gửi yêu cầu.", successSub: "Chúng tôi sẽ sớm xác nhận chuyến đi. Đây là thông tin đặt lịch.", requested: "Đã yêu cầu", confirmed: "Đã xác nhận", progress: "Đang thực hiện", completed: "Hoàn tất · đã trả giữ thẻ", booking: "MÃ ĐẶT LỊCH", due: "Tiền mặt cần trả", guaranteeStatus: "Đảm bảo", holdPending: "Đang giữ thẻ", depositStatus: "Đã chọn đặt cọc", release: "Hoàn giữ thẻ khi hoàn tất", active: "Đang chờ xác nhận",
    adminTitle: "Bảng điều khiển tài xế", adminCount: "1 lịch đặt · Hôm nay", adminRide: "Trung tâm Montreal → Sân bay YUL", adminMeta: "10:30 · Xe riêng · 2 hành khách", start: "Bắt đầu chuyến / mua sắm", received: "Đã nhận tiền · hoàn giữ thẻ", cancel: "Hủy muộn / khách vắng mặt", cancelled: "Đã hủy · hủy muộn / khách vắng mặt", depositDue: "Tiền đặt cọc Interac cần trả", interacUnavailable: "Dành cho mua sắm hoặc chuyến Montreal ↔ Toronto.", interacRelease: "Đã ghi nhận tiền cọc Interac · phần phí còn lại trả bằng tiền mặt", interacCompleted: "Hoàn tất · đã thanh toán số dư", interacReceived: "Đã nhận tiền mặt · kết thúc đặt lịch", interacCompletedToast: "Đã nhận tiền · đặt lịch hoàn tất", startedToast: "Chuyến đi đang được thực hiện", releasedToast: "Đã nhận tiền · hoàn giữ thẻ", cancelToast: "Đã đánh dấu hủy muộn / khách vắng mặt", completedToast: "Đã hoàn tất và hoàn giữ thẻ", reset: "Đặt dịch vụ khác", service: "DỊCH VỤ", route: "LỘ TRÌNH", eta: "THỜI GIAN", footer: "Dịch vụ địa phương độc lập · Montreal, Quebec",
  },
}

const services: { id: Service; icon: typeof CarFront; price: (t: T) => string }[] = [
  { id: "ride", icon: CarFront, price: t => t.fromPrice },
  { id: "cargo", icon: BriefcaseBusiness, price: t => t.quote },
  { id: "shop", icon: ShoppingBasket, price: t => t.shopFee },
]

function Field({ label, children, full = false }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <div className={`field${full ? " full" : ""}`}><label>{label}</label>{children}</div>
}

export default function TransportBookingApp() {
  const [language, setLanguage] = useState<Language>("EN")
  const [service, setService] = useState<Service>("ride")
  const [step, setStep] = useState(1)
  const [admin, setAdmin] = useState(false)
  const [booking, setBooking] = useState(false)
  const [status, setStatus] = useState(0)
  const [guarantee, setGuarantee] = useState("hold")
  const [helpLoading, setHelpLoading] = useState(false)
  const [budget, setBudget] = useState(120)
  const [bookingDate, setBookingDate] = useState("2026-12-18")
  const [timeSlot, setTimeSlot] = useState("10:30")
  const [passengers, setPassengers] = useState(2)
  const [luggage, setLuggage] = useState(2)
  const [cancelled, setCancelled] = useState(false)
  const [toast, setToast] = useState("")
  const [pickup, setPickup] = useState("Downtown Montreal")
  const [dropoff, setDropoff] = useState("YUL Airport")
  const t = copy[language]
  const fee = useMemo(() => service === "ride" ? (dropoff.toLowerCase().includes("toronto") ? 185 : 48) : service === "cargo" ? 72 : 32, [service, dropoff])
  const isToronto = dropoff.toLowerCase().includes("toronto") || pickup.toLowerCase().includes("toronto")
  const interacEligible = service === "shop" || isToronto
  const interacDeposit = guarantee === "interac" && interacEligible ? service === "shop" ? budget : 75 : 0
  const holdAmount = isToronto ? 75 : 25
  const cashDue = fee + (service === "shop" ? budget : 0) - interacDeposit
  const dateLabel = new Intl.DateTimeFormat(language === "FR" ? "fr-CA" : language === "VI" ? "vi-VN" : "en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${bookingDate}T00:00:00Z`))
  const timeLabel = language === "FR" ? ({ "08:00": "8 h", "10:30": "10 h 30", "13:00": "13 h", "16:00": "16 h" }[timeSlot] ?? timeSlot) : language === "VI" ? ({ "08:00": "08:00", "10:30": "10:30", "13:00": "13:00", "16:00": "16:00" }[timeSlot] ?? timeSlot) : ({ "08:00": "8:00 AM", "10:30": "10:30 AM", "13:00": "1:00 PM", "16:00": "4:00 PM" }[timeSlot] ?? timeSlot)

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2800) }
  const setLocation = (value: string, target: "pickup" | "dropoff") => {
    const nextPickup = target === "pickup" ? value : pickup
    const nextDropoff = target === "dropoff" ? value : dropoff
    const nextIsToronto = nextPickup.toLowerCase().includes("toronto") || nextDropoff.toLowerCase().includes("toronto")
    if (guarantee === "interac" && service !== "shop" && !nextIsToronto) setGuarantee("hold")
    if (target === "pickup") setPickup(value)
    else setDropoff(value)
  }
  const quickLocations = ["Downtown Montreal", "YUL Airport", "Costco", "Toronto"]

  return <div className="app-shell">
    <header className="topbar"><div className="topbar-inner">
      <div className="brand"><div className="brand-mark"><CarFront size={21}/></div><div><div className="brand-name">youber</div><div className="brand-sub">{t.navSub}</div></div><span className="beta-pill">{t.beta}</span></div>
      <div className="top-actions"><div className="lang-switch" aria-label="Choose language">{(["EN", "FR", "VI"] as Language[]).map(lang => <button key={lang} className={`lang-button${language === lang ? " active" : ""}`} onClick={() => setLanguage(lang)} aria-pressed={language === lang}>{lang}</button>)}</div><button className="role-button" onClick={() => setAdmin(!admin)}><Users size={15}/><span>{admin ? t.customer : t.driver}</span></button></div>
    </div></header>
    <main>
      <section className="hero"><div className="hero-image" role="img" aria-label="Kia Carnival parked on a Montreal street"/><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/>{t.heroEyebrow}</div><h1>{t.heroTitle}</h1><p>{t.heroBody}</p><div className="hero-foot"><span className="hero-chip"><MapPin size={13}/>{t.from} ↔ {t.to}</span><span className="hero-chip"><CarFront size={14}/>{t.vehicle}</span></div></div></section>

      <div className="section-head"><div><div className="section-kicker">{t.servicesKicker}</div><h2 className="section-title">{t.servicesTitle}</h2></div><div className="section-caption">{t.servicesHint}</div></div>
      <section className="services-grid" aria-label={t.servicesTitle}>{services.map(({ id, icon: Icon, price }) => <button key={id} className={`service-card${service === id ? " selected" : ""}`} onClick={() => { setService(id); setStep(1); if (id !== "shop" && !isToronto) setGuarantee("hold") }} aria-pressed={service === id}><div className="service-card-top"><span className="service-icon"><Icon size={20}/></span>{service === id && <CheckCircle2 size={17} className="service-check"/>}</div><div><h3>{t[id]}</h3><p>{t[`${id}Desc`]}</p></div><div className="card-meta"><span>{id === "ride" ? "YUL · MTL ↔ TOR" : id === "cargo" ? "ENCLOSED · FLEXIBLE" : "COSTCO · LOCAL STORES"}</span><strong>{price(t)}</strong></div></button>)}</section>

      {!booking ? <div className="booking-layout">
        <section className="form-panel">
          <div className="step-header"><div className="step-title"><div className="step-number">{step}</div><div><h2>{step === 1 ? t.stepOne : t.stepTwo}</h2><p>{step === 1 ? t.stepOneSub : t.stepTwoSub}</p></div></div><div className="step-dots"><span className={`step-dot${step >= 1 ? " active" : ""}`}/><span className={`step-dot${step >= 2 ? " active" : ""}`}/></div></div>
          {step === 1 ? <>
            <div className="field-grid">
              <Field label={t.pickup}><div className="input-wrap"><MapPin size={15}/><input aria-label={t.pickup} value={pickup} onChange={e => setLocation(e.target.value, "pickup")} placeholder={t.pickup}/></div><div className="quick-chips">{quickLocations.slice(0, 3).map(location => <button type="button" className="quick-chip" key={location} onClick={() => setLocation(location, "pickup")}>{location}</button>)}</div></Field>
              <Field label={t.dropoff}><div className="input-wrap"><MapPin size={15}/><input aria-label={t.dropoff} value={dropoff} onChange={e => setLocation(e.target.value, "dropoff")} placeholder={t.dropoff}/></div><div className="quick-chips">{quickLocations.slice(1).map(location => <button type="button" className="quick-chip" key={location} onClick={() => setLocation(location, "dropoff")}>{location}</button>)}</div></Field>
              <Field label={t.date}><div className="input-wrap"><CalendarDays size={15}/><input aria-label={t.date} type="date" value={bookingDate} onChange={e => setBookingDate(e.target.value)}/></div></Field>
              <Field label={t.time}><div className="input-wrap"><Clock3 size={15}/><select aria-label={t.time} value={timeSlot} onChange={e => setTimeSlot(e.target.value)}><option value="08:00">8:00 AM</option><option value="10:30">10:30 AM</option><option value="13:00">1:00 PM</option><option value="16:00">4:00 PM</option></select></div></Field>
              {service === "ride" && <><Field label={t.passenger}><select aria-label={t.passenger} value={passengers} onChange={e => setPassengers(Number(e.target.value))}>{[1,2,3,4,5,6,7].map(n => <option key={n} value={n}>{n}</option>)}</select></Field><Field label={t.luggage}><select aria-label={t.luggage} value={luggage} onChange={e => setLuggage(Number(e.target.value))}>{[0,1,2,3,4,5,6,7].map(n => <option key={n} value={n}>{n}</option>)}</select></Field></>}
              {service === "cargo" && <><Field label={t.itemDesc}><input aria-label={t.itemDesc} placeholder={language === "FR" ? "Ex. canapé, boîtes…" : language === "VI" ? "VD: sofa, thùng đồ…" : "e.g. sofa, moving boxes…"}/></Field><Field label={t.boxes}><select aria-label={t.boxes} defaultValue="few"><option value="few">1–5</option><option value="some">6–10</option><option value="large">Large item</option></select></Field><div className="field full"><label className="switch-row"><span className="switch-copy"><strong>{t.loading}</strong><span>{language === "FR" ? "Nous confirmerons la disponibilité." : language === "VI" ? "Chúng tôi sẽ xác nhận khả năng hỗ trợ." : "We’ll confirm availability with you."}</span></span><input type="checkbox" className="switch" checked={helpLoading} onChange={e => setHelpLoading(e.target.checked)} aria-label={t.loading}/></label></div></>}
              {service === "shop" && <><Field label={t.store}><input aria-label={t.store} placeholder="Costco, Marché Fu Tai…"/></Field><Field label={t.budget}><input id="budget" aria-label={t.budget} type="number" min="0" value={budget} onChange={e => setBudget(Math.max(0, Number(e.target.value) || 0))}/></Field><Field label={t.list} full><textarea aria-label={t.list} placeholder={language === "FR" ? "Ajoutez des articles, quantités ou préférences…" : language === "VI" ? "Ghi mặt hàng, số lượng hoặc yêu cầu…" : "Add items, quantities, or preferences…"}/></Field></>}
              <Field label={t.notes} full><textarea aria-label={t.notes} placeholder={t.notesHint}/></Field>
            </div>
            <div className="panel-actions"><span/><button className="button-primary" onClick={() => setStep(2)}>{t.next}<ArrowRight size={15}/></button></div>
          </> : <>
            <div className="guarantee-title"><ShieldCheck size={17}/>{t.guarantee}</div>
            <div className="guarantee-options">
              <label className={`guarantee-card${guarantee === "hold" ? " selected" : ""}`}><input type="radio" name="guarantee" value="hold" checked={guarantee === "hold"} onChange={() => setGuarantee("hold")}/><span><strong>{language === "FR" ? "Autorisation de carte" : language === "VI" ? "Giữ thẻ tín dụng / ghi nợ" : t.cardHold}</strong><span>{t.localHold}. {t.holdDesc} {t.noShow}</span></span></label>
              <label className={`guarantee-card${guarantee === "interac" ? " selected" : ""}`}><input type="radio" name="guarantee" value="interac" checked={guarantee === "interac"} onChange={() => setGuarantee("interac")} disabled={!interacEligible}/><span><strong>{t.interac}</strong><span>{t.interacDesc}</span>{!interacEligible && <span className="option-hint">{t.interacUnavailable}</span>}</span></label>
            </div>
            <div className="form-divider"/>
            <div className="summary-line"><span>{t.estimate}</span><strong>${fee.toFixed(2)} CAD</strong></div>
            {service === "shop" && <div className="summary-line"><span>{language === "FR" ? "Budget articles (estimé)" : language === "VI" ? "Ngân sách hàng hóa" : "Item budget (estimated)"}</span><strong>${budget.toFixed(2)} CAD</strong></div>}{guarantee === "interac" && interacDeposit > 0 && <div className="summary-line"><span>{t.depositDue}</span><strong>${interacDeposit.toFixed(2)} CAD</strong></div>}
            <div className="hold-note"><CreditCard size={15} style={{flex:"none",marginTop:1}}/><span><strong>{t.cash}</strong><br/>{t.cashDesc} {guarantee === "hold" ? t.holdDesc : t.interacDesc}</span></div>
            <div className="panel-actions"><button className="button-secondary" onClick={() => setStep(1)}><ArrowLeft size={14}/>{t.back}</button><button className="button-primary" onClick={() => { setBooking(true); setStatus(0) }}>{t.confirm}<ArrowRight size={14}/></button></div>
            <div className="bottom-note">{t.paymentNote}</div>
          </>}
        </section>
        <aside className="summary-panel"><div className="summary-top"><h3>{t.estimate}</h3><span className="live-badge"><span className="live-dot"/>{t.local}</span></div><div className="summary-service"><span className="summary-service-icon">{service === "ride" ? <CarFront size={18}/> : service === "cargo" ? <BriefcaseBusiness size={17}/> : <ShoppingBasket size={18}/>}</span><span><strong>{t[service]}</strong><span>{t.vehicle}</span></span></div><div className="summary-line"><span>{t.pickup}</span><strong>{pickup || "—"}</strong></div><div className="summary-line"><span>{t.dropoff}</span><strong>{dropoff || "—"}</strong></div><div className="summary-line"><span>{t.date}</span><strong>{dateLabel} · {timeLabel}</strong></div><div className="price-total"><span>{t.total}</span><strong>${cashDue.toFixed(2)} <span className="cad">CAD</span></strong></div><div className="cash-note"><WalletCards size={15} style={{flex:"none"}}/><span><strong>{t.cash}</strong><br/>{t.cashDesc}</span></div></aside>
      </div> : <section className="confirmation-panel"><div className="confirmation-head"><div style={{display:"flex",alignItems:"center",gap:13}}><span className="confirmed-icon"><BadgeCheck size={24}/></span><div><h2>{t.successTitle}</h2><p>{t.successSub}</p></div></div><span className="booking-id">{t.booking} #MC-2026</span></div>
        <div className="tracker">{[t.requested,t.confirmed,t.progress,guarantee === "hold" ? t.completed : t.interacCompleted].map((label,index) => <div key={label} className={`tracker-step${index <= status ? " done" : ""}`}><span className="tracker-dot">{index < status ? <Check size={13}/> : index + 1}</span>{label}</div>)}</div>
        <div className="confirm-details"><div className="detail-box"><span>{t.service}</span><strong>{t[service]}</strong></div><div className="detail-box"><span>{t.route}</span><strong>{pickup} → {dropoff}</strong></div><div className="detail-box"><span>{t.eta}</span><strong>{dateLabel} · {timeLabel}</strong></div></div>
        <div className="confirm-amount"><span>{t.due}<br/><small>{language === "FR" ? "À payer à la fin du service" : language === "VI" ? "Thanh toán sau khi hoàn tất" : "Payable at service completion"}</small></span><strong>${cashDue.toFixed(2)} CAD</strong></div>
        <div className="summary-line"><span>{t.guaranteeStatus}</span><strong>{guarantee === "hold" ? t.holdPending : t.depositStatus} · {guarantee === "hold" ? `$${holdAmount} CAD` : "Interac"}</strong></div><div className={`status-note${cancelled ? " cancelled" : ""}`} role="status"><PackageCheck size={14}/>{cancelled ? t.cancelled : status >= 3 ? (guarantee === "hold" ? t.completed : t.interacCompleted) : (guarantee === "hold" ? t.release : t.interacRelease)}</div>
        <div className="panel-actions"><button className="button-secondary" onClick={() => {setBooking(false);setStep(1);setStatus(0);setCancelled(false)}}>{t.reset}</button><button className="button-primary" onClick={() => { setStatus(Math.min(3,status+1)); if(status>=2)notify(guarantee === "hold" ? t.completedToast : t.interacCompletedToast) }}>{status < 3 ? t.confirmed : guarantee === "hold" ? t.completed : t.interacCompleted}<ArrowRight size={14}/></button></div>
      </section>}

      {admin && <section className="admin-panel"><div className="admin-head"><h2>{t.adminTitle}</h2><span>{t.adminCount}</span></div><div className="admin-booking"><div><strong>{pickup} → {dropoff}</strong><p>{dateLabel} · {timeLabel} · {service === "ride" ? `${passengers} ${t.passenger.toLowerCase()} · ${luggage} ${t.luggage.toLowerCase()}` : t[service]} · #MC-2026</p><span className={`admin-status${cancelled ? " cancelled" : ""}`} role="status">{cancelled ? t.cancelled : [t.requested,t.confirmed,t.progress,guarantee === "hold" ? t.completed : t.interacCompleted][status]}</span></div><div className="admin-actions"><button onClick={() => {setCancelled(false);setStatus(Math.max(status,2));notify(t.startedToast)}}>{t.start}</button><button className="success-action" onClick={() => {setCancelled(false);setStatus(3);notify(guarantee === "hold" ? t.releasedToast : t.interacCompletedToast)}}>{guarantee === "hold" ? t.received : t.interacReceived}</button><button onClick={() => {setCancelled(true);notify(t.cancelToast)}}>{t.cancel}</button></div></div></section>}
      <div className="bottom-note">{t.footer} · {t.vehicle}</div>
    </main>
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>
}
