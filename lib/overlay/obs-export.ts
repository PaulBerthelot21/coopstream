export type ObsBrowserSource = {
  name: string
  url: string
  width: number
  height: number
}

export type ObsExportPayload = {
  version: 1
  exportedAt: number
  origin: string
  coopstreamKey?: string
  preset?: string
  channel?: string
  sources: ObsBrowserSource[]
}

const DEFAULT_SIZE: Record<string, { width: number; height: number }> = {
  "/overlay-chat": { width: 420, height: 720 },
  "/overlay-comments": { width: 420, height: 380 },
  "/overlay-new-follower": { width: 420, height: 220 },
  "/overlay-new-sub": { width: 420, height: 220 },
  "/overlay-new-raid": { width: 420, height: 220 },
  "/overlay-new-gage": { width: 420, height: 180 },
  "/overlay-regie-toast": { width: 420, height: 180 },
  "/overlay-regie-promo": { width: 1920, height: 320 },
  "/overlay-sound-cue": { width: 120, height: 80 },
  "/overlay-wheel-texte": { width: 520, height: 520 },
  "/overlay-defi-carrousel": { width: 720, height: 220 },
  "/overlay-wheel-result": { width: 720, height: 180 },
  "/overlay-scoreboard": { width: 560, height: 240 },
  "/overlay-clips-wall": { width: 1280, height: 720 },
  "/overlay-follower-goal": { width: 420, height: 180 },
  "/overlay-promo": { width: 1920, height: 320 },
  "/overlay-intro": { width: 1920, height: 1080 },
  "/overlay-outro": { width: 1920, height: 1080 },
  "/overlay-pause": { width: 1920, height: 1080 },
  "/overlay-scene-chat": { width: 1920, height: 1080 },
  "/overlay-intro-3d": { width: 1920, height: 1080 },
  "/overlay-intro-cs": { width: 1920, height: 1080 },
  "/overlay-talk": { width: 560, height: 520 },
  "/overlay-music": { width: 480, height: 180 },
}

export function buildObsExport(input: {
  origin: string
  overlays: Array<{ href: string; title: string }>
  coopstreamKey?: string
  preset?: string
  channel?: string
}): ObsExportPayload {
  const sources = input.overlays.map((overlay) => {
    const url = new URL(overlay.href, input.origin)
    if (input.coopstreamKey) url.searchParams.set("coopstreamKey", input.coopstreamKey)
    if (input.preset && input.preset !== "default") {
      url.searchParams.set("preset", input.preset)
    }
    if (input.channel) url.searchParams.set("channel", input.channel)
    const size = DEFAULT_SIZE[overlay.href] ?? { width: 1920, height: 1080 }
    return {
      name: `CoopStream · ${overlay.title}`,
      url: url.toString(),
      width: size.width,
      height: size.height,
    }
  })

  return {
    version: 1,
    exportedAt: Date.now(),
    origin: input.origin,
    coopstreamKey: input.coopstreamKey,
    preset: input.preset,
    channel: input.channel,
    sources,
  }
}

export function downloadObsExport(payload: ObsExportPayload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `coopstream-obs-sources-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}
