"use client"

import * as React from "react"

import type { RegieEventSubStatus } from "@/lib/regie/types"

const EVENTSUB_WS = "wss://eventsub.wss.twitch.tv/ws"

async function postRelay(
  coopstreamKey: string,
  body: Record<string, unknown>,
) {
  await fetch("/api/overlay/regie-eventsub", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ coopstreamKey, ...body }),
  }).catch(() => {})
}

/**
 * EventSub websocket `stream.online` / `stream.offline`.
 * Après reconnexion, le serveur réconcilie avec Helix.
 */
export function useRegieEventSub({
  coopstreamKey,
  channel,
  enabled = true,
}: {
  coopstreamKey?: string
  channel?: string
  enabled?: boolean
}) {
  const [status, setStatus] = React.useState<RegieEventSubStatus | null>(null)
  const key = coopstreamKey?.trim() ?? ""

  React.useEffect(() => {
    if (!enabled || !key) return

    let closed = false
    let ws: WebSocket | null = null
    let reconnectTimer: number | null = null
    let hasConnectedOnce = false

    const report = (next: RegieEventSubStatus) => {
      setStatus(next)
      void postRelay(key, { type: "status", status: next })
    }

    const connect = () => {
      if (closed) return
      if (!hasConnectedOnce) report("connecting")
      else {
        report("reconnecting")
        void postRelay(key, { type: "reconnect" })
      }
      hasConnectedOnce = true
      ws = new WebSocket(EVENTSUB_WS)
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            metadata?: { message_type?: string; subscription_type?: string }
            payload?: {
              session?: { id?: string }
              event?: {
                id?: string
                started_at?: string
                type?: string
              }
            }
          }
          const type = msg.metadata?.message_type
          if (type === "session_welcome") {
            const sessionId = msg.payload?.session?.id
            if (!sessionId) return
            void fetch("/api/twitch/eventsub/stream", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                sessionId,
                channel: channel?.trim() || undefined,
                coopstreamKey: key,
              }),
            })
              .then((res) => {
                if (closed) return
                report(res.ok ? "subscribed" : "error")
              })
              .catch(() => {
                if (!closed) report("error")
              })
            return
          }
          if (type === "session_reconnect") {
            report("reconnecting")
            return
          }
          if (type === "revocation") {
            report("error")
            return
          }
          if (type !== "notification") return
          const sub = msg.metadata?.subscription_type
          if (sub === "stream.online") {
            void postRelay(key, {
              type: "stream.online",
              twitchStreamId: msg.payload?.event?.id,
              startedAt: msg.payload?.event?.started_at,
            })
            return
          }
          if (sub === "stream.offline") {
            void postRelay(key, { type: "stream.offline" })
          }
        } catch {
          // ignore
        }
      }
      ws.onerror = () => {
        if (!closed) report("error")
      }
      ws.onclose = () => {
        if (closed) return
        report("reconnecting")
        reconnectTimer = window.setTimeout(connect, 3000)
      }
    }

    connect()
    return () => {
      closed = true
      if (reconnectTimer != null) window.clearTimeout(reconnectTimer)
      try {
        ws?.close()
      } catch {
        // ignore
      }
    }
  }, [channel, enabled, key])

  return status
}
