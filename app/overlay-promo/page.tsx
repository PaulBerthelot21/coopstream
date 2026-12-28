import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayPromo } from "@/components/overlay/overlay-promo"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Carrousel Promotion",
}

export default async function OverlayPromoPage({
  searchParams,
}: {
  searchParams?: Promise<{
    coopstreamKey?: string
    preset?: string
    demo?: string
  }>
}) {
  const sp = searchParams ? await searchParams : undefined

  const coopstreamKeyFromQuery =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const presetFromQuery = parseOverlayPreset(sp?.preset)
  const demo = sp?.demo === "1" || sp?.demo === "true"

  return (
    <div className="pointer-events-none flex h-dvh w-dvw items-end justify-center bg-transparent">
      <OverlayBodyMode />
      <OverlayPromo
        coopstreamKey={coopstreamKeyFromQuery}
        preset={presetFromQuery}
        demo={demo}
      />
    </div>
  )
}
