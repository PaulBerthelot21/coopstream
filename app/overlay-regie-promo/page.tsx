import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayRegiePromo } from "@/components/overlay/overlay-regie-promo"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Promotion",
}

export default async function OverlayRegiePromoPage({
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
      <OverlayRegiePromo
        coopstreamKey={coopstreamKeyFromQuery}
        preset={presetFromQuery}
        demo={demo}
      />
    </div>
  )
}
