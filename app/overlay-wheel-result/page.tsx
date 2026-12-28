import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayWheelResult } from "@/components/overlay/overlay-wheel-result"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Résultat de la roue",
}

export default async function OverlayWheelResultPage({
  searchParams,
}: {
  searchParams?: Promise<{
    coopstreamKey?: string
    preset?: string
    demo?: string
  }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const coopstreamKey =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const preset = parseOverlayPreset(sp?.preset)
  const demo = sp?.demo === "1"

  return (
    <div className="flex h-dvh w-dvw items-start justify-end bg-transparent pt-6 pr-2">
      <OverlayBodyMode />
      <div className="w-full max-w-xl">
        <OverlayWheelResult
          coopstreamKey={coopstreamKey}
          preset={preset}
          demo={demo}
        />
      </div>
    </div>
  )
}
