import type { Metadata } from "next"

import { OverlayWheelText } from "@/components/overlay/overlay-wheel-text"
import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Roulette",
}

export default async function OverlayWheelTextPage({
  searchParams,
}: {
  searchParams?: Promise<{ coopstreamKey?: string; preset?: string; channel?: string }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const coopstreamKey =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const channel =
    typeof sp?.channel === "string" && sp.channel.trim()
      ? sp.channel.trim()
      : undefined
  const presetFromQuery = parseOverlayPreset(sp?.preset)
  const isRebrand = presetFromQuery === "lecalme-rebrand"

  return (
    <div className="flex h-dvh w-dvw items-start justify-end bg-transparent pointer-events-none pr-6 pt-6">
      <OverlayBodyMode />
      <div
        className={
          isRebrand
            ? "h-[420px] w-[480px] max-h-[92vh] max-w-[92vw]"
            : "w-[520px] max-w-[55vw] aspect-square max-h-[520px]"
        }
      >
        <OverlayWheelText
          coopstreamKey={coopstreamKey}
          channel={channel}
          preset={presetFromQuery}
        />
      </div>
    </div>
  )
}
