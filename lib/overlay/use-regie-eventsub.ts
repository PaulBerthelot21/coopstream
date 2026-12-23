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

type EventSubMessage = {
  metadata?: {
    message_id?: string
    message_type?: string
    message_timestamp?: string
    subscription_type?: string
  }
  payload?: {
    session?: {
      id?: string
      keepalive_timeout_seconds?: number | null
      reconnect_url?: string | null
    }
    event?: {
      id?: string
      started_at?: string
      type?: string
      category_name?: string
      title?: string
    }
  }
}

/**
 * EventSub websocket `stream.online` / `stream.offline` / `channel.update`.
 * Reconnexion Twitch (`reconnect_url`), keepalive, expiration de session.
 * Après une vraie coupure, le serveur réconcilie avec Helix.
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
    let pending: WebSocket | null = null
    let reconnectTimer: number | null = null
    let keepaliveTimer: number | null = null
    let hasConnectedOnce = false
    let keepaliveMs = 10_000

    const report = (next: RegieEventSubStatus) => {
      setStatus(next)
      void postRelay(key, { type: "status", status: next })
    }

    const bumpKeepalive = () => {
      if (keepaliveTimer != null) window.clearTimeout(keepaliveTimer)
      keepaliveTimer = window.setTimeout(() => {
        if (closed) return
        report("reconnecting")
        void postRelay(key, { type: "reconnect" })
        try {
          ws?.close()
        } catch {
          // ignore
        }
      }, keepaliveMs + 2_000)
    }

    const subscribe = (sessionId: string, keepaliveTimeoutSec: number | null) => {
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
          void postRelay(key, {
            type: "status",
            status: res.ok ? "subscribed" : "error",
            sessionId,
            keepaliveTimeoutSec: keepaliveTimeoutSec ?? undefined,
          })
        })
        .catch(() => {
          if (!closed) report("error")
        })
    }

    const attach = (socket: WebSocket, opts: { resubscribe: boolean }) => {
      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as EventSubMessage
          const type = msg.metadata?.message_type
          bumpKeepalive()
          if (type === "session_welcome") {
            const sessionId = msg.payload?.session?.id
            const timeout = msg.payload?.session?.keepalive_timeout_seconds
            if (typeof timeout === "number" && timeout > 0) {
              keepaliveMs = timeout * 1000
            }
            if (!sessionId) return
            if (pending && socket === pending) {
              const previous = ws
              ws = pending
              pending = null
              try {
                previous?.close()
              } catch {
                // ignore
              }
              report("subscribed")
              void postRelay(key, {
                type: "status",
                status: "subscribed",
                sessionId,
                keepaliveTimeoutSec: timeout ?? undefined,
              })
              return
            }
            if (opts.resubscribe) subscribe(sessionId, timeout ?? null)
            return
          }
          if (type === "session_keepalive") {
            void postRelay(key, {
              type: "keepalive",
              sessionId: msg.payload?.session?.id,
            })
            return
          }
          if (type === "session_reconnect") {
            const url = msg.payload?.session?.reconnect_url
            report("reconnecting")
            void postRelay(key, {
              type: "reconnect",
              sessionId: msg.payload?.session?.id,
            })
            if (url) {
              pending = new WebSocket(url)
              attach(pending, { resubscribe: false })
            }
            return
          }
          if (type === "revocation") {
            report("error")
            return
          }
          if (type !== "notification") return
          const sub = msg.metadata?.subscription_type
          const messageId = msg.metadata?.message_id
          const eventAt = msg.metadata?.message_timestamp
          if (sub === "stream.online") {
            void postRelay(key, {
              type: "stream.online",
              twitchStreamId: msg.payload?.event?.id,
              startedAt: msg.payload?.event?.started_at,
              messageId,
              eventAt,
            })
            return
          }
          if (sub === "stream.offline") {
            void postRelay(key, {
              type: "stream.offline",
              messageId,
              eventAt,
            })
            return
          }
          if (sub === "channel.update") {
            void postRelay(key, {
              type: "channel.update",
              category: msg.payload?.event?.category_name,
              title: msg.payload?.event?.title,
              messageId,
              eventAt,
            })
          }
        } catch {
          // ignore
        }
      }
      socket.onerror = () => {
        if (!closed) report("error")
      }
      socket.onclose = () => {
        if (closed) return
        if (pending && socket !== pending && socket !== ws) return
        if (socket === pending) return
        report("reconnecting")
        reconnectTimer = window.setTimeout(connect, 3000)
      }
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
      attach(ws, { resubscribe: true })
      bumpKeepalive()
    }

    connect()
    return () => {
      closed = true
      if (reconnectTimer != null) window.clearTimeout(reconnectTimer)
      if (keepaliveTimer != null) window.clearTimeout(keepaliveTimer)
      try {
        ws?.close()
      } catch {
        // ignore
      }
      try {
        pending?.close()
      } catch {
        // ignore
      }
    }
  }, [channel, enabled, key])

  return status
}
