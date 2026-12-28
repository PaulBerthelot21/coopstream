import type { Metadata } from "next"

import { OverlayNewSubToast } from "@/components/overlay/overlay-new-sub-toast"
import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Nouveau sub",
}

export default async function OverlayNewSubPage({
  searchParams,
}: {
  searchParams?: Promise<{
    channel?: string
    coopstreamKey?: string
    preset?: string
    demo?: string
  }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const channelFromQuery =
    typeof sp?.channel === "string" && sp.channel.trim()
      ? sp.channel.trim()
      : undefined
  const coopstreamKeyFromQuery =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const presetFromQuery = parseOverlayPreset(sp?.preset)
  const isRebrand = presetFromQuery === "lecalme-rebrand"
  const demo = sp?.demo === "1" || sp?.demo === "true"

  return (
    <div className="flex h-dvh w-dvw items-start justify-end bg-transparent pointer-events-none pr-6 pt-6">
      <OverlayBodyMode />
      <div
        className={
          isRebrand
            ? "h-[180px] w-[520px] max-w-[92vw] overflow-visible"
            : "w-[420px] max-w-[45vw] h-[40vh] max-h-[380px]"
        }
      >
        <OverlayNewSubToast
          channel={channelFromQuery}
          coopstreamKey={coopstreamKeyFromQuery}
          preset={presetFromQuery}
          demo={demo}
        />
      </div>
    </div>
  )
}
