"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"

import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"
import {
  hasSeenRegieToast,
  isRegieToastEntranceComplete,
  markRegieToastAckConfirmed,
  markRegieToastAckPending,
  readRegieToastAckState,
  writeRegieToastAckState,
  type RegieToastAckState,
} from "@/lib/overlay/regie-toast-storage"
import { HypeFx } from "@/components/overlay/hype-fx"
import { OverlayDevTestButton } from "@/components/overlay/overlay-promo-card"
import { OverlayRegieToastRebrand } from "@/components/overlay/overlay-regie-toast-rebrand"
import { useRegieEventSub } from "@/lib/overlay/use-regie-eventsub"
import type { RegieToastPayload } from "@/lib/regie/types"

const POLL_MS = 800
const ACK_TIMEOUT_MS = 4_000

const DEMO_TOAST: RegieToastPayload = {
  id: "demo-toast",
  sessionId: "demo",
  templateId: "demo",
  toastType: "info",
  title: "Pause dans 2 minutes",
  message: "Reprise à 21h.",
  durationMs: 6_000,
  kind: "toast",
  source: "twitch",
  firedAt: 0,
  playingAt: 0,
  displayedAt: null,
  remainingMs: 6_000,
}

export function OverlayRegieToast({
  coopstreamKey,
  channel,
  preset = "default",
  demo = false,
}: {
  coopstreamKey?: string
  channel?: string
  preset?: OverlayPreset
  demo?: boolean
}) {
  const [toast, setToast] = React.useState<RegieToastPayload | null>(demo ? DEMO_TOAST : null)

  React.useEffect(() => {
    if (demo) setToast(DEMO_TOAST)
  }, [demo])
  const visual = getOverlayPresetTheme(preset)
  const isRebrand = preset === "lecalme-rebrand"
  const key = coopstreamKey?.trim() ?? ""
  const showingRef = React.useRef<RegieToastPayload | null>(null)
  const hideTimer = React.useRef<number | null>(null)
  const ackRef = React.useRef<(eventId: string) => Promise<void>>(async () => {})
  const persistRef = React.useRef<(next: RegieToastAckState) => void>(() => {})
  const stateRef = React.useRef<RegieToastAckState>(readSafeState(key))

  useRegieEventSub({ coopstreamKey: key, channel, enabled: Boolean(key) && !demo })

  React.useEffect(() => {
    showingRef.current = toast
  }, [toast])

  React.useEffect(() => {
    if (demo || !key) return
    let alive = true
    let ackInFlight = false
    stateRef.current = readRegieToastAckState(key)

    const persist = (next: RegieToastAckState) => {
      stateRef.current = next
      writeRegieToastAckState(key, next)
    }
    persistRef.current = persist

    const ack = async (eventId: string) => {
      if (!eventId || ackInFlight) return
      ackInFlight = true
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), ACK_TIMEOUT_MS)
      try {
        const res = await fetch("/api/overlay/regie-toast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ coopstreamKey: key, eventId }),
          signal: controller.signal,
        })
        if (res.ok) {
          persist(markRegieToastAckConfirmed(stateRef.current, eventId))
        }
      } catch {
        // retry au poll suivant, y compris après reprise réseau
      } finally {
        window.clearTimeout(timer)
        ackInFlight = false
      }
    }
    ackRef.current = ack

    const show = (next: RegieToastPayload) => {
      const remaining =
        typeof next.remainingMs === "number"
          ? next.remainingMs
          : next.displayedAt
            ? Math.max(0, next.displayedAt + next.durationMs - Date.now())
            : next.durationMs
      if (remaining <= 0 && next.displayedAt) {
        return
      }
      setToast(next)
      if (hideTimer.current != null) window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => {
        setToast((current) => (current?.id === next.id ? null : current))
      }, Math.max(remaining, 0) || next.durationMs)
    }

    const poll = async () => {
      const pending = stateRef.current.pendingAckId
      if (pending) void ack(pending)
      try {
        const qp = new URLSearchParams({ coopstreamKey: key })
        const res = await fetch(`/api/overlay/regie-toast?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok || !alive) return
        const data = (await res.json()) as { toast: RegieToastPayload | null }
        const next = data.toast?.kind === "promo" ? null : data.toast
        if (next?.displayedAt) {
          persist(markRegieToastAckConfirmed(stateRef.current, next.id))
        } else if (next && hasSeenRegieToast(stateRef.current, next.id)) {
          persist(markRegieToastAckPending(stateRef.current, next.id))
          void ack(next.id)
        }

        const current = showingRef.current
        if (current) {
          return
        }
        if (!next) return
        if (hasSeenRegieToast(stateRef.current, next.id)) {
          return
        }
        show(next)
      } catch {
        // réseau : on conserve l’état local et on reprend au poll suivant
      }
    }

    void poll()
    const id = window.setInterval(() => {
      void poll()
    }, POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
      if (hideTimer.current != null) window.clearTimeout(hideTimer.current)
    }
  }, [demo, key])

  return (
    <HypeFx coopstreamKey={coopstreamKey}>
      {demo ? null : (
        <OverlayDevTestButton
          label="Test toast"
          onClick={() =>
            setToast({ ...DEMO_TOAST, id: `demo-toast-${Date.now()}` })
          }
        />
      )}
      <div
        className={[
          "pointer-events-none relative h-full w-full select-none",
          isRebrand ? "overflow-visible" : "overflow-hidden",
        ].join(" ")}
      >
        <AnimatePresence mode="wait">
          {toast ? (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.28 }}
              onAnimationComplete={(definition) => {
                if (demo) return
                if (!isRegieToastEntranceComplete(definition)) return
                persistRef.current(
                  markRegieToastAckPending(stateRef.current, toast.id),
                )
                void ackRef.current(toast.id)
              }}
              className={
                isRebrand
                  ? "absolute inset-x-0 bottom-1 mx-auto w-[500px] max-w-[98%] overflow-visible"
                  : "absolute inset-x-0 bottom-4 mx-auto w-[380px] max-w-[94%]"
              }
            >
              {isRebrand ? (
                <OverlayRegieToastRebrand
                  visual={visual}
                  kicker="Notification"
                  title={toast.title}
                  message={toast.message}
                />
              ) : (
                <div className="relative overflow-hidden rounded-2xl bg-black/80 px-4 py-3 ring-1 ring-white/15 backdrop-blur-xl">
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-10 rounded-t-2xl blur-2xl"
                    style={{ backgroundImage: visual.topGlowGradient }}
                  />
                  <div className="relative min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/55">
                      {toast.toastType}
                    </div>
                    <div className="mt-1 truncate font-mono text-sm font-semibold text-white">
                      {toast.title}
                    </div>
                    {toast.message ? (
                      <div className="mt-1 text-xs text-white/70">{toast.message}</div>
                    ) : null}
                  </div>
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </HypeFx>
  )
}

function readSafeState(room: string): RegieToastAckState {
  if (typeof window === "undefined" || !room) {
    return { seenIds: [], displayedId: null, pendingAckId: null }
  }
  return readRegieToastAckState(room)
}

