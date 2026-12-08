"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Languages, LockKeyhole, MapPinned, ReceiptText, Settings2, Users, X } from "lucide-react"

type Language = "EN" | "FR" | "VI"
type Props = {
  language: Language
  onLanguageChange: (language: Language) => void
  onLock: () => void
  onCustomerView: () => void
  onTrafficClick: () => void
  onMobileOpenChange: (isOpen: boolean) => void
  isMobileViewport: boolean
}

const COPY = {
  EN: { route: "Route & Stops", schedule: "Day Schedule & Assistant", traffic: "Traffic & Reroute", billing: "Billing & Settlement", controls: "Quick Controls", settings: "Operations settings", lock: "Lock dispatch", customer: "Customer view", menu: "Open dispatch menu", close: "Close dispatch menu", collapse: "Collapse sidebar", expand: "Expand sidebar", dispatch: "Dispatch" },
  FR: { route: "Itinéraire et arrêts", schedule: "Horaire et adjoint", traffic: "Circulation et détour", billing: "Facturation et règlement", controls: "Commandes rapides", settings: "Paramètres opérationnels", lock: "Verrouiller", customer: "Vue client", menu: "Ouvrir le menu", close: "Fermer le menu", collapse: "Réduire le menu", expand: "Développer le menu", dispatch: "Répartition" },
  VI: { route: "Lộ trình & điểm dừng", schedule: "Lịch ngày & trợ lý", traffic: "Kẹt xe & đổi tuyến", billing: "Thanh toán & quyết toán", controls: "Điều khiển nhanh", settings: "Cài đặt vận hành", lock: "Khóa điều phối", customer: "Giao diện khách hàng", menu: "Mở menu điều phối", close: "Đóng menu điều phối", collapse: "Thu gọn thanh bên", expand: "Mở rộng thanh bên", dispatch: "Điều phối" },
} satisfies Record<Language, Record<string, string>>

const SIDEBAR_STATE_KEY = "youber-dispatch-sidebar-collapsed-v1"

export function DriverDispatchSidebar({ language, onLanguageChange, onLock, onCustomerView, onTrafficClick, onMobileOpenChange, isMobileViewport }: Props) {
  const t = COPY[language]
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [settingsReady, setSettingsReady] = useState(false)

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(SIDEBAR_STATE_KEY) === "true")
    setSettingsReady(true)
  }, [])

  useEffect(() => {
    if (settingsReady) window.localStorage.setItem(SIDEBAR_STATE_KEY, String(collapsed))
  }, [collapsed, settingsReady])

  const toggle = () => {
    if (isMobileViewport) {
      const nextOpen = !mobileOpen
      setMobileOpen(nextOpen)
      onMobileOpenChange(nextOpen)
    } else setCollapsed(value => !value)
  }

  const navLinks = [
    { href: "#route-stops", label: t.route, icon: MapPinned },
    { href: "#day-schedule", label: t.schedule, icon: CalendarDays },
    { href: "#traffic-reroute", label: t.traffic, icon: AlertTriangle },
    { href: "#billing-settlement", label: t.billing, icon: ReceiptText },
    { href: "#dispatch-settings", label: t.settings, icon: Settings2 },
  ]

  return <>
    <button type="button" className="dispatch-mobile-menu-button" aria-label={mobileOpen ? t.close : t.menu} aria-expanded={mobileOpen} onClick={toggle}>
      {mobileOpen ? <X size={18}/> : <Users size={18}/>}<span>{t.dispatch}</span>
    </button>
    {mobileOpen && <button type="button" className="dispatch-sidebar-backdrop" aria-label={t.close} onClick={() => { setMobileOpen(false); onMobileOpenChange(false) }}/>}
    <aside className={`dispatch-sidebar${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`} aria-label={t.dispatch} aria-hidden={isMobileViewport && !mobileOpen} inert={isMobileViewport && !mobileOpen}>
      <div className="dispatch-sidebar-heading">
        <span className="dispatch-sidebar-mark"><MapPinned size={17}/></span>
        {!collapsed && <strong>{t.dispatch}</strong>}
        <button type="button" className="dispatch-sidebar-toggle" aria-label={collapsed ? t.expand : t.collapse} onClick={toggle}>
          {collapsed ? <ChevronRight size={17}/> : <ChevronLeft size={17}/>}
        </button>
      </div>
      <nav className="dispatch-sidebar-nav" aria-label={t.dispatch}>
        {navLinks.map(({ href, label, icon: Icon }) => <a key={href} href={href} title={collapsed ? label : undefined} onClick={() => { if (href === "#traffic-reroute") onTrafficClick(); setMobileOpen(false); onMobileOpenChange(false) }}><Icon size={17}/><span>{label}</span></a>)}
      </nav>
      <div className="dispatch-sidebar-controls">
        {!collapsed && <span className="dispatch-sidebar-label"><Languages size={14}/>{t.controls}</span>}
        <div className="dispatch-sidebar-languages" role="group" aria-label="Choose language">{(["EN", "FR", "VI"] as Language[]).map(lang => <button key={lang} type="button" className={language === lang ? "active" : ""} aria-pressed={language === lang} onClick={() => onLanguageChange(lang)}>{lang}</button>)}</div>
        <button type="button" className="dispatch-sidebar-action" title={collapsed ? t.lock : undefined} onClick={onLock}><LockKeyhole size={16}/><span>{t.lock}</span></button>
        <button type="button" className="dispatch-sidebar-action" title={collapsed ? t.customer : undefined} onClick={onCustomerView}><Users size={16}/><span>{t.customer}</span></button>
      </div>
    </aside>
  </>
}
