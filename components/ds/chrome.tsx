"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { DsBird } from "@/components/ds/ds-bird"
import { IconLive, IconMenu, IconOverlay, IconSpace, IconStudio } from "@/components/ds/icons"
import { ACCOUNT_PATH } from "@/lib/account-sections"
import { workspaceForPath } from "@/lib/workspaces"
import { cn } from "@/lib/utils"

const FOOTER_LINKS = [
  { href: "/admin", label: "Live", Icon: IconLive },
  { href: "/studio", label: "Studio", Icon: IconStudio },
  { href: "/overlay", label: "Overlays", Icon: IconOverlay },
  { href: ACCOUNT_PATH, label: "Mon espace", Icon: IconSpace },
] as const

function isFooterLinkActive(pathname: string, href: string) {
  if (href === ACCOUNT_PATH) {
    return pathname === ACCOUNT_PATH || pathname === "/profile" || pathname === "/settings"
  }
  return workspaceForPath(pathname)?.href === href
}

export function CsHeader({
  live,
  onCommand,
  onMenu,
}: {
  live: boolean
  onCommand: () => void
  onMenu: () => void
}) {
  return (
    <header className="cs-header">
      <div className="cs-wrap cs-header-bar">
        <a className="cs-brand" href="#haut">
          <DsBird pixel={2} mood={live ? "listen" : "sleep"} title="Perchoir CoopStream" />
          <span>
            <span className="cs-kicker">Régie</span>
            <strong>CoopStream</strong>
          </span>
        </a>
        <div className="cs-header-meta">
          <span className="cs-tally" data-on={live} title={live ? "ON AIR" : "Hors antenne"} />
          <span className={cn("cs-badge", live ? "cs-badge-live" : "cs-badge-off")}>
            {live ? "Live" : "Hors ligne"}
          </span>
          <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={onCommand}>
            Commandes
            <span className="cs-mono cs-mute">Ctrl K</span>
          </button>
          <button type="button" className="cs-btn cs-btn-icon cs-btn-sm" onClick={onMenu} aria-label="Ouvrir le menu">
            <IconMenu />
          </button>
        </div>
      </div>
    </header>
  )
}

export function CsFooter({ live = false }: { live?: boolean }) {
  const pathname = usePathname()

  return (
    <footer className="cs-footer-cles">
      <div className="cs-wrap cs-footer-cles-inner">
        <div className="cs-footer-brand">
          <DsBird pixel={2} mood={live ? "watch" : "sleep"} perch title="Mascotte du châssis" />
          <div className="cs-footer-copy">
            <p className="cs-kicker">COOPSTREAM</p>
            <p className="cs-footer-line">On se retrouve à l’antenne.</p>
          </div>
        </div>
        <nav className="cs-footer-nav" aria-label="Pied de page">
          {FOOTER_LINKS.map(({ href, label, Icon }) => {
            const active = isFooterLinkActive(pathname, href)
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}>
                <Icon />
                {label}
              </Link>
            )
          })}
        </nav>
        <div className="cs-footer-status">
          <span className={live ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>
            {live ? "En direct" : "Hors antenne"}
          </span>
        </div>
      </div>
    </footer>
  )
}

export function CsTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="cs-tabs" role="tablist" aria-label="Sections du design system">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          className="cs-tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
