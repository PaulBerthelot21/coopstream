import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayScoreboard } from "@/components/overlay/overlay-scoreboard"

export const metadata: Metadata = {
  title: "Overlay CS2 Scoreboard",
}

export default async function OverlayScoreboardPage({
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
      <OverlayScoreboard coopstreamKey={coopstreamKeyFromQuery} />
    </div>
  )
}
