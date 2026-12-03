"use client"

import { useState } from "react"
import { Crosshair, MapPin, Minus, Plus } from "lucide-react"

type BookingMapProps = {
  pickup: string
  dropoff: string
  language: "EN" | "FR" | "VI"
  labels: { airport: string; downtown: string; costco: string; toronto: string; pickup: string; destination: string; recenter: string }
}

export function BookingMap({ pickup, dropoff, language, labels }: BookingMapProps) {
  const [zoom, setZoom] = useState(1)
  const toronto = `${pickup} ${dropoff}`.toLowerCase().includes("toronto")
  const start = toronto ? { x: 155, y: 337 } : { x: 494, y: 304 }
  const end = toronto ? { x: 744, y: 251 } : { x: 230, y: 423 }
  const route = toronto
    ? "M 155 337 C 240 354, 291 369, 365 345 S 505 300, 585 278 S 680 270, 744 251"
    : `M ${start.x} ${start.y} C 423 275, 367 365, ${end.x} ${end.y}`
  const city = toronto ? "TORONTO" : "MONTRÉAL"
  const locationLabels = language === "FR"
    ? { oldPort: "VIEUX-PORT", downtown: "CENTRE-VILLE", airport: "AÉROPORT YUL", market: "MARCHÉ CENTRAL", mount: "MONT-ROYAL" }
    : language === "VI"
      ? { oldPort: "CẢNG CŨ", downtown: "TRUNG TÂM", airport: "SÂN BAY YUL", market: "CHỢ CENTRAL", mount: "MONT-ROYAL" }
      : { oldPort: "OLD PORT", downtown: "DOWNTOWN", airport: "YUL AIRPORT", market: "MARCHÉ CENTRAL", mount: "MOUNT ROYAL" }

  return <section className="map-stage" aria-label={`${labels.pickup}: ${pickup}; ${labels.destination}: ${dropoff}`}>
    <svg className="map-canvas" viewBox="0 0 900 600" preserveAspectRatio="none" role="img" aria-label={`${city} street map showing route from ${pickup} to ${dropoff}`}>
      <defs>
        <pattern id="street-grid" width="116" height="92" patternUnits="userSpaceOnUse" patternTransform="rotate(-13)">
          <path d="M 0 12 H 116 M 0 35 H 116 M 0 58 H 116 M 0 81 H 116 M 18 0 V 92 M 53 0 V 92 M 88 0 V 92" fill="none" stroke="#fff" strokeWidth="5" />
          <path d="M 0 23 H 116 M 0 70 H 116 M 35 0 V 92 M 72 0 V 92" fill="none" stroke="#77858a" strokeWidth="1.5" />
        </pattern>
        <pattern id="park-grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12 12 0" stroke="#77858a" strokeWidth="1" /></pattern>
        <filter id="pin-shadow" x="-80%" y="-80%" width="260%" height="260%"><feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#172b34" floodOpacity=".2" /></filter>
      </defs>
      <rect width="900" height="600" fill="#f2f5f3" />
      <rect width="900" height="600" fill="url(#street-grid)" />
      <path d="M0 467 C130 430 212 474 320 442 S520 394 633 431 S801 472 900 427 V600 H0Z" fill="#f2f5f3" />
      <path d="M0 467 C130 430 212 474 320 442 S520 394 633 431 S801 472 900 427" fill="none" stroke="#77858a" strokeWidth="5" />
      <path d="M58 83 281 128 322 243 166 261Z" fill="url(#park-grid)" stroke="#77858a" strokeWidth="2" />
      <path d="M621 83 847 117 827 206 656 191Z" fill="url(#park-grid)" stroke="#77858a" strokeWidth="2" />
      <path d="M129 390 254 373 292 452 164 470Z" fill="#f2f5f3" stroke="#77858a" strokeWidth="2" />
      <g transform={`translate(${450 * (1 - zoom)} ${300 * (1 - zoom)}) scale(${zoom})`} className="map-detail">
        <path d="M110 135 C210 172 252 208 324 216 S440 177 518 208 S650 237 784 208" fill="none" stroke="#77858a" strokeWidth="13" />
        <path d="M110 135 C210 172 252 208 324 216 S440 177 518 208 S650 237 784 208" fill="none" stroke="#fff" strokeWidth="8" />
        <path d={route} className="route-line" />
        {!toronto && <>
          <g className="map-label"><rect x="551" y="275" width="110" height="29" rx="8"/><text x="606" y="294">{locationLabels.downtown}</text></g>
          <g className="map-label"><rect x="303" y="221" width="86" height="27" rx="8"/><text x="346" y="239">{locationLabels.mount}</text></g>
          <g className="map-label"><rect x="66" y="436" width="103" height="27" rx="8"/><text x="117" y="454">{locationLabels.airport}</text></g>
          <g className="map-label"><rect x="690" y="126" width="120" height="27" rx="8"/><text x="750" y="144">{locationLabels.market}</text></g>
          <g className="map-label"><rect x="716" y="407" width="94" height="27" rx="8"/><text x="763" y="425">{locationLabels.oldPort}</text></g>
          <circle cx="603" cy="318" r="21" fill="#f2f5f3" /><circle cx="603" cy="318" r="11" fill="none" stroke="#77858a" strokeWidth="2" />
          <circle cx="118" cy="477" r="19" fill="#f2f5f3" /><path d="M108 477h20m-10-10v20" stroke="#77858a" strokeWidth="2" />
        </>}
        {toronto && <>
          <g className="map-label"><rect x="73" y="354" width="112" height="29" rx="8"/><text x="129" y="373">{locationLabels.downtown}</text></g>
          <g className="map-label"><rect x="657" y="213" width="100" height="29" rx="8"/><text x="707" y="232">TORONTO</text></g>
          <path d="M170 355 218 300 261 355 306 286 349 335 394 262 436 302 477 240 521 278 569 222 611 262" fill="none" stroke="#77858a" strokeWidth="2" />
        </>}
        <g filter="url(#pin-shadow)" className="map-pin" transform={`translate(${start.x} ${start.y})`}><circle r="16" fill="#fff"/><circle r="9" fill="#00a88f"/><circle r="3" fill="#fff"/></g>
        <g filter="url(#pin-shadow)" className="map-pin" transform={`translate(${end.x} ${end.y})`}><path d="M0-24c-12 0-19 8-19 19 0 13 19 31 19 31S19 8 19-5C19-16 12-24 0-24Z" fill="#172b34"/><circle cy="-5" r="6" fill="#fff"/></g>
      </g>
    </svg>
    <div className="map-city-tag"><span className="map-live-dot"/>{city}<span className="map-city-divider">·</span>{toronto ? "ONTARIO" : "QUÉBEC"}</div>
    <div className="map-controls" aria-label="Map controls">
      <button onClick={() => setZoom(value => Math.min(1.45, value + 0.12))} aria-label="Zoom in"><Plus size={17}/></button>
      <button onClick={() => setZoom(value => Math.max(0.88, value - 0.12))} aria-label="Zoom out"><Minus size={17}/></button>
      <button onClick={() => setZoom(1)} aria-label={labels.recenter}><Crosshair size={16}/></button>
    </div>
    <div className="map-legend"><span className="legend-pin pickup-legend"/>{labels.pickup}<span className="legend-pin dropoff-legend"/>{labels.destination}</div>
  </section>
}
