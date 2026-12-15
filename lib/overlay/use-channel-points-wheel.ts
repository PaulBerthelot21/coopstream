"use client"

import * as React from "react"

import type { WheelEventSubStatus } from "@/lib/overlay/heartbeat"
import { setWheelEventSubStatus } from "@/lib/overlay/wheel-status"
import {
  createWheelSpinEvent,
  publishWheelSpinEvent,
} from "@/lib/overlay/wheel-spin"

const EVENTSUB_WS = "wss://eventsub.wss.twitch.tv/ws"

function normalizeChannel(input: string) {
  let ch = input.trim()
  ch = ch.replace(/^@/, "")
  ch = ch.replace(/^https?:\/\/(www\.)?twitch\.tv\//i, "")
  ch = ch.split("/")[0] ?? ""
  return ch.toLowerCase()
}

/**
 * Écoute EventSub `channel.channel_points_custom_reward_redemption.add`
 * et relance la roue quand un reward contenant "roue" / "wheel" / "défi" est racheté.
 */
export function useChannelPointsWheel({
  channel,
  coopstreamKey,
  onRedeem,
}: {
  channel?: string
  coopstreamKey?: string
  onRedeem?: (displayName: string) => void
}) {
  const [status, setStatus] = React.useState<WheelEventSubStatus | null>(null)
  const onRedeemRef = React.useRef(onRedeem)
  React.useEffect(() => {
    onRedeemRef.current = onRedeem
  }, [onRedeem])

  React.useEffect(() => {
    const login = channel?.trim() ? normalizeChannel(channel) : ""
    if (!login) return

    let closed = false
    let ws: WebSocket | null = null
    let reconnectTimer: number | null = null
    let hasConnectedOnce = false

    const report = (next: WheelEventSubStatus, detail?: string) => {
      setWheelEventSubStatus(next)
      setStatus(next)
      if (next === "reconnecting" || next === "error") {
        console.warn(`[wheel] EventSub ${next}${detail ? ` (${detail})` : ""}`)
      }
    }

    const connect = () => {
      if (closed) return
      if (!hasConnectedOnce) report("connecting")
      hasConnectedOnce = true
      ws = new WebSocket(EVENTSUB_WS)
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            metadata?: { message_type?: string; subscription_type?: string }
            payload?: {
              session?: { id?: string }
              event?: {
                user_name?: string
                user_login?: string
                reward?: { title?: string }
              }
            }
          }

          const type = msg.metadata?.message_type
          if (type === "session_welcome") {
            const sessionId = msg.payload?.session?.id
            if (!sessionId) return
            void fetch("/api/twitch/eventsub/channel-points", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                sessionId,
                channel: login,
                coopstreamKey: coopstreamKey?.trim() || undefined,
              }),
            })
              .then((res) => {
                if (closed) return
                if (res.ok) report("subscribed")
                else report("error", `souscription HTTP ${res.status}`)
              })
              .catch(() => {
                if (!closed) report("error", "souscription injoignable")
              })
            return
          }

          if (type === "revocation") {
            report("error", "souscription révoquée")
            return
          }

          if (type !== "notification") return
          if (
            msg.metadata?.subscription_type !==
            "channel.channel_points_custom_reward_redemption.add"
          ) {
            return
          }

          const rewardTitle = (msg.payload?.event?.reward?.title ?? "").toLowerCase()
          const matches =
            rewardTitle.includes("roue") ||
            rewardTitle.includes("wheel") ||
            rewardTitle.includes("defi") ||
            rewardTitle.includes("défi") ||
            rewardTitle.includes("gage")
          if (!matches) return

          const displayName =
            msg.payload?.event?.user_name ||
            msg.payload?.event?.user_login ||
            "Viewer"

          const event = createWheelSpinEvent({
            reason: "channel_points",
            displayName,
          })
          publishWheelSpinEvent(event)
          const roomKey = coopstreamKey?.trim()
          if (roomKey) {
            void fetch("/api/overlay/wheel-spin", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                coopstreamKey: roomKey,
                reason: "channel_points",
                displayName,
                event,
              }),
            }).catch(() => {})
          }
          onRedeemRef.current?.(displayName)
        } catch {
          // ignore
        }
      }

      ws.onerror = () => {
        if (!closed) console.warn("[wheel] EventSub websocket en erreur")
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
      setWheelEventSubStatus(null)
      if (reconnectTimer != null) window.clearTimeout(reconnectTimer)
      try {
        ws?.close()
      } catch {
        // ignore
      }
    }
  }, [channel, coopstreamKey])

  return status
}
