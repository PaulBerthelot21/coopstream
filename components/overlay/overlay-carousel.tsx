"use client"

import * as React from "react"
import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"
import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"

import type { Challenge } from "@/lib/types/challenge"

type OverlayCarouselProps = {
  challenges: Challenge[]
  preset?: OverlayPreset
}

const INTERVAL_MS = 5000

export function OverlayCarousel({ challenges, preset = "default" }: OverlayCarouselProps) {
  const [index, setIndex] = React.useState(0)
  const [paused, setPaused] = React.useState(false)
  const visual = getOverlayPresetTheme(preset)
  const cardClassName =
    preset === "lecalme"
      ? "relative flex w-full max-w-xl items-stretch gap-4 overflow-hidden rounded-2xl border-2 border-violet-400/70 bg-black/90 px-5 py-3 ring-1 ring-violet-300/35 backdrop-blur-md"
      : "relative flex w-full max-w-xl items-stretch gap-4 overflow-hidden rounded-2xl bg-black/80 px-5 py-3 ring-1 ring-white/10 backdrop-blur-xl"

  const ordered = React.useMemo(
    () =>
      [...challenges].sort(
        (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
      ),
    [challenges],
  )

  React.useEffect(() => {
    if (ordered.length === 0 || paused) return
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ordered.length)
    }, INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [ordered.length, paused])

  if (ordered.length === 0) return null

  const current = ordered[index] ?? ordered[0]

  if (preset === "lecalme-rebrand") {
    const bg = visual.assets?.backgroundUrl
    const accent = visual.accentColor ?? "#ffc4a8"
    const progress =
      typeof current.target === "number"
        ? Math.min(100, ((current.current ?? 0) / current.target) * 100)
        : 0

    return (
      <div
        className="relative flex items-center justify-center"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25 }}
            className="relative flex w-full max-w-xl items-stretch gap-4 overflow-hidden rounded-[28px] border-[3px] border-[#2a1f5c] bg-[#1a1035] px-5 py-3.5"
            style={{
              boxShadow:
                "0 0 0 1.5px rgba(236,240,255,0.9), 0 14px 36px rgba(0,0,0,0.55)",
            }}
          >
            {bg ? (
              <Image
                src={bg}
                alt=""
                fill
                priority
                className="object-cover"
                sizes="640px"
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 bg-[#0c061c]/50" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c061c]/45 via-transparent to-[#0c061c]/20" />

            {current.skinImageUrl && (
              <div className="relative z-10 hidden h-20 w-40 overflow-hidden rounded-2xl bg-black/35 ring-1 ring-white/15 sm:block">
                <Image
                  src={current.skinImageUrl}
                  alt={current.title}
                  fill
                  className="object-contain"
                />
              </div>
            )}
            <div className="relative z-10 flex flex-1 flex-col justify-center gap-2">
              <div className="flex w-full items-center gap-2">
                <div
                  className="h-[2px] min-w-[12px] flex-1 rounded-full"
                  style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                />
                <div
                  className="shrink-0 text-[11px] font-black uppercase leading-none tracking-[0.2em] text-white"
                  style={{ textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}
                >
                  Défi #{index + 1}/{ordered.length}
                </div>
                <div
                  className="h-[2px] min-w-[12px] flex-1 rounded-full"
                  style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                />
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <div
                  className="min-w-0 line-clamp-2 text-[16px] font-black tracking-tight text-white"
                  style={{ textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}
                >
                  {current.title}
                </div>
                {typeof current.target === "number" && (
                  <div className="shrink-0 text-right text-[12px] font-black tabular-nums text-white">
                    <div style={{ textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}>
                      {current.current ?? 0}/{current.target} {current.unit ?? ""}
                    </div>
                    <div className="mt-1.5 h-[8px] w-24 overflow-hidden rounded-full border border-white/85 bg-black/75">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${progress.toFixed(0)}%`,
                          backgroundImage: visual.progressGradient,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
              {current.reward && (
                <div className="flex items-center gap-2 text-[11px] font-medium text-white/80">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                  />
                  <span className="truncate">{current.reward}</span>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    )
  }

  return (
    <div
      className="relative flex items-center justify-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="pointer-events-none absolute inset-x-6 -top-4 h-12 rounded-full blur-2xl"
        style={{ backgroundImage: visual.topGlowGradient }}
      />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ duration: 0.25 }}
          className={cardClassName}
        >
          {current.skinImageUrl && (
            <div className="relative hidden h-20 w-40 overflow-hidden rounded-xl bg-black/60 ring-1 ring-white/10 sm:block">
              <Image
                src={current.skinImageUrl}
                alt={current.title}
                fill
                className="object-contain"
              />
            </div>
          )}
          <div className="flex flex-1 flex-col justify-center gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">
                  Défi #{index + 1}/{ordered.length}
                </div>
                <div className="mt-0.5 line-clamp-2 text-sm font-medium text-white">
                  {current.title}
                </div>
              </div>
              {typeof current.target === "number" && (
                <div className="shrink-0 rounded-md bg-black/35 px-2 py-1 text-right text-[12px] font-semibold text-white/95 ring-1 ring-white/15">
                  <div className="font-mono drop-shadow-[0_0_8px_rgba(0,0,0,0.65)]">
                    {current.current ?? 0}/{current.target}{" "}
                    {current.unit ?? ""}
                  </div>
                  <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(
                          100,
                          ((current.current ?? 0) / current.target) * 100,
                        ).toFixed(0)}%`,
                        backgroundImage: visual.progressGradient,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
            {current.reward && (
              <div className="mt-1 flex items-center gap-2 text-[11px] text-white/70">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                <span className="truncate">
                  {current.reward}
                </span>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
