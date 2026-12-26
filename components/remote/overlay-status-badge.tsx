"use client"

import * as React from "react"
import { toast } from "sonner"

import {
  formatPingAge,
  type HeartbeatStatus,
  type WheelEventSubStatus,
} from "@/lib/overlay/heartbeat"
import { useOverlayStatus } from "@/lib/overlay/use-overlay-status"

const WHEEL_LABELS: Record<WheelEventSubStatus, string> = {
  connecting: "Roue : connexion EventSub…",
  subscribed: "Roue : channel points OK",
  reconnecting: "Roue : EventSub reconnexion…",
  error: "Roue : souscription EventSub en erreur",
}

export function OverlayStatusBadge({ coopstreamKey }: { coopstreamKey: string }) {
  const { status, receivedAt, reachable } = useOverlayStatus(coopstreamKey)
  const [now, setNow] = React.useState(() => Date.now())
  const lastWheelRef = React.useRef<WheelEventSubStatus | null>(null)

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const wheelStatus = status?.wheel?.status ?? null
  React.useEffect(() => {
    const previous = lastWheelRef.current
    lastWheelRef.current = wheelStatus
    if (wheelStatus === previous) return
    if (wheelStatus === "reconnecting" || wheelStatus === "error") {
      toast.warning(WHEEL_LABELS[wheelStatus], { id: "wheel-eventsub" })
    } else if (wheelStatus === "subscribed" && previous) {
      toast.success(WHEEL_LABELS.subscribed, { id: "wheel-eventsub" })
    }
  }, [wheelStatus])

  if (!coopstreamKey.trim()) return null

  return (
    <div
      className="space-y-1 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
      data-testid="overlay-status"
    >
      <OverlayLine
        status={status}
        reachable={reachable}
        now={now}
        receivedAt={receivedAt}
      />
      {status?.wheel ? (
        <p
          className={
            status.wheel.status === "subscribed"
              ? "text-muted-foreground"
              : "text-muted-foreground"
          }
        >
          {WHEEL_LABELS[status.wheel.status]}
        </p>
      ) : null}
    </div>
  )
}

function OverlayLine({
  status,
  reachable,
  now,
  receivedAt,
}: {
  status: HeartbeatStatus | null
  reachable: boolean
  now: number
  receivedAt: number
}) {
  if (!reachable) {
    return (
      <p className="flex items-center gap-2 text-muted-foreground">
        <Dot className="bg-primary" />
        Statut indisponible (serveur injoignable)
      </p>
    )
  }
  if (!status) {
    return (
      <p className="flex items-center gap-2 text-muted-foreground">
        <Dot className="bg-muted-foreground/60" />
        Vérification de l’overlay…
      </p>
    )
  }
  if (status.lastPingAt == null) {
    return (
      <p className="flex items-center gap-2 text-destructive">
        <Dot className="bg-destructive" />
        Overlay non connecté · aucun ping reçu
      </p>
    )
  }
  const age = formatPingAge(
    status.serverTime - status.lastPingAt + Math.max(0, now - receivedAt),
  )
  return status.connected ? (
    <p className="flex items-center gap-2 text-foreground">
      <Dot className="bg-emerald-600 dark:bg-emerald-400" />
      Overlay connecté · dernier ping {age}
    </p>
  ) : (
    <p className="flex items-center gap-2 text-destructive">
      <Dot className="bg-destructive" />
      Overlay hors ligne · dernier ping {age}
    </p>
  )
}

function Dot({ className }: { className: string }) {
  return <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${className}`} />
}
