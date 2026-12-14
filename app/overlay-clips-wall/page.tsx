import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayClipsWall } from "@/components/overlay/overlay-clips-wall"

export const metadata: Metadata = {
  title: "Overlay Wall de clips",
}

export default async function OverlayClipsWallPage({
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
      <OverlayClipsWall coopstreamKey={coopstreamKeyFromQuery} />
    </div>
  )
}
