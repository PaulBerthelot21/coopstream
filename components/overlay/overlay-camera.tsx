"use client"

import * as React from "react"
import { Camera } from "lucide-react"
import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"

const FRAME_PX = 20
const OUTER_RADIUS = 64
const VIEW = 1000

function roundedRectPath(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  return [
    `M ${x + rr} ${y}`,
    `H ${x + w - rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + w} ${y + rr}`,
    `V ${y + h - rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}`,
    `H ${x + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x} ${y + h - rr}`,
    `V ${y + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + rr} ${y}`,
    "Z",
  ].join(" ")
}

export function OverlayCamera({
  aspect = "1/1",
  preset = "default",
}: {
  aspect?: "16/9" | "4/3" | "1/1" | "9/16"
  preset?: OverlayPreset
}) {
  const visual = getOverlayPresetTheme(preset)
  const marbleBg = visual.assets?.backgroundUrl
  const accent = visual.accentColor ?? "#ffc4a8"
  const isRebrand = preset === "lecalme-rebrand"
  const patternId = React.useId().replace(/:/g, "")
  const frame = (FRAME_PX / 520) * VIEW
  const outerR = (OUTER_RADIUS / 520) * VIEW
  const hole = VIEW - frame * 2
  /* Concentrique : épaisseur constante dans les coins (inner = outer - frame) */
  const innerR = Math.max(0, outerR - frame)
  const framePath = `${roundedRectPath(0, 0, VIEW, VIEW, outerR)} ${roundedRectPath(frame, frame, hole, hole, innerR)}`

  const aspectClass =
    aspect === "16/9"
      ? "aspect-[16/9]"
      : aspect === "4/3"
        ? "aspect-[4/3]"
        : aspect === "9/16"
          ? "aspect-[9/16]"
          : "aspect-square"

  if (isRebrand) {
    return (
      <div className="pointer-events-none relative flex h-full w-full select-none items-center justify-center">
        <div className={`relative w-full max-h-full ${aspectClass}`}>
          {/* Contour Bryan + lueur douce */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 border-[3px] border-[#2a1f5c]"
            style={{
              borderRadius: OUTER_RADIUS,
              boxShadow: [
                "0 0 0 1.5px rgba(236,240,255,0.95)",
                `0 0 18px ${accent}55`,
                `0 0 36px ${accent}28`,
                "0 14px 36px rgba(0,0,0,0.55)",
                "inset 0 0 0 1px rgba(236,240,255,0.55)",
                `inset 0 0 14px ${accent}22`,
              ].join(", "),
            }}
          />

          {/* Cadre marbre SVG : coins intérieurs explicitement arrondis */}
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox={`0 0 ${VIEW} ${VIEW}`}
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <pattern
                id={patternId}
                patternUnits="userSpaceOnUse"
                x="0"
                y="0"
                width={VIEW}
                height={VIEW}
              >
                <rect width={VIEW} height={VIEW} fill="#1a1035" />
                {marbleBg ? (
                  <image
                    href={marbleBg}
                    x="0"
                    y="0"
                    width={VIEW}
                    height={VIEW}
                    preserveAspectRatio="xMidYMid slice"
                  />
                ) : null}
                <rect width={VIEW} height={VIEW} fill="rgba(12,6,28,0.4)" />
              </pattern>
            </defs>
            <path
              fill={`url(#${patternId})`}
              fillRule="evenodd"
              d={framePath}
            />
            {/* Filet lumineux sur le bord intérieur uniquement */}
            <path
              fill="none"
              d={roundedRectPath(frame, frame, hole, hole, innerR)}
              stroke={accent}
              strokeWidth={3}
              strokeOpacity={0.75}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>
    )
  }

  return (
    <div className="pointer-events-none h-full w-full select-none overflow-hidden">
      <div
        className="relative flex h-full w-full flex-col overflow-hidden rounded-3xl p-[14px] ring-1 ring-white/10"
        style={{ backgroundImage: visual.topGlowGradient }}
      >
        <div className={visual.panelClassName}>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-14 rounded-t-2xl blur-2xl"
            style={{ backgroundImage: visual.topGlowGradient }}
          />

          <div className="relative flex h-full w-full items-center justify-center px-2">
            <div
              className={`${aspectClass} relative w-full overflow-hidden rounded-2xl border border-dashed border-white/25 bg-black/25 ring-1 ring-white/5`}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(79,70,229,0.20)_0%,transparent_60%)]" />
              <div className="relative flex h-full w-full items-center justify-center">
                <Camera
                  className="h-10 w-10 text-sky-400/60"
                  aria-hidden
                  strokeWidth={2.5}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
