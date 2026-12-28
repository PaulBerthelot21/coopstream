"use client"

import * as React from "react"

import { HEARTBEAT_INTERVAL_MS } from "@/lib/overlay/heartbeat"
import { getWheelEventSubStatus } from "@/lib/overlay/wheel-status"

export function readOverlayKey(search: string): string {
  const params = new URLSearchParams(search)
  return (
    params.get("coopstreamKey")?.trim() || params.get("scopeKey")?.trim() || ""
  )
}

/** Envoie un ping périodique tant que l'overlay (avec sa coopstreamKey) est ouvert. */
export function useOverlayHeartbeat(overlay: string, enabled: boolean) {
  React.useEffect(() => {
    if (!enabled) return
    if (window.self !== window.top) return
    const coopstreamKey = readOverlayKey(window.location.search)
    if (!coopstreamKey) return

    const ping = () => {
      void fetch("/api/overlay/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey,
          overlay,
          wheel: getWheelEventSubStatus() ?? undefined,
        }),
        keepalive: true,
      }).catch(() => {})
    }

    ping()
    const id = window.setInterval(ping, HEARTBEAT_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [overlay, enabled])
}
