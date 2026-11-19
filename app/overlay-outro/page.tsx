import { OverlaySceneFrame } from "@/components/overlay/overlay-scene-frame"
import { parseOverlayFormat } from "@/lib/overlay/format"
import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayOutro } from "@/components/overlay/overlay-outro"
import { parseOverlayPreset } from "@/lib/overlay/presets"

export const metadata: Metadata = {
  title: "Overlay Outro",
}

export default async function OverlayOutroPage({
  searchParams,
}: {
  searchParams?: Promise<{
    title?: string
    subtitle?: string
    format?: string
    fx?: string
    preset?: string
    coopstreamKey?: string
    channel?: string
  }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const title = typeof sp?.title === "string" ? sp.title.trim() : ""
  const subtitle = typeof sp?.subtitle === "string" ? sp.subtitle.trim() : ""
  const fx =
    sp?.fx === "off" || sp?.fx === "low" || sp?.fx === "high" || sp?.fx === "medium"
      ? sp.fx
      : "medium"
  const preset = parseOverlayPreset(sp?.preset)
  const coopstreamKey =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined
  const channel =
    typeof sp?.channel === "string" && sp.channel.trim() ? sp.channel.trim() : undefined

  return (
    <div className="h-dvh w-dvw bg-transparent pointer-events-none">
      <OverlayBodyMode />
      <OverlaySceneFrame format={parseOverlayFormat(sp?.format)}>
      <OverlayOutro
        format={parseOverlayFormat(sp?.format)}
        title={title || "Merci d'avoir suivi"}
        subtitle={subtitle}
        fx={fx}
        preset={preset}
        coopstreamKey={coopstreamKey}
        channel={channel}
      />
      </OverlaySceneFrame>
    </div>
  )
}
