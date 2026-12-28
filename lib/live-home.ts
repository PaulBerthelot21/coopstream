import { belongsToTemplate } from "@/lib/regie/occurrences"
import { formatElapsedMs, formatOffsetMs } from "@/lib/regie/time"
import type { RegieEvent, RegieTemplate } from "@/lib/regie/types"

export type LiveHomeSession = {
  source: "twitch" | "simulation"
  startedAt: number
  status?: "live" | "offline"
} | null

export type LiveHomeOverlays = {
  connected: boolean
  lastPingAt: number | null
} | null

export type LiveHomeNextEvent = {
  title: string
  when: string
  kind: "toast" | "promo"
}

export type LiveHomeSummary = {
  nextEvent: LiveHomeNextEvent | null
  activeCount: number
  gage: string | null
}

export function isTwitchLive(twitchLive: boolean, session: LiveHomeSession) {
  return Boolean(twitchLive && session?.source === "twitch")
}

export function liveElapsedMs(session: LiveHomeSession, now: number) {
  if (!session || session.source !== "twitch") return 0
  return Math.max(0, now - session.startedAt)
}

export function obsHealthLabel(overlays: LiveHomeOverlays): string | null {
  if (!overlays) return null
  if (overlays.connected) return "OBS connecté"
  if (overlays.lastPingAt != null) return "OBS hors ligne"
  return null
}

export function countActiveEvents(program: Pick<RegieTemplate, "enabled">[]) {
  return program.filter((item) => item.enabled !== false).length
}

function eventTitle(template: Pick<RegieTemplate, "title" | "kind">, fallback?: string) {
  const title = (fallback ?? template.title).trim()
  if (title) return title
  return template.kind === "promo" ? "Promo" : "Événement"
}

export function nextProgramEvent(input: {
  program: RegieTemplate[]
  events: RegieEvent[]
  session: LiveHomeSession
  live: boolean
}): LiveHomeNextEvent | null {
  const active = input.program.filter((item) => item.enabled !== false)
  if (active.length === 0) return null

  if (input.live && input.session?.source === "twitch") {
    const playing = input.events
      .filter((event) => event.status === "playing")
      .sort((a, b) => a.dueAt - b.dueAt)[0]
    if (playing) {
      const template = active.find((item) => belongsToTemplate(playing.templateId, item.templateId))
      return {
        title: eventTitle(template ?? { title: playing.title, kind: playing.kind }, playing.title),
        when: "en cours",
        kind: playing.kind,
      }
    }

    const upcoming = input.events
      .filter((event) => event.status === "scheduled" || event.status === "queued")
      .sort((a, b) => a.dueAt - b.dueAt)[0]
    if (upcoming) {
      const template = active.find((item) => belongsToTemplate(upcoming.templateId, item.templateId))
      return {
        title: eventTitle(template ?? { title: upcoming.title, kind: upcoming.kind }, upcoming.title),
        when: formatElapsedMs(Math.max(0, upcoming.dueAt - input.session.startedAt)),
        kind: upcoming.kind,
      }
    }
    return null
  }

  const next = [...active].sort(
    (a, b) => a.offsetMs - b.offsetMs || a.templateId.localeCompare(b.templateId),
  )[0]
  if (!next) return null
  return {
    title: eventTitle(next),
    when: formatOffsetMs(next.offsetMs),
    kind: next.kind,
  }
}

export function buildLiveHomeSummary(input: {
  program: RegieTemplate[]
  events: RegieEvent[]
  session: LiveHomeSession
  live: boolean
  gage: string | null
}): LiveHomeSummary | null {
  const nextEvent = nextProgramEvent({
    program: input.program,
    events: input.events,
    session: input.session,
    live: input.live,
  })
  const activeCount = countActiveEvents(input.program)
  const gage = input.gage?.trim() || null
  if (!nextEvent && activeCount === 0 && !gage) return null
  return { nextEvent, activeCount, gage }
}
