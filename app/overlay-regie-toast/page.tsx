import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayRegieToast } from "@/components/overlay/overlay-regie-toast"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Régie",
}

export default async function OverlayRegieToastPage({
  searchParams,
}: {
  searchParams?: Promise<{
    coopstreamKey?: string
    channel?: string
    preset?: string
  }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const coopstreamKeyFromQuery =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const channelFromQuery =
    typeof sp?.channel === "string" && sp.channel.trim()
      ? sp.channel.trim()
      : undefined
  const presetFromQuery = parseOverlayPreset(sp?.preset)

  return (
    <div className="flex h-dvh w-dvw items-end justify-center bg-transparent pointer-events-none pb-4">
      <OverlayBodyMode />
      <div className="h-[180px] w-[420px] max-w-[94vw]">
        <OverlayRegieToast
          coopstreamKey={coopstreamKeyFromQuery}
          channel={channelFromQuery}
          preset={presetFromQuery}
        />
      </div>
    </div>
  )
}
