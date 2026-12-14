"use client"

import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"

import type { ClipItem } from "@/lib/overlay/clips"
import {
  CLIPS_CHANNEL,
  CLIPS_STORAGE_KEY,
} from "@/lib/overlay/clips"
import { HypeFx } from "@/components/overlay/hype-fx"

const POLL_MS = 1500

export function OverlayClipsWall({
  coopstreamKey,
}: {
  coopstreamKey?: string
}) {
  const [items, setItems] = React.useState<ClipItem[]>([])
  const [active, setActive] = React.useState<ClipItem | null>(null)
  const knownIdsRef = React.useRef<Set<string>>(new Set())

  const pushLocal = React.useCallback((item: ClipItem) => {
    if (knownIdsRef.current.has(item.id)) return
    knownIdsRef.current.add(item.id)
    setItems((prev) => [item, ...prev].slice(0, 12))
    setActive(item)
  }, [])

  React.useEffect(() => {
    if (!active) return
    const t = window.setTimeout(() => setActive(null), 7000)
    return () => window.clearTimeout(t)
  }, [active])

  React.useEffect(() => {
    const scope = coopstreamKey?.trim() ?? ""

    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel(CLIPS_CHANNEL)
      bc.onmessage = (ev) => {
        const item = ev.data as ClipItem
        if (item?.id && item?.url) pushLocal(item)
      }
    } catch {
      // ignore
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== CLIPS_STORAGE_KEY || !ev.newValue) return
      try {
        pushLocal(JSON.parse(ev.newValue) as ClipItem)
      } catch {
        // ignore
      }
    }
    window.addEventListener("storage", onStorage)

    const poll = async () => {
      if (!scope) return
      try {
        const res = await fetch(
          `/api/overlay/clips?coopstreamKey=${encodeURIComponent(scope)}`,
          { cache: "no-store" },
        )
        if (!res.ok) return
        const data = (await res.json()) as { items?: ClipItem[] }
        const list = data.items ?? []
        for (const item of list.slice().reverse()) {
          if (!knownIdsRef.current.has(item.id)) pushLocal(item)
        }
      } catch {
        // ignore
      }
    }

    void poll()
    const id = window.setInterval(() => {
      void poll()
    }, POLL_MS)

    return () => {
      window.clearInterval(id)
      window.removeEventListener("storage", onStorage)
      try {
        bc?.close()
      } catch {
        // ignore
      }
    }
  }, [coopstreamKey, pushLocal])

  return (
    <HypeFx coopstreamKey={coopstreamKey}>
      <div className="pointer-events-none relative h-full w-full select-none overflow-hidden">
        <div className="absolute inset-x-0 top-0 z-10 flex gap-2 overflow-hidden p-3">
          {items.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-black/50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt="" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>

        <AnimatePresence>
          {active ? (
            <motion.div
              key={active.id}
              initial={{ opacity: 0, scale: 0.92, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.04, y: -20 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex items-center justify-center p-8"
            >
              <div className="relative w-full max-w-[720px] overflow-hidden rounded-3xl border border-white/20 bg-black/80 shadow-[0_20px_80px_rgba(0,0,0,0.55)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={active.url}
                  alt={active.caption}
                  className="max-h-[70vh] w-full object-contain"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-5 py-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/55">
                    TV zapping · {active.from}
                  </div>
                  <div className="mt-1 text-lg font-semibold text-white">
                    {active.caption}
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
