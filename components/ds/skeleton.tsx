"use client"

import * as React from "react"

import { DsBird } from "@/components/ds/ds-bird"
import { cn } from "@/lib/utils"

export function CsBone({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("cs-bone", className)}
      {...props}
    />
  )
}

export function CsWait({
  label = "Transmission en cours",
}: {
  label?: string
}) {
  return (
    <div className="cs-wait">
      <div className="cs-wait-stage">
        <DsBird pixel={3} mood="wait" title="Moineau en attente" />
      </div>
      <div className="cs-tx" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <i key={index} style={{ animationDelay: `${index * 90}ms` }} />
        ))}
      </div>
      <p className="cs-wait-label">{label}</p>
    </div>
  )
}

export function CsLoad({
  label,
  wait = false,
  className,
  children,
}: {
  label: string
  wait?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn("cs-load", className)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
    >
      {wait ? <CsWait label={label} /> : null}
      <div className="cs-load-bones">{children}</div>
    </div>
  )
}

export function CsSessionSkeleton() {
  return (
    <main className="cs-page">
      <CsLoad label="Ouverture du poste" wait>
        <div className="cs-page-header">
          <div style={{ width: "min(100%, 420px)" }}>
            <CsBone style={{ width: 56, height: 10, marginBottom: 10 }} />
            <CsBone style={{ width: 220, height: 28, marginBottom: 10 }} />
            <CsBone style={{ width: "min(100%, 320px)", height: 12 }} />
          </div>
        </div>
        <div className="cs-card" style={{ marginTop: 18 }}>
          <CsBone style={{ width: 140, height: 12, marginBottom: 12 }} />
          <CsBone style={{ width: "100%", height: 36, marginBottom: 10 }} />
          <CsBone style={{ width: "100%", height: 36 }} />
        </div>
      </CsLoad>
    </main>
  )
}

export function CsRegieSkeleton() {
  return (
    <CsLoad label="Chargement de la programmation" wait>
      <section className="cs-regie-banner" aria-hidden="true">
        <CsBone style={{ width: 72, height: 24, borderRadius: 99 }} />
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="cs-status-tile" style={{ minWidth: 120, flex: "1 1 120px", padding: 12 }}>
            <CsBone style={{ width: 48, height: 8, marginBottom: 8 }} />
            <CsBone style={{ width: 64, height: 18, marginBottom: 8 }} />
            <CsBone style={{ width: 80, height: 8 }} />
          </div>
        ))}
      </section>
      <section className="cs-program-timeline">
        {Array.from({ length: 3 }, (_, index) => (
          <article key={index} className="cs-program-row">
            <div className="cs-program-when">
              <CsBone style={{ width: 64, height: 16, marginBottom: 6 }} />
              <CsBone style={{ width: 88, height: 8 }} />
            </div>
            <div className="cs-program-body">
              <CsBone style={{ width: "62%", height: 14, marginBottom: 8 }} />
              <CsBone style={{ width: "44%", height: 10 }} />
            </div>
            <div className="cs-program-actions">
              <CsBone style={{ width: 78, height: 32 }} />
              <CsBone style={{ width: 88, height: 32 }} />
            </div>
          </article>
        ))}
      </section>
    </CsLoad>
  )
}

export function CsOutilsSkeleton() {
  return (
    <CsLoad label="Chargement du journal" wait>
      <section className="cs-program-tools">
        <CsBone style={{ width: 160, height: 12, marginBottom: 8 }} />
        <CsBone style={{ width: "100%", height: 36, marginBottom: 14 }} />
        <div className="cs-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <CsBone style={{ width: 168, height: 32 }} />
          <CsBone style={{ width: 148, height: 32 }} />
          <CsBone style={{ width: 132, height: 32 }} />
        </div>
      </section>
      <div className="cs-card" style={{ marginTop: 16 }}>
        <CsBone style={{ width: 120, height: 12, marginBottom: 12 }} />
        <CsBone style={{ width: "100%", height: 12, marginBottom: 8 }} />
        <CsBone style={{ width: "86%", height: 12, marginBottom: 8 }} />
        <CsBone style={{ width: "72%", height: 12 }} />
      </div>
    </CsLoad>
  )
}

