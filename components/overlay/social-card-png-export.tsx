"use client"

import * as React from "react"
import { Globe, Instagram, Twitch, Youtube } from "lucide-react"

import type { OverlayPreset } from "@/lib/overlay/presets"
import { getOverlayPresetTheme } from "@/lib/overlay/presets"
import type { SocialCardSpec } from "@/lib/overlay/social-card-png"
import { SocialCard, TikTokIcon } from "@/components/overlay/overlay-social-card"

const ICONS = {
  youtube: <Youtube />,
  instagram: <Instagram />,
  tiktok: <TikTokIcon />,
  twitch: <Twitch />,
  website: <Globe />,
}

const PIXEL_RATIO = 4
const CARD_PAD = 18
const CARD_GAP = 12
const KEY_COLOR = "#ff00ff"

async function waitForCardPaint(root: HTMLElement) {
  const started = Date.now()
  while (Date.now() - started < 2500) {
    const images = [...root.querySelectorAll("img")]
    const ready = images.every((img) => img.complete && img.naturalWidth > 0)
    if (ready && (images.length > 0 || Date.now() - started > 200)) break
    await new Promise((resolve) => window.setTimeout(resolve, 40))
  }
  await document.fonts.ready
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

function punchKeyColor(image: ImageData) {
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0
    const g = data[i + 1] ?? 0
    const b = data[i + 2] ?? 0
    const magenta = Math.min(r, b) - g
    if (magenta > 28 && r > 140 && b > 140) {
      const strength = Math.min(1, (magenta - 28) / 80)
      data[i + 3] = Math.round((data[i + 3] ?? 0) * (1 - strength))
      if ((data[i + 3] ?? 0) === 0) {
        data[i] = 0
        data[i + 1] = 0
        data[i + 2] = 0
      }
    }
  }
}

async function captureCard(node: HTMLElement) {
  const { toBlob } = await import("html-to-image")
  const blob = await toBlob(node, {
    pixelRatio: PIXEL_RATIO,
    skipFonts: true,
    cacheBust: true,
    backgroundColor: KEY_COLOR,
    style: {
      position: "relative",
      left: "0",
      top: "0",
      transform: "none",
      margin: "0",
      background: KEY_COLOR,
      backgroundColor: KEY_COLOR,
    },
  })
  if (!blob) throw new Error("Export PNG impossible")
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement("canvas")
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext("2d", { alpha: true })
  if (!ctx) throw new Error("Export PNG impossible")
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0)
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  punchKeyColor(image)
  ctx.putImageData(image, 0, 0)
  const center = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data
  if ((center[3] ?? 0) < 10) throw new Error("Export PNG vide")
  return createImageBitmap(canvas)
}

function stitchCards(bitmaps: ImageBitmap[]) {
  const pad = CARD_PAD * PIXEL_RATIO
  const gap = CARD_GAP * PIXEL_RATIO
  const height = Math.max(...bitmaps.map((bitmap) => bitmap.height))
  const width = bitmaps.reduce((sum, bitmap, index) => sum + bitmap.width - (index === 0 ? 0 : pad * 2 - gap), 0)
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d", { alpha: true })
  if (!ctx) throw new Error("Export PNG impossible")
  ctx.clearRect(0, 0, width, height)
  let x = 0
  for (const bitmap of bitmaps) {
    ctx.drawImage(bitmap, x, Math.round((height - bitmap.height) / 2))
    x += bitmap.width - pad * 2 + gap
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Export PNG impossible"))), "image/png")
  })
}

export function SocialCardPngExport({
  cards,
  preset,
  onDone,
  onError,
}: {
  cards: SocialCardSpec[]
  preset: OverlayPreset
  onDone: (blob: Blob) => void
  onError: () => void
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const visual = getOverlayPresetTheme(preset)

  React.useEffect(() => {
    let cancel = false
    const run = async () => {
      const node = ref.current
      if (!node) return
      await waitForCardPaint(node)
      const slots = [...node.querySelectorAll<HTMLElement>("[data-social-card]")]
      const bitmaps: ImageBitmap[] = []
      for (const slot of slots) bitmaps.push(await captureCard(slot))
      if (cancel) return
      const first = bitmaps[0]
      if (!first) throw new Error("Export PNG impossible")
      const blob = bitmaps.length === 1 ? await new Promise<Blob>((resolve, reject) => {
        const canvas = document.createElement("canvas")
        canvas.width = first.width
        canvas.height = first.height
        const ctx = canvas.getContext("2d", { alpha: true })
        if (!ctx) {
          reject(new Error("Export PNG impossible"))
          return
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(first, 0, 0)
        canvas.toBlob((result) => (result ? resolve(result) : reject(new Error("Export PNG impossible"))), "image/png")
      }) : await stitchCards(bitmaps)
      if (cancel) return
      onDone(blob)
    }
    void run().catch(() => {
      if (!cancel) onError()
    })
    return () => {
      cancel = true
    }
  }, [cards, onDone, onError, preset])

  return (
    <div
      ref={ref}
      aria-hidden
      style={{
        position: "fixed",
        left: -4000,
        top: 0,
        display: "flex",
        alignItems: "stretch",
        gap: CARD_GAP,
        background: "transparent",
        pointerEvents: "none",
      }}
    >
      {cards.map((card) => (
        <div key={card.platform} data-social-card style={{ width: 380, padding: CARD_PAD, boxSizing: "content-box", background: KEY_COLOR }}>
          <SocialCard
            instant
            label={card.label}
            handle={card.handle}
            icon={ICONS[card.platform]}
            delay={0}
            toneKey={card.tone}
            marbleBg={visual.assets?.backgroundUrl}
            accent={visual.accentColor ?? "var(--primary)"}
            panelClassName={visual.panelClassName}
          />
        </div>
      ))}
    </div>
  )
}
