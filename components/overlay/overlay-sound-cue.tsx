"use client"

import * as React from "react"

import { useOverlayTestEvent } from "@/lib/overlay/use-overlay-test-event"
import { playAlertSound } from "@/lib/overlay/play-alert-sound"

/**
 * Source OBS invisible : joue un cue audio quand la télécommande envoie `sound`.
 * Ne mute pas la source dans OBS.
 */
export function OverlaySoundCue({
  coopstreamKey,
}: {
  coopstreamKey?: string
}) {
  const [flash, setFlash] = React.useState<string | null>(null)

  useOverlayTestEvent(
    "sound",
    (event) => {
      playAlertSound({ kind: "alert", volume: 0.85 })
      setFlash(event.displayName)
    },
    coopstreamKey,
  )

  React.useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 1200)
    return () => window.clearTimeout(t)
  }, [flash])

  return (
    <div className="pointer-events-none flex h-full w-full items-center justify-center">
      {flash ? (
        <div className="rounded-full bg-black/50 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-white/70 ring-1 ring-white/15">
          son
        </div>
      ) : null}
    </div>
  )
}