export function CsGoalSkeleton() {
  return (
    <CsLoad label="Chargement de l’objectif">
      <p className="cs-kicker">Objectif actuel</p>
      <CsBone style={{ width: 180, height: 26, margin: "8px 0 12px" }} />
      <CsBone style={{ width: 160, height: 22, marginBottom: 12 }} />
      <CsBone style={{ width: "100%", height: 6, borderRadius: 99 }} />
    </CsLoad>
  )
}

export function CsGoalPreviewSkeleton() {
  return (
    <CsLoad label="Chargement de l’aperçu overlay">
      <p className="cs-kicker">Aperçu overlay</p>
      <div className="cs-anim-preview-stage">
        <CsBone style={{ width: "70%", height: 18, margin: "28px auto 12px" }} />
        <CsBone style={{ width: "46%", height: 10, margin: "0 auto" }} />
      </div>
    </CsLoad>
  )
}

export function CsDefisSkeleton() {
  return (
    <CsLoad label="Chargement des défis">
      <div className="cs-defis-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <article key={index} className="cs-defi-card">
            <div className="cs-defi-card-top">
              <CsBone className="cs-defi-skin" />
              <div className="min-w-0" style={{ flex: 1 }}>
                <CsBone style={{ width: "72%", height: 14, marginBottom: 8 }} />
                <CsBone style={{ width: "48%", height: 10, marginBottom: 8 }} />
                <CsBone style={{ width: "36%", height: 10 }} />
              </div>
            </div>
            <CsBone style={{ width: "100%", height: 6, borderRadius: 99, marginTop: 12 }} />
            <div className="cs-defi-actions">
              <CsBone style={{ width: 44, height: 32 }} />
              <CsBone style={{ width: 44, height: 32 }} />
              <CsBone style={{ width: 72, height: 32 }} />
            </div>
          </article>
        ))}
      </div>
    </CsLoad>
  )
}

export function CsWheelSkeleton() {
  return (
    <CsLoad label="Chargement des gages">
      <div className="cs-wheel-list">
        {Array.from({ length: 6 }, (_, index) => (
          <article key={index} className="cs-wheel-row">
            <div className="min-w-0" style={{ flex: 1 }}>
              <CsBone style={{ width: "70%", height: 12, marginBottom: 6 }} />
              <CsBone style={{ width: 64, height: 8 }} />
            </div>
            <div className="cs-row" style={{ gap: 6 }}>
              <CsBone style={{ width: 72, height: 28 }} />
              <CsBone style={{ width: 80, height: 28 }} />
            </div>
          </article>
        ))}
      </div>
    </CsLoad>
  )
}

export function CsGageSkeleton({ className }: { className?: string }) {
  return (
    <CsLoad label="Chargement du gage" className={className ?? "cs-gage-live"}>
      <CsBone style={{ width: 120, height: 12, marginBottom: 12 }} />
      <CsBone style={{ width: "100%", height: 44 }} />
    </CsLoad>
  )
}

export function CsPromoSkeleton() {
  return (
    <CsLoad label="Chargement de la promo">
      <CsBone style={{ width: "100%", height: 56, marginBottom: 16 }} />
      <CsBone style={{ width: 180, height: 10, marginBottom: 8 }} />
      <CsBone style={{ width: "100%", height: 110, marginBottom: 16 }} />
      <div className="cs-skel-grid-2">
        <div>
          <CsBone style={{ width: 88, height: 10, marginBottom: 8 }} />
          <CsBone style={{ width: "100%", height: 36 }} />
        </div>
        <div>
          <CsBone style={{ width: 104, height: 10, marginBottom: 8 }} />
          <CsBone style={{ width: "100%", height: 36 }} />
        </div>
        <div>
          <CsBone style={{ width: 148, height: 10, marginBottom: 8 }} />
          <CsBone style={{ width: "100%", height: 36 }} />
        </div>
        <div>
          <CsBone style={{ width: 112, height: 10, marginBottom: 8 }} />
          <CsBone style={{ width: "100%", height: 36 }} />
        </div>
      </div>
    </CsLoad>
  )
}

