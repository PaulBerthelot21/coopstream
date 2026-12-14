"use client"

import * as React from "react"

import {
  HYPE_MODE_CHANNEL,
  HYPE_MODE_STORAGE_KEY,
  parseHypeMode,
  type HypeModeState,
} from "@/lib/overlay/hype-mode"

const POLL_MS = 1500

export function useHypeMode(scopeKey?: string) {
  const [enabled, setEnabled] = React.useState(false)
  const lastSeenAtRef = React.useRef(0)
  const scope = scopeKey?.trim() ?? ""

  React.useEffect(() => {
    const apply = (state: HypeModeState) => {
      if (state.at <= lastSeenAtRef.current) return
      lastSeenAtRef.current = state.at
      setEnabled(state.enabled)
    }

    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel(HYPE_MODE_CHANNEL)
      bc.onmessage = (ev) => {
        const parsed = parseHypeMode(ev.data)
        if (parsed) apply(parsed)
      }
    } catch {
      // ignore
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== HYPE_MODE_STORAGE_KEY || !ev.newValue) return
      try {
        const parsed = parseHypeMode(JSON.parse(ev.newValue))
        if (parsed) apply(parsed)
      } catch {
        // ignore
      }
    }
    window.addEventListener("storage", onStorage)

    const poll = async () => {
      if (!scope) return
      try {
        const qp = new URLSearchParams({ coopstreamKey: scope })
        const res = await fetch(`/api/overlay/hype?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok) return
        const data = (await res.json()) as { state?: unknown }
        const parsed = parseHypeMode(data.state)
        if (parsed) apply(parsed)
      } catch {
        // ignore
      }
    }

    void poll()
    const id = window.setInterval(() => {
      void poll()
    }, POLL_MS)

    return () => {
      window.clearInterval(id)
      window.removeEventListener("storage", onStorage)
      try {
        bc?.close()
      } catch {
        // ignore
      }
    }
  }, [scope])

  return enabled
}
