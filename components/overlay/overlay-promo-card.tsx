"use client"

import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"

import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"

export function OverlayPromoCard({
  visible,
  cardKey,
  message,
  cta,
  link,
  preset = "default",
}: {
  visible: boolean
  cardKey: string
  message: string
  cta?: string | null
  link?: string | null
  preset?: OverlayPreset
}) {
  const showCta = Boolean(cta || link)
  const visual = getOverlayPresetTheme(preset)
  const isRebrand = preset === "lecalme-rebrand"
  const accent = visual.accentColor ?? "#ffc4a8"
  const bg = visual.assets?.backgroundUrl

  return (
    <div className="pointer-events-none flex h-full w-full items-end justify-center pb-10">
      <AnimatePresence>
        {visible && message ? (
          isRebrand ? (
            <motion.div
              key={cardKey}
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex w-[min(760px,92vw)] flex-col items-center overflow-hidden rounded-[28px] border-[3px] border-[#2a1f5c] bg-[#1a1035] px-10 py-6 text-center text-white"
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
                  sizes="760px"
                />
              ) : null}
              <div className="pointer-events-none absolute inset-0 bg-[#0c061c]/50" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0c061c]/45 via-transparent to-[#0c061c]/20" />
              <div className="relative z-10 flex w-full max-w-[92%] items-center gap-2.5">
                <div
                  className="h-[2px] min-w-[18px] flex-1 rounded-full"
                  style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                />
                <div
                  className="shrink-0 text-[12px] font-black uppercase leading-none tracking-[0.22em] text-white"
                  style={{ textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}
                >
                  Promotion
                </div>
                <div
                  className="h-[2px] min-w-[18px] flex-1 rounded-full"
                  style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                />
              </div>
              <p
                className="relative z-10 mt-3 text-balance text-3xl font-black tracking-tight sm:text-4xl"
                style={{ textShadow: "0 3px 14px rgba(0,0,0,0.9)" }}
              >
                {message}
              </p>
              {showCta ? (
                <div className="relative z-10 mt-3 flex flex-col items-center gap-1.5">
                  {cta ? (
                    <span
                      className="rounded-full px-4 py-1.5 text-sm font-black tracking-wide text-[#1a1035]"
                      style={{ backgroundColor: accent, boxShadow: `0 0 12px ${accent}` }}
                    >
                      {cta}
                    </span>
                  ) : null}
                  {link ? (
                    <span className="max-w-full truncate text-xs font-semibold text-white/80">
                      {link.replace(/^https?:\/\//i, "")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </motion.div>
          ) : (
            <motion.div
              key={cardKey}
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
                  {cta ? (
                    <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium tracking-wide text-white">
                      {cta}
                    </span>
                  ) : null}
                  {link ? (
                    <span className="max-w-full truncate text-xs text-white/70">
                      {link.replace(/^https?:\/\//i, "")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </motion.div>
          )
        ) : null}
      </AnimatePresence>
    </div>
  )
}

const IS_DEV = process.env.NODE_ENV !== "production"

export function OverlayDevTestButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  if (!IS_DEV) return null
  return (
    <button
      type="button"
      onClick={onClick}
      className="pointer-events-auto fixed left-4 top-4 z-[9999] rounded-lg bg-black/60 px-3 py-2 text-xs font-medium text-white ring-1 ring-white/20 backdrop-blur hover:bg-black/75"
    >
      {label}
    </button>
  )
}
