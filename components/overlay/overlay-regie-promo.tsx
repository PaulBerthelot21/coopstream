"use client"

import * as React from "react"

import { OverlayDevTestButton, OverlayPromoCard } from "@/components/overlay/overlay-promo-card"
import type { OverlayPreset } from "@/lib/overlay/presets"
import type { RegieToastPayload } from "@/lib/regie/types"

type RoomResponse = {
  promoLink?: string | null
  promoCta?: string | null
}

const ROOM_POLL_MS = 4000
const PROGRAM_POLL_MS = 800

const DEMO_PROMO: RegieToastPayload = {
  id: "demo-promo",
  sessionId: "demo",
  templateId: "demo",
  toastType: "custom",
  title: "Promo",
  message: "abonne-toi",
  durationMs: 6_000,
  kind: "promo",
  source: "twitch",
  firedAt: 0,
  playingAt: 0,
  displayedAt: null,
  remainingMs: 6_000,
}

export function OverlayRegiePromo({
  coopstreamKey,
  preset = "default",
  demo = false,
}: {
  coopstreamKey?: string
  preset?: OverlayPreset
  demo?: boolean
}) {
  const [promo, setPromo] = React.useState<RegieToastPayload | null>(demo ? DEMO_PROMO : null)
  const [visible, setVisible] = React.useState(demo)
  const [link, setLink] = React.useState<string | null>(demo ? "https://youtube.com" : null)
  const [cta, setCta] = React.useState<string | null>(demo ? "Voir les rediffs" : null)
  const key = coopstreamKey?.trim() ?? ""

  React.useEffect(() => {
    if (demo || !key) return
    let alive = true

    const load = async () => {
      try {
        const res = await fetch(`/api/coopstream/rooms/${encodeURIComponent(key)}`, {
          cache: "no-store",
        })
        if (!res.ok || !alive) return
        const data = (await res.json()) as RoomResponse
        if (!alive) return
        setLink(data.promoLink?.trim() || null)
        setCta(data.promoCta?.trim() || null)
      } catch {
        // overlay reste silencieux
      }
    }

    void load()
    const id = window.setInterval(() => void load(), ROOM_POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [demo, key])

  React.useEffect(() => {
    if (demo || !key) return
    let alive = true

    const poll = async () => {
      try {
        const qp = new URLSearchParams({ coopstreamKey: key })
        const res = await fetch(`/api/overlay/regie-promo?${qp.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok || !alive) return
        const data = (await res.json()) as { promo?: RegieToastPayload | null }
        if (!alive) return
        const next = data.promo ?? null
        if (next && next.kind !== "promo") {
          setPromo(null)
          return
        }
        setPromo(next)
        if (next?.id) {
          void fetch("/api/overlay/regie-promo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ coopstreamKey: key, eventId: next.id }),
          })
        }
      } catch {
        // réseau : on reprend au poll suivant
      }
    }

    void poll()
    const id = window.setInterval(() => void poll(), PROGRAM_POLL_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [demo, key])

  const promoId = promo?.id ?? null
  const promoRef = React.useRef(promo)
  promoRef.current = promo

  React.useEffect(() => {
    if (demo) return
    const current = promoRef.current
    if (!promoId || !current) {
      setVisible(false)
      return
    }
    setVisible(true)
    const remaining =
      typeof current.remainingMs === "number" ? current.remainingMs : current.durationMs
    const hideTimer = window.setTimeout(() => {
      setVisible(false)
    }, Math.max(remaining, 0) || current.durationMs)
    return () => window.clearTimeout(hideTimer)
  }, [demo, promoId])

  const message = promo?.message || promo?.title || ""

  return (
    <>
      {demo ? null : (
        <OverlayDevTestButton
          label="Test promotion"
          onClick={() => {
            setPromo({ ...DEMO_PROMO, id: `demo-promo-${Date.now()}` })
            setLink("https://youtube.com")
            setCta("Voir les rediffs")
            setVisible(true)
          }}
        />
      )}
      <OverlayPromoCard
        visible={visible}
        cardKey={promo?.id ?? "promo"}
        message={message}
        cta={cta}
        link={link}
        preset={preset}
      />
    </>
  )
}
