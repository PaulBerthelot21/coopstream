"use client"

import * as React from "react"

import { OverlayGageCard } from "@/components/overlay/overlay-gage-card"
import { DEMO_GAGE_SNAPSHOT } from "@/lib/overlay/demo-games"
import { useGageSnapshot } from "@/lib/overlay/use-gage"
import type { OverlayPreset } from "@/lib/overlay/presets"

const POLL_MS = 4000

export function OverlayWheelResult({
  coopstreamKey,
  preset = "default",
  demo = false,
}: {
  coopstreamKey?: string
  preset?: OverlayPreset
  demo?: boolean
}) {
  const key = coopstreamKey?.trim() ?? ""
  const { snapshot } = useGageSnapshot(demo ? "" : key, POLL_MS)

  return (
    <OverlayGageCard
      snapshot={demo ? DEMO_GAGE_SNAPSHOT : snapshot}
      preset={preset}
    />
  )
}
