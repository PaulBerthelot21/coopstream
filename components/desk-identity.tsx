"use client"

import { useDeskIdentity } from "@/lib/use-desk-identity"

function tallyTone(hype: boolean, overlayConnected: boolean) {
  if (hype) return "bg-primary"
  if (overlayConnected) return "bg-emerald-600 dark:bg-emerald-400"
  return "bg-muted-foreground/50"
}

function tallyLabel(hype: boolean, overlayConnected: boolean) {
  if (hype) return "Hype actif"
  if (overlayConnected) return "Overlay connecté"
  return "Overlay hors ligne"
}

export function DeskTally({ className }: { className?: string }) {
  const { ready, hype, overlayConnected } = useDeskIdentity()
  const label = ready ? tallyLabel(hype, overlayConnected) : "Statut du poste"

  return (
    <span
      aria-label={label}
      title={label}
      className={`inline-block size-2 shrink-0 rounded-full ${ready ? tallyTone(hype, overlayConnected) : "bg-muted-foreground/50"} ${className ?? ""}`}
    />
  )
}

export function DeskIdentity({ className }: { className?: string }) {
  const { ready, channel, preset, hype, overlayConnected, hasRoom } = useDeskIdentity()
  const presetLabel = preset === "lecalme-rebrand" ? "Bryan / LeCalme" : "Par défaut"
  const overlayLabel = !hasRoom
    ? "Salle non ouverte"
    : overlayConnected
      ? "Overlay connecté"
      : "Overlay hors ligne"

  return (
    <p className={`cs-mute flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-sm ${className ?? ""}`}>
      {ready ? (
        <>
          <span className="inline-flex items-center gap-2 text-foreground">
            <span
              aria-hidden
              className={`inline-block size-2 shrink-0 rounded-full ${tallyTone(hype, overlayConnected)}`}
            />
            {channel ? `@${channel}` : "Canal non défini"}
          </span>
          <span aria-hidden className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">{presetLabel}</span>
          <span aria-hidden className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">{hype ? "Hype actif" : overlayLabel}</span>
        </>
      ) : null}
    </p>
  )
}
