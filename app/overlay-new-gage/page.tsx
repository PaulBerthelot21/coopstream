import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayNewGageToast } from "@/components/overlay/overlay-new-gage-toast"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Gage",
}

export default async function OverlayNewGagePage({
  searchParams,
}: {
  searchParams?: Promise<{ coopstreamKey?: string; preset?: string }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const coopstreamKeyFromQuery =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const presetFromQuery = parseOverlayPreset(sp?.preset)

  return (
    <div className="flex h-dvh w-dvw items-end justify-center bg-transparent pointer-events-none pb-4">
      <OverlayBodyMode />
      <div className="h-[160px] w-[420px] max-w-[94vw]">
        <OverlayNewGageToast
          coopstreamKey={coopstreamKeyFromQuery}
          preset={presetFromQuery}
        />
      </div>
    </div>
  )
}
