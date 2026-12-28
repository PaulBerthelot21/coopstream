"use client"

import * as React from "react"
import Link from "next/link"

import { DsBird } from "@/components/ds/ds-bird"
import { IconMenu } from "@/components/ds/icons"
import { cn } from "@/lib/utils"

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

export function CsFooter({
  live = false,
  railLabel = "Châssis · piste A",
  links = [
    { href: "#tokens", label: "Tokens" },
    { href: "#composants", label: "Composants" },
    { href: "#regie", label: "Régie" },
  ],
  statusLabel,
  timeLabel = "01:24:08",
}: {
  live?: boolean
  railLabel?: string
  links?: { href: string; label: string }[]
  statusLabel?: string
  timeLabel?: string
}) {
  const badge = statusLabel ?? (live ? "Live" : "Hors ligne")
  return (
    <footer className="cs-footer-cles">
      <div className="cs-wrap cs-footer-rail">
        <span>{railLabel}</span>
        <span className="cs-row">
          <span className="cs-tally" data-on={live} />
          {live ? "Antenne ouverte" : "Standby"}
        </span>
      </div>
      <div className="cs-wrap cs-footer-cles-inner">
        <div className="cs-footer-perch">
          <DsBird pixel={2} mood={live ? "watch" : "sleep"} perch={false} title="Mascotte du châssis" />
          <span className="cs-footer-ledge" aria-hidden="true" />
        </div>
        <div className="cs-footer-copy">
          <p className="cs-kicker" style={{ color: "#e07a2f" }}>CoopStream</p>
          <p className="cs-title" style={{ fontSize: 26, margin: "8px 0 6px", color: "#fff6ea" }}>
            Le pupitre se referme.
          </p>
          <p style={{ color: "#cbbba6", margin: 0, maxWidth: 420 }}>
            Encre chaude, lampe tally, perchoir bas. L’oiseau reste au poste, même hors antenne.
          </p>
        </div>
        <div className="cs-footer-aside">
          <nav className="cs-footer-nav" aria-label="Pied de page">
            {links.map((link) => (
              <Link key={link.href} href={link.href}>{link.label}</Link>
            ))}
          </nav>
          <div className="cs-footer-status">
            <span className={live ? "cs-badge cs-badge-live" : "cs-badge cs-badge-off"}>
              {badge}
            </span>
            <span className="cs-mono" style={{ color: "#cbbba6", fontSize: 12 }}>{timeLabel}</span>
          </div>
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
