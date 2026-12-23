"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"

import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"
import { HypeFx } from "@/components/overlay/hype-fx"
import { useRegieEventSub } from "@/lib/overlay/use-regie-eventsub"
import type { RegieToastPayload } from "@/lib/regie/types"

const POLL_MS = 800
const STORAGE_PREFIX = "coopstream-regie-toast:"

type StoredToast = {
  id: string
  playingAt: number
  durationMs: number
}

function storageKey(room: string) {
  return `${STORAGE_PREFIX}${room}`
}

function readStored(room: string): StoredToast | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(room))
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredToast
    if (!parsed?.id || !parsed.playingAt || !parsed.durationMs) return null
    return parsed
  } catch {
    return null
  }
}

function writeStored(room: string, value: StoredToast | null) {
  try {
    if (!value) window.sessionStorage.removeItem(storageKey(room))
    else window.sessionStorage.setItem(storageKey(room), JSON.stringify(value))
  } catch {
    // ignore
  }
}

export function OverlayRegieToast({
  coopstreamKey,
  channel,
  preset = "default",
}: {
  coopstreamKey?: string
  channel?: string
  preset?: OverlayPreset
}) {
  const [toast, setToast] = React.useState<RegieToastPayload | null>(null)
  const visual = getOverlayPresetTheme(preset)
  const key = coopstreamKey?.trim() ?? ""
  const showingRef = React.useRef<RegieToastPayload | null>(null)
  const hideTimer = React.useRef<number | null>(null)
  const ackRef = React.useRef<(eventId: string) => Promise<void>>(async () => {})
  const displayedIds = React.useRef(new Set<string>())

  useRegieEventSub({ coopstreamKey: key, channel, enabled: Boolean(key) })

  React.useEffect(() => {
    showingRef.current = toast
  }, [toast])

  React.useEffect(() => {
    if (!key) return
    let alive = true

    const ack = async (eventId: string) => {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        try {
          const res = await fetch("/api/overlay/regie-toast", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ coopstreamKey: key, eventId }),
          })
          if (res.ok || res.status === 409) return
        } catch {
          // retry
        }
        await new Promise((resolve) => window.setTimeout(resolve, 300 * (attempt + 1)))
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
        writeStored(key, null)
        return
      }
      setToast(next)
      writeStored(key, {
        id: next.id,
        playingAt: next.displayedAt ?? Date.now(),
        durationMs: next.durationMs,
      })
      if (hideTimer.current != null) window.clearTimeout(hideTimer.current)
      hideTimer.current = window.setTimeout(() => {
        setToast((current) => (current?.id === next.id ? null : current))
        writeStored(key, null)
      }, Math.max(remaining, 0) || next.durationMs)
    }

    const poll = async () => {
      try {
        const qp = new URLSearchParams({ coopstreamKey: key })
        const res = await fetch(`/api/overlay/regie-toast?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok || !alive) return
        const data = (await res.json()) as { toast: RegieToastPayload | null }
        const next = data.toast
        const current = showingRef.current
        if (current) {
          if (next && next.id === current.id && next.displayedAt == null) {
            if (displayedIds.current.has(current.id)) {
              void ack(current.id)
            }
          }
          return
        }
        if (!next) {
          const stored = readStored(key)
          if (stored && Date.now() < stored.playingAt + stored.durationMs) {
            return
          }
          writeStored(key, null)
          return
        }
        show(next)
      } catch {
        // réseau : on conserve le toast en cours
      }
    }

    const stored = readStored(key)
    if (stored) {
      const remaining = stored.playingAt + stored.durationMs - Date.now()
      if (remaining <= 0) writeStored(key, null)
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
  }, [key])

  return (
    <HypeFx coopstreamKey={coopstreamKey}>
      <div className="pointer-events-none relative h-full w-full select-none overflow-hidden">
        <AnimatePresence mode="wait">
          {toast ? (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.28 }}
              onAnimationComplete={() => {
                displayedIds.current.add(toast.id)
                void ackRef.current(toast.id)
              }}
              className="absolute inset-x-0 bottom-4 mx-auto w-[380px] max-w-[94%]"
            >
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
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </HypeFx>
  )
}
