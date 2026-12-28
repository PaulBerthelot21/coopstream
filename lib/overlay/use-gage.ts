"use client"

import * as React from "react"

import type { GageSnapshot } from "@/lib/overlay/gage"

export type GageAction = "done" | "cancel" | "restore" | "reset"

export async function postGageAction(
  coopstreamKey: string,
  action: GageAction,
  id?: string,
): Promise<{ ok: boolean; snapshot: GageSnapshot | null }> {
  try {
    const res = await fetch(
      `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/wheel-items/gage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      },
    )
    const data = (await res.json().catch(() => null)) as GageSnapshot | null
    return { ok: res.ok, snapshot: data && "totalCount" in data ? data : null }
  } catch {
    return { ok: false, snapshot: null }
  }
}

/** Poll l'état du gage en cours pour une room. */
export function useGageSnapshot(coopstreamKey: string, pollMs = 4000) {
  const [snapshot, setSnapshot] = React.useState<GageSnapshot | null>(null)
  const [loaded, setLoaded] = React.useState(false)
  const key = coopstreamKey.trim()

  const refresh = React.useCallback(async () => {
    if (!key) return
    try {
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(key)}/wheel-items/gage`,
        { cache: "no-store" },
      )
      if (!res.ok) return
      setSnapshot((await res.json()) as GageSnapshot)
    } catch {
      // overlay OBS : on ignore les erreurs réseau
    } finally {
      setLoaded(true)
    }
  }, [key])

  React.useEffect(() => {
    if (!key) {
      setSnapshot(null)
      setLoaded(false)
      return
    }
    void refresh()
    const id = window.setInterval(() => void refresh(), pollMs)
    return () => window.clearInterval(id)
  }, [key, pollMs, refresh])

  return { snapshot, setSnapshot, refresh, loaded }
}
