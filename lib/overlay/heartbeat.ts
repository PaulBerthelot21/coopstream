export const HEARTBEAT_INTERVAL_MS = 10_000
export const HEARTBEAT_STALE_MS = 30_000
export const HEARTBEAT_STATUS_POLL_MS = 5_000

export const WHEEL_EVENTSUB_STATUSES = [
  "connecting",
  "subscribed",
  "reconnecting",
  "error",
] as const

export type WheelEventSubStatus = (typeof WHEEL_EVENTSUB_STATUSES)[number]

export type HeartbeatStatus = {
  connected: boolean
  lastPingAt: number | null
  serverTime: number
  overlays: { overlay: string; lastPingAt: number }[]
  wheel: { status: WheelEventSubStatus; at: number } | null
}

export function parseWheelStatus(value: unknown): WheelEventSubStatus | null {
  return typeof value === "string" &&
    (WHEEL_EVENTSUB_STATUSES as readonly string[]).includes(value)
    ? (value as WheelEventSubStatus)
    : null
}

/** Nom d'overlay court et sûr (chemin de page) ; "unknown" si vide. */
export function sanitizeOverlayId(value: unknown): string {
  if (typeof value !== "string") return "unknown"
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]/g, "")
    .slice(0, 48)
  return cleaned || "unknown"
}

export function formatPingAge(ageMs: number): string {
  const seconds = Math.max(0, Math.round(ageMs / 1000))
  if (seconds < 5) return "à l’instant"
  if (seconds < 60) return `il y a ${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `il y a ${minutes} min`
  return `il y a ${Math.floor(minutes / 60)} h`
}
