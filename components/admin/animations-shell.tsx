"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Disc3, Share2, Target } from "lucide-react"

const TABS = [
  { href: "/admin/animations/objectifs", label: "Objectifs", icon: Target },
  { href: "/admin/animations/roue", label: "Roue", icon: Disc3 },
  { href: "/admin/animations/reseaux", label: "Réseaux sociaux", icon: Share2 },
] as const

export function AnimationsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <main className="cs-page cs-anim-page">
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Live</p>
          <h1 className="cs-display" style={{ fontSize: "clamp(28px, 4vw, 38px)", margin: "8px 0" }}>
            Animations
          </h1>
        </div>
      </header>
      <nav className="cs-tabs cs-anim-tabs" aria-label="Outils d’animation">
        {TABS.map((tab) => {
          const selected = pathname === tab.href
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="cs-tab"
              aria-selected={selected}
              aria-current={selected ? "page" : undefined}
            >
              <Icon aria-hidden="true" size={14} strokeWidth={1.75} />
              {tab.label}
            </Link>
          )
        })}
      </nav>
      <div className="cs-anim-stage">{children}</div>
    </main>
  )
}
