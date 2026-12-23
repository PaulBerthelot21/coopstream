export const REGIE_TOAST_TYPES = [
  "info",
  "alerte",
  "hype",
  "merci",
  "custom",
] as const

export type RegieToastType = (typeof REGIE_TOAST_TYPES)[number]

export const REGIE_EVENT_STATUSES = [
  "scheduled",
  "queued",
  "playing",
  "fired",
  "acked",
  "cancelled",
  "stale",
] as const

export type RegieEventStatus = (typeof REGIE_EVENT_STATUSES)[number]

export const REGIE_SESSION_SOURCES = ["twitch", "simulation"] as const
export type RegieSessionSource = (typeof REGIE_SESSION_SOURCES)[number]

export const REGIE_EVENTSUB_STATUSES = [
  "connecting",
  "subscribed",
  "reconnecting",
  "error",
] as const
export type RegieEventSubStatus = (typeof REGIE_EVENTSUB_STATUSES)[number]

export const REGIE_DEFAULT_DURATION_MS = 6_000
export const REGIE_MIN_DURATION_MS = 2_000
export const REGIE_MAX_DURATION_MS = 30_000
export const REGIE_STALE_GRACE_MS = 2_000
export const REGIE_HELIX_THROTTLE_MS = 20_000
export const REGIE_MAX_OFFSET_MS = 24 * 60 * 60 * 1000
export const REGIE_EVENTSUB_STALE_MS = 45_000
export const REGIE_SUBSCRIPTION_CHECK_MS = 30_000
export const JOURNAL_MAX_EVENTS = 8_000
export const JOURNAL_TIMEZONE = "Europe/Paris"

export const JOURNAL_EVENT_TYPES = [
  "start",
  "end",
  "game",
  "event",
  "marker",
  "hype",
  "clip",
  "wheel",
  "gage",
  "gsi",
  "heartbeat",
  "test",
] as const
export type JournalEventType = (typeof JOURNAL_EVENT_TYPES)[number]

export type RegieTemplate = {
  templateId: string
  source: RegieSessionSource
  offsetMs: number
  toastType: string
  title: string
  message: string
  durationMs: number
}

export type RegieEvent = {
  id: string
  sessionId: string
  templateId: string
  offsetMs: number
  toastType: string
  title: string
  message: string
  durationMs: number
  status: RegieEventStatus
  dueAt: number
  firedAt: number | null
  queuedAt: number | null
  playingAt: number | null
  displayedAt: number | null
  ackedAt: number | null
}

export type RegieSession = {
  id: string
  roomKey: string
  source: RegieSessionSource
  twitchStreamId: string | null
  startedAt: number
  endedAt: number | null
  status: "live" | "offline"
  category: string | null
  title: string | null
  eventsubStatus: string | null
  lastTwitchEventAt: number | null
}

export type RegieToastPayload = {
  id: string
  sessionId: string
  templateId: string
  toastType: string
  title: string
  message: string
  durationMs: number
  firedAt: number
  playingAt: number
  displayedAt: number | null
  remainingMs: number
}

export type StreamEventMeta = {
  messageId?: string | null
  eventAt?: number | null
}

export type JournalEvent = {
  id: string
  at: number
  offsetMs: number
  type: string
  payload: Record<string, unknown>
  test?: boolean
  sessionId?: string | null
  source?: string
}

export type StreamOnlineInput = {
  twitchStreamId?: string | null
  startedAt: number
  category?: string | null
  title?: string | null
  messageId?: string | null
  eventAt?: number | null
}

export function isRegieToastType(value: unknown): value is RegieToastType {
  return (
    typeof value === "string" &&
    (REGIE_TOAST_TYPES as readonly string[]).includes(value)
  )
}

export function isRegieEventSubStatus(
  value: unknown,
): value is RegieEventSubStatus {
  return (
    typeof value === "string" &&
    (REGIE_EVENTSUB_STATUSES as readonly string[]).includes(value)
  )
}

export function clampDurationMs(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) return REGIE_DEFAULT_DURATION_MS
  return Math.min(
    REGIE_MAX_DURATION_MS,
    Math.max(REGIE_MIN_DURATION_MS, Math.round(n)),
  )
}

export function sanitizeToastType(value: unknown): string {
  if (typeof value !== "string") return "info"
  const cleaned = value.trim().slice(0, 32)
  return cleaned || "info"
}

export function sanitizeText(value: unknown, max: number): string {
  if (typeof value !== "string") return ""
  return value.trim().slice(0, max)
}
