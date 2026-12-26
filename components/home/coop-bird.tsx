"use client"

import * as React from "react"

import {
  BRANCH,
  PALETTE,
  SCALE,
  SEQUENCE,
  SPRITE_H,
  SPRITE_W,
  renderFrame,
  type FrameName,
} from "./pixel-bird"
import styles from "./coop-bird.module.css"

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
  offsetY = 0,
) {
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[y].length; x += 1) {
      const fill = colorFor(grid[y][x], beak)
      if (!fill) continue
      ctx.fillStyle = fill
      ctx.fillRect(x * SCALE, (y + offsetY) * SCALE, SCALE, SCALE)
    }
  }
}

export function CoopBird() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [reduceMotion, setReduceMotion] = React.useState(false)
  const [frame, setFrame] = React.useState<FrameName>("stand")
  const [beak, setBeak] = React.useState("#c2410c")

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => setReduceMotion(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  React.useEffect(() => {
    const read = () => {
      const next = getComputedStyle(document.documentElement)
        .getPropertyValue("--primary")
        .trim()
      if (next) setBeak(next)
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    })
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    if (reduceMotion) {
      setFrame("stand")
      return
    }
    let step = 0
    let timer = 0
    const tick = () => {
      step = (step + 1) % SEQUENCE.length
      setFrame(SEQUENCE[step].frame)
      timer = window.setTimeout(tick, SEQUENCE[step].ms)
    }
    timer = window.setTimeout(tick, SEQUENCE[0].ms)
    return () => window.clearTimeout(timer)
  }, [reduceMotion])

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const bird = renderFrame(reduceMotion ? "stand" : frame, beak)
    paint(ctx, BRANCH, beak)
    paint(ctx, bird, beak, frame === "hop" && !reduceMotion ? -2 : 0)
  }, [beak, frame, reduceMotion])

  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-frame={reduceMotion ? "stand" : frame}
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        width={SPRITE_W * SCALE}
        height={SPRITE_H * SCALE}
      />
    </div>
  )
}
