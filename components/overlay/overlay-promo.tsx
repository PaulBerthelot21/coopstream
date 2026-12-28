"use client"

import * as React from "react"

import { OverlayDevTestButton, OverlayPromoCard } from "@/components/overlay/overlay-promo-card"
import {
  PROMO_DEFAULT_DURATION_MS,
  PROMO_DEFAULT_INTERVAL_MS,
} from "@/lib/overlay/promo"
import type { OverlayPreset } from "@/lib/overlay/presets"
import type { PromoCarouselItem } from "@/lib/overlay/promo-carousel"

type CarouselResponse = {
  items?: PromoCarouselItem[]
  link?: string | null
  cta?: string | null
}

const POLL_MS = 4000

const DEMO_ITEMS: PromoCarouselItem[] = [
  {
    id: "demo-0",
    message: "abonne-toi",
    durationMs: 5_000,
    intervalMs: 12_000,
  },
  {
    id: "demo-1",
    message: "rediffs sur YouTube",
    durationMs: 5_000,
    intervalMs: 12_000,
  },
]

export function OverlayPromo({
  coopstreamKey,
  preset = "default",
  demo = false,
}: {
  coopstreamKey?: string
  preset?: OverlayPreset
  demo?: boolean
}) {
  const [items, setItems] = React.useState<PromoCarouselItem[]>(demo ? DEMO_ITEMS : [])
  const [link, setLink] = React.useState<string | null>(demo ? "https://youtube.com" : null)
  const [cta, setCta] = React.useState<string | null>(demo ? "Voir les rediffs" : null)
  const [visible, setVisible] = React.useState(demo)
  const [index, setIndex] = React.useState(0)
  const [devTick, setDevTick] = React.useState(0)
  const key = coopstreamKey?.trim() ?? ""
  const itemsRef = React.useRef(items)
  const indexRef = React.useRef(0)

  React.useEffect(() => {
    itemsRef.current = items
  }, [items])

  React.useEffect(() => {
    if (demo || !key) return
    let alive = true

    const load = async () => {
      try {
        const qp = new URLSearchParams({ coopstreamKey: key })
        const res = await fetch(`/api/overlay/promo-carousel?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok || !alive) return
        const data = (await res.json()) as CarouselResponse
        if (!alive) return
        setItems(Array.isArray(data.items) ? data.items : [])
        setLink(data.link?.trim() || null)
        setCta(data.cta?.trim() || null)
      } catch {
        // overlay reste silencieux
      }
    }

    void load()
    const id = window.setInterval(() => void load(), POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [demo, key])

  const itemsKey = items.map((item) => `${item.id}:${item.message}:${item.durationMs}:${item.intervalMs}`).join("|")

  React.useEffect(() => {
    if (items.length === 0) {
      setVisible(false)
      indexRef.current = 0
      setIndex(0)
      return
    }

    if (demo) {
      indexRef.current = 0
      setIndex(0)
      setVisible(true)
      return
    }

    let hideTimer: number | undefined
    let waitTimer: number | undefined
    let cancelled = false
    indexRef.current = indexRef.current % items.length

    const showAt = (nextIndex: number) => {
      const list = itemsRef.current
      if (list.length === 0) return
      const idx = ((nextIndex % list.length) + list.length) % list.length
      const item = list[idx]
      indexRef.current = idx
      setIndex(idx)
      setVisible(true)
      if (hideTimer) window.clearTimeout(hideTimer)
      hideTimer = window.setTimeout(() => {
        setVisible(false)
      }, item?.durationMs || PROMO_DEFAULT_DURATION_MS)
    }

    const scheduleNext = () => {
      const list = itemsRef.current
      const item = list[indexRef.current] ?? list[0]
      const durationMs = item?.durationMs || PROMO_DEFAULT_DURATION_MS
      const intervalMs = item?.intervalMs || PROMO_DEFAULT_INTERVAL_MS
      waitTimer = window.setTimeout(() => {
        if (cancelled) return
        showAt(indexRef.current + 1)
        scheduleNext()
      }, Math.max(intervalMs, durationMs + 500))
    }

    showAt(indexRef.current)
    scheduleNext()
    return () => {
      cancelled = true
      if (hideTimer) window.clearTimeout(hideTimer)
      if (waitTimer) window.clearTimeout(waitTimer)
    }
  }, [demo, items.length, itemsKey, devTick])

  const current = items[index] ?? items[0] ?? null

  return (
    <>
      {demo ? null : (
        <OverlayDevTestButton
          label="Test carrousel"
          onClick={() => {
            setItems(DEMO_ITEMS)
            setLink("https://youtube.com")
            setCta("Voir les rediffs")
            indexRef.current = 0
            setIndex(0)
            setDevTick((value) => value + 1)
          }}
        />
      )}
      <OverlayPromoCard
        visible={visible}
        cardKey={current?.id ?? "carousel"}
        message={current?.message ?? ""}
        cta={cta}
        link={link}
        preset={preset}
      />
    </>
  )
}
