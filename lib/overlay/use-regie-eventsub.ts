"use client"

import * as React from "react"

import {
  createRegieEventSubClient,
  type EventSubMessage,
} from "@/lib/overlay/regie-eventsub-client"
import type { RegieEventSubStatus } from "@/lib/regie/types"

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
          const next = res.ok ? "subscribed" : "error"
          setStatus(next)
          void postRelay(key, {
            type: "status",
            status: next,
            sessionId,
            keepaliveTimeoutSec: keepaliveTimeoutSec ?? undefined,
          })
        })
        .catch(() => {
          setStatus("error")
        })
    }

    const client = createRegieEventSubClient({
      connectSocket: (url) =>
        new WebSocket(url) as unknown as import("@/lib/overlay/regie-eventsub-client").EventSubSocket,
      onStatus: (next) => {
        setStatus(next)
        void postRelay(key, { type: "status", status: next })
      },
      onWelcome: ({ sessionId, keepaliveTimeoutSec, resubscribe }) => {
        if (resubscribe) {
          subscribe(sessionId, keepaliveTimeoutSec)
          return
        }
        void postRelay(key, {
          type: "status",
          status: "subscribed",
          sessionId,
          keepaliveTimeoutSec: keepaliveTimeoutSec ?? undefined,
        })
      },
      onKeepalive: (sessionId) => {
        void postRelay(key, { type: "keepalive", sessionId })
      },
      onReconnectNotice: (sessionId) => {
        void postRelay(key, { type: "reconnect", sessionId })
      },
      onNotification: (msg: EventSubMessage) => {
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
      },
      schedule: (fn, ms) => window.setTimeout(fn, ms),
      cancel: (id) => window.clearTimeout(id),
    })

    client.start()
    return () => {
      client.stop()
    }
  }, [channel, enabled, key])

  return status
}
