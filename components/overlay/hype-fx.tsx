"use client"

import * as React from "react"

import { useHypeMode } from "@/lib/overlay/use-hype-mode"

/**
 * Couche visuelle “mode intense” branchée sur le flag hype global.
 * À monter dans les overlays qui doivent réagir (toasts, chat, scènes…).
 */
export function HypeFx({
  coopstreamKey,
  children,
  className = "",
}: {
  coopstreamKey?: string
  children: React.ReactNode
  className?: string
}) {
  const hype = useHypeMode(coopstreamKey)

  return (
    <div
      data-hype={hype ? "on" : "off"}
      className={[
        "relative h-full w-full transition duration-300",
        hype ? "scale-[1.02] contrast-125 saturate-150" : "",
        className,
      ].join(" ")}
    >
      {hype ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-50 animate-pulse bg-[radial-gradient(circle_at_center,rgba(255,120,40,0.18),transparent_60%)]"
        />
      ) : null}
      {children}
    </div>
  )
}
