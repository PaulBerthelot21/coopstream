"use client"

import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"

import type { GageSnapshot } from "@/lib/overlay/gage"
import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"

/** Gage tiré par la roue : visible uniquement tant qu’il est en cours. */
export function OverlayGageCard({
  snapshot,
  preset = "default",
}: {
  snapshot: GageSnapshot | null
  preset?: OverlayPreset
}) {
  const gage = snapshot?.pending ?? null
  const visual = getOverlayPresetTheme(preset)

  if (preset === "lecalme-rebrand") {
    const bg = visual.assets?.backgroundUrl
    const accent = visual.accentColor ?? "#ffc4a8"

    return (
      <AnimatePresence mode="popLayout" initial={false}>
        {gage ? (
          <motion.div
            key={gage.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="relative flex w-full max-w-xl items-center gap-3 overflow-hidden rounded-[28px] border-[3px] border-[#2a1f5c] bg-[#1a1035] px-5 py-3.5"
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
            <span
              className="relative z-10 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#1a1035]"
              style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
            >
              À faire
            </span>
            <span
              className="relative z-10 line-clamp-2 min-w-0 text-[16px] font-black tracking-tight text-white"
              style={{ textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}
            >
              {gage.text}
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    )
  }

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {gage ? (
        <motion.div
          key={gage.id}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="flex w-full max-w-xl items-center gap-3 rounded-2xl bg-black/80 px-5 py-3 ring-1 ring-amber-400/50 backdrop-blur-xl"
        >
          <span className="shrink-0 rounded-md bg-amber-500/20 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
            À faire
          </span>
          <span className="line-clamp-2 min-w-0 text-sm font-medium text-white">
            {gage.text}
          </span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
