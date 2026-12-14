"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Flame } from "lucide-react"

import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"
import { useOverlayTestEvent } from "@/lib/overlay/use-overlay-test-event"
import { playAlertSound } from "@/lib/overlay/play-alert-sound"
import { HypeFx } from "@/components/overlay/hype-fx"

const TOAST_MS = 6_000

export function OverlayNewGageToast({
  coopstreamKey,
  preset = "default",
}: {
  coopstreamKey?: string
  preset?: OverlayPreset
}) {
  const [toast, setToast] = React.useState<{ id: string; text: string } | null>(null)
  const visual = getOverlayPresetTheme(preset)

  useOverlayTestEvent(
    "gage",
    (event) => {
      setToast({ id: event.id, text: event.displayName })
      playAlertSound({ kind: "alert", volume: 0.75 })
    },
    coopstreamKey,
  )

  React.useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), TOAST_MS)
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
                <div className="relative flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/20 ring-1 ring-red-300/30">
                    <Flame className="h-5 w-5 text-orange-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/55">
                      Gage
                    </div>
                    <div className="mt-1 truncate font-mono text-sm font-semibold text-white">
                      {toast.text}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </HypeFx>
  )
}
