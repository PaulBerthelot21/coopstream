import type { Metadata } from "next"

import { OverlayBodyMode } from "@/components/overlay/overlay-body-mode"
import { OverlayComments } from "@/components/overlay/overlay-comments"

export const metadata: Metadata = {
  title: "Overlay Commentaires",
}

function parsePositiveInt(value: unknown, fallback: number, min: number, max: number) {
  const n = typeof value === "string" ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

export default async function OverlayCommentsPage({
  searchParams,
}: {
  searchParams?: Promise<{ channel?: string; max?: string; ttl?: string; demo?: string }>
}) {
  const sp = searchParams ? await searchParams : undefined
  const channelFromQuery =
    typeof sp?.channel === "string" && sp.channel.trim() ? sp.channel.trim() : undefined
  const maxMessages = parsePositiveInt(sp?.max, 3, 1, 3)
  const ttlMs = parsePositiveInt(sp?.ttl, 9000, 2500, 30000)
  const demoRaw = typeof sp?.demo === "string" ? sp.demo.trim().toLowerCase() : ""
  const demo = demoRaw === "1" || demoRaw === "true" || demoRaw === "on"

  return (
    <div className="pointer-events-none flex h-dvh w-dvw items-start justify-end bg-transparent px-6 py-6">
      <OverlayBodyMode />
      <div className="h-[38vh] max-h-[420px] w-[420px] max-w-[45vw] overflow-visible">
        <OverlayComments
          channel={channelFromQuery}
          maxMessages={maxMessages}
          ttlMs={ttlMs}
          demo={demo}
        />
      </div>
    </div>
  )
}
