"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"

import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"
import { HypeFx } from "@/components/overlay/hype-fx"
import { useRegieEventSub } from "@/lib/overlay/use-regie-eventsub"
import type { RegieToastPayload } from "@/lib/regie/types"

const POLL_MS = 1200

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
  const seenRef = React.useRef(new Set<string>())

  useRegieEventSub({ coopstreamKey: key, channel, enabled: Boolean(key) })

  React.useEffect(() => {
    if (!key) return
    let alive = true

    const ack = (eventId: string) => {
      void fetch("/api/overlay/regie-toast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coopstreamKey: key, eventId }),
      }).catch(() => {})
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
        if (!next) return
        if (seenRef.current.has(next.id)) {
          ack(next.id)
          return
        }
        seenRef.current.add(next.id)
        setToast(next)
        ack(next.id)
      } catch {
        // ignore
      }
    }

    void poll()
    const id = window.setInterval(() => {
      void poll()
    }, POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [key])

  React.useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.durationMs)
    return () => window.clearTimeout(t)
  }, [toast])

  return (
    <HypeFx coopstreamKey={coopstreamKey}>
      <div className="pointer-events-none relative h-full w-full select-none overflow-hidden">
        <AnimatePresence mode="popLayout">
          {toast ? (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.28 }}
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
