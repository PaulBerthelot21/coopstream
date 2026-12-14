import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlaySoundCue } from "@/components/overlay/overlay-sound-cue"

export const metadata: Metadata = {
  title: "Overlay Cue son",
}

export default async function OverlaySoundCuePage({
  searchParams,
}: {
  searchParams?: Promise<{ coopstreamKey?: string }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const coopstreamKeyFromQuery =
    typeof sp?.coopstreamKey === "string" && sp.coopstreamKey.trim()
      ? sp.coopstreamKey.trim()
      : undefined

  return (
    <div className="h-dvh w-dvw bg-transparent">
      <OverlayBodyMode />
      <OverlaySoundCue coopstreamKey={coopstreamKeyFromQuery} />
    </div>
  )
}
