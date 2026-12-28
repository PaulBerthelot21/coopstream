"use client"

import * as React from "react"

import {
  BRANCH,
  PALETTE,
  SEQUENCE,
  SPRITE_H,
  SPRITE_W,
  renderFrame,
  type FrameName,
} from "@/components/home/pixel-bird"

export type DsBirdMood = "idle" | "alert" | "sleep" | "cheer" | "listen" | "watch" | "wait"

const MOOD_SEQUENCE: Record<DsBirdMood, { frame: FrameName; ms: number }[]> = {
  idle: SEQUENCE,
  alert: [
    { frame: "stand", ms: 220 },
    { frame: "hop", ms: 140 },
    { frame: "flap", ms: 120 },
    { frame: "flap", ms: 140 },
    { frame: "stand", ms: 180 },
    { frame: "blink", ms: 90 },
  ],
  sleep: [
    { frame: "stand", ms: 900 },
    { frame: "blink", ms: 400 },
  ],
  cheer: [
    { frame: "hop", ms: 140 },
    { frame: "flap", ms: 120 },
    { frame: "hop", ms: 140 },
    { frame: "stand", ms: 200 },
    { frame: "blink", ms: 90 },
  ],
  listen: [
    { frame: "stand", ms: 360 },
    { frame: "blink", ms: 110 },
    { frame: "stand", ms: 280 },
    { frame: "hop", ms: 120 },
  ],
  watch: [
    { frame: "stand", ms: 1600 },
    { frame: "blink", ms: 140 },
    { frame: "stand", ms: 1100 },
  ],
  wait: [
    { frame: "stand", ms: 240 },
    { frame: "hop", ms: 120 },
    { frame: "stand", ms: 180 },
    { frame: "hop", ms: 120 },
    { frame: "stand", ms: 280 },
    { frame: "blink", ms: 90 },
  ],
}

function colorFor(key: string, beak: string) {
  if (key === "." || key === "") return null
  if (key.startsWith("#")) return key
  if (key === PALETTE.o || key === beak) return beak
  return PALETTE[key as keyof typeof PALETTE] ?? key
}

function paint(
  ctx: CanvasRenderingContext2D,
  grid: string[][],
  beak: string,
  pixel: number,
  offsetY = 0,
) {
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[y].length; x += 1) {
      const fill = colorFor(grid[y][x], beak)
      if (!fill) continue
      ctx.fillStyle = fill
      ctx.fillRect(x * pixel, (y + offsetY) * pixel, pixel, pixel)
    }
  }
}

export function DsBird({
  mood = "idle",
  pixel = 3,
  perch = true,
  className,
  title = "Mascotte CoopStream",
}: {
  mood?: DsBirdMood
  pixel?: number
  perch?: boolean
  className?: string
  title?: string
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [reduceMotion, setReduceMotion] = React.useState(false)
  const [frame, setFrame] = React.useState<FrameName>("stand")
  const beak = "#c2410c"
  const sequence = MOOD_SEQUENCE[mood]

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduceMotion(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  React.useEffect(() => {
    if (reduceMotion) {
      setFrame(mood === "sleep" ? "blink" : "stand")
      return
    }
    let step = 0
    let timer = 0
    const tick = () => {
      step = (step + 1) % sequence.length
      setFrame(sequence[step].frame)
      timer = window.setTimeout(tick, sequence[step].ms)
    }
    timer = window.setTimeout(tick, sequence[0].ms)
    return () => window.clearTimeout(timer)
  }, [mood, reduceMotion, sequence])

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const bird = renderFrame(reduceMotion ? (mood === "sleep" ? "blink" : "stand") : frame, beak)
    if (perch) paint(ctx, BRANCH, beak, pixel)
    paint(ctx, bird, beak, pixel, frame === "hop" && !reduceMotion ? -2 : 0)
  }, [beak, frame, mood, perch, pixel, reduceMotion])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      width={SPRITE_W * pixel}
      height={SPRITE_H * pixel}
      role="img"
      aria-label={title}
      style={{ imageRendering: "pixelated", display: "block" }}
    />
  )
}