export function CsSocialSkeleton() {
  return (
    <CsLoad label="Chargement des réseaux">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} style={{ marginBottom: 12 }}>
          <CsBone style={{ width: 88, height: 10, marginBottom: 8 }} />
          <CsBone style={{ width: "100%", height: 36 }} />
        </div>
      ))}
    </CsLoad>
  )
}

export function CsStreamdeckSkeleton() {
  return (
    <CsLoad label="Chargement des défis">
      <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card px-3 py-2"
          >
            <div className="flex items-start gap-2">
              <CsBone className="h-8 w-8 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <CsBone className="h-3 w-full" />
                <CsBone className="h-2.5 w-2/3" />
              </div>
            </div>
            <CsBone className="h-8 w-full" />
          </div>
        ))}
      </div>
    </CsLoad>
  )
}

export function CsSkinsSkeleton() {
  return (
    <CsLoad label="Chargement des skins" wait>
      <div className="cs-card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="cs-skel-table-head">
          <CsBone style={{ width: 48, height: 10 }} />
          <CsBone style={{ width: 72, height: 10 }} />
          <CsBone style={{ width: 56, height: 10 }} />
          <CsBone style={{ width: 40, height: 10 }} />
        </div>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="cs-skel-table-row">
            <CsBone style={{ width: 96, height: 40 }} />
            <CsBone style={{ width: "70%", height: 12 }} />
            <CsBone style={{ width: 64, height: 10 }} />
            <CsBone style={{ width: 72, height: 28 }} />
          </div>
        ))}
      </div>
    </CsLoad>
  )
}

export function CsMusicSkeleton() {
  return (
    <CsLoad label="Chargement de la musique" wait>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section className="cs-card">
            <div className="flex gap-4">
              <CsBone style={{ width: 48, height: 48 }} />
              <div style={{ flex: 1 }}>
                <CsBone style={{ width: 96, height: 10, marginBottom: 8 }} />
                <CsBone style={{ width: "62%", height: 20, marginBottom: 8 }} />
                <CsBone style={{ width: "44%", height: 12 }} />
              </div>
            </div>
            <div className="cs-row" style={{ justifyContent: "center", marginTop: 24 }}>
              <CsBone style={{ width: 36, height: 36 }} />
              <CsBone style={{ width: 148, height: 40 }} />
              <CsBone style={{ width: 36, height: 36 }} />
            </div>
          </section>
          <section className="cs-card">
            <CsBone style={{ width: 88, height: 14, marginBottom: 14 }} />
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="cs-row" style={{ marginBottom: 10 }}>
                <CsBone style={{ width: 32, height: 32 }} />
                <CsBone style={{ width: "100%", height: 36, flex: 1 }} />
              </div>
            ))}
          </section>
        </div>
        <aside className="space-y-5">
          <section className="cs-card">
            <CsBone style={{ width: 140, height: 14, marginBottom: 12 }} />
            <CsBone style={{ width: "100%", height: 12, marginBottom: 8 }} />
            <CsBone style={{ width: "90%", height: 12, marginBottom: 8 }} />
            <CsBone style={{ width: "100%", height: 36 }} />
          </section>
        </aside>
      </div>
    </CsLoad>
  )
}

export function CsKeySkeleton() {
  return (
    <CsLoad label="Chargement de la clé">
      <CsBone className="cs-espace-key" style={{ width: "min(100%, 220px)", height: 16 }} />
    </CsLoad>
  )
}

export function CsAccountSkeleton() {
  return (
    <CsLoad label="Chargement de l’espace" wait>
      <div className="cs-espace-profile cs-account-section">
        <div className="cs-espace-identity">
          <CsBone style={{ width: 56, height: 56, borderRadius: 99 }} />
          <div style={{ flex: 1 }}>
            <CsBone style={{ width: 160, height: 20, marginBottom: 8 }} />
            <CsBone style={{ width: 200, height: 12 }} />
          </div>
        </div>
      </div>
      <div className="cs-espace-panel cs-account-section" style={{ marginTop: 14 }}>
        <CsBone style={{ width: 120, height: 18, marginBottom: 12 }} />
        <CsBone style={{ width: "100%", height: 36 }} />
      </div>
    </CsLoad>
  )
}
