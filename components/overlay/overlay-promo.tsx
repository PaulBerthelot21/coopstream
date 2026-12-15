"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"

import {
  PROMO_DEFAULT_DURATION_MS,
  PROMO_DEFAULT_INTERVAL_MS,
  promoConfigFromRoom,
  type PromoConfig,
} from "@/lib/overlay/promo"

type RoomResponse = {
  promoEnabled?: boolean | null
  promoMessage?: string | null
  promoLink?: string | null
  promoCta?: string | null
  promoIntervalMs?: number | null
  promoDurationMs?: number | null
}

const ROOM_POLL_MS = 4000

const DEMO_CONFIG: PromoConfig = {
  enabled: true,
  messages: ["abonne-toi", "rediffs sur YouTube"],
  link: "https://youtube.com",
  cta: "Voir les rediffs",
  intervalMs: 12_000,
  durationMs: 5_000,
}

export function OverlayPromo({
  coopstreamKey,
  demo = false,
}: {
  coopstreamKey?: string
  demo?: boolean
}) {
  const [config, setConfig] = React.useState<PromoConfig | null>(demo ? DEMO_CONFIG : null)
  const [visible, setVisible] = React.useState(demo)
  const [messageIndex, setMessageIndex] = React.useState(0)
  const cycleRef = React.useRef(0)

  React.useEffect(() => {
    if (demo || !coopstreamKey?.trim()) return
    let alive = true

    const load = async () => {
      try {
        const res = await fetch(
          `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey.trim())}`,
          { cache: "no-store" },
        )
        if (!res.ok || !alive) return
        const data = (await res.json()) as RoomResponse
        if (!alive) return
        setConfig(promoConfigFromRoom(data))
      } catch {
        // ignore — overlay stays silent
      }
    }

    void load()
    const id = window.setInterval(() => void load(), ROOM_POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [coopstreamKey, demo])

  const enabled = Boolean(config?.enabled)
  const messagesKey = config?.messages.join("\n") ?? ""
  const intervalMs = config?.intervalMs ?? PROMO_DEFAULT_INTERVAL_MS
  const durationMs = config?.durationMs ?? PROMO_DEFAULT_DURATION_MS
  const messageCount = config?.messages.length ?? 0

  React.useEffect(() => {
    if (!enabled || messageCount === 0) {
      setVisible(false)
      return
    }

    let hideTimer: number | undefined

    const showOnce = () => {
      if (hideTimer) window.clearTimeout(hideTimer)
      const idx = cycleRef.current % messageCount
      cycleRef.current += 1
      setMessageIndex(idx)
      setVisible(true)
      hideTimer = window.setTimeout(() => {
        setVisible(false)
      }, durationMs)
    }

    // Première apparition rapide après chargement, puis rythme d’intervalle.
    showOnce()
    const showTimer = window.setInterval(showOnce, intervalMs)

    return () => {
      if (hideTimer) window.clearTimeout(hideTimer)
      window.clearInterval(showTimer)
    }
  }, [enabled, messagesKey, messageCount, intervalMs, durationMs])

  const message = config?.messages[messageIndex] ?? config?.messages[0] ?? ""
  const showCta = Boolean(config?.cta || config?.link)

  return (
    <div className="pointer-events-none flex h-full w-full items-end justify-center pb-10">
      <AnimatePresence>
        {visible && message ? (
          <motion.div
            key={`${messageIndex}-${message}`}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-w-[min(720px,92vw)] flex-col items-center gap-3 rounded-2xl bg-black/55 px-8 py-5 text-center text-white shadow-[0_12px_40px_rgba(0,0,0,0.35)] ring-1 ring-white/15 backdrop-blur-md"
          >
            <p className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              {message}
            </p>
            {showCta ? (
              <div className="flex flex-col items-center gap-1">
                {config?.cta ? (
                  <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium tracking-wide text-white">
                    {config.cta}
                  </span>
                ) : null}
                {config?.link ? (
                  <span className="max-w-full truncate text-xs text-white/70">
                    {config.link.replace(/^https?:\/\//i, "")}
                  </span>
                ) : null}
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
