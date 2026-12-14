"use client"

import * as React from "react"

import {
  HEARTBEAT_STATUS_POLL_MS,
  type HeartbeatStatus,
} from "@/lib/overlay/heartbeat"

/** Poll léger du dernier ping overlay pour une coopstreamKey (vue télécommande). */
export function useOverlayStatus(coopstreamKey: string) {
  const [status, setStatus] = React.useState<HeartbeatStatus | null>(null)
  const [receivedAt, setReceivedAt] = React.useState(0)
  const [reachable, setReachable] = React.useState(true)
  const key = coopstreamKey.trim()

  React.useEffect(() => {
    if (!key) return
    let cancelled = false

    const poll = async () => {
      try {
        const qp = new URLSearchParams({ coopstreamKey: key })
        const res = await fetch(`/api/overlay/heartbeat?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as HeartbeatStatus
        if (cancelled) return
        setStatus(data)
        setReceivedAt(Date.now())
        setReachable(true)
      } catch {
        if (!cancelled) setReachable(false)
      }
    }

    void poll()
    const id = window.setInterval(() => void poll(), HEARTBEAT_STATUS_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [key])

  return { status: key ? status : null, receivedAt, reachable }
}
