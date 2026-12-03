import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export const metadata: Metadata = {
  title: "Youber — Kia Carnival Hybrid services in Montréal & Toronto",
  description: "Book mini moving, cargo, personal shopping, or a custom request with a 2026 Kia Carnival Hybrid in Montréal and Montréal–Toronto. View route-based CAD estimates with live traffic and fuel pricing.",

}

export const viewport: Viewport = {
  themeColor: "#f2f5f3",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className="bg-background"><body className={`${geist.variable} ${geistMono.variable} font-sans`}>{children}</body></html>
}
