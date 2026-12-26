import { REGIE_MAX_OFFSET_MS } from "@/lib/regie/types"

/** Parse `HH:MM:SS`, `MM:SS` ou un nombre de millisecondes. */
export function parseOffsetMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = Math.round(value)
    if (ms < 0 || ms > REGIE_MAX_OFFSET_MS) return null
    return ms
  }
  if (typeof value !== "string") return null
  const raw = value.trim()
  if (!raw) return null
  if (/^\d+$/.test(raw)) {
    const ms = Number(raw)
    if (!Number.isFinite(ms) || ms < 0 || ms > REGIE_MAX_OFFSET_MS) return null
    return ms
  }
  const parts = raw.split(":").map((part) => part.trim())
  if (parts.length < 2 || parts.length > 3) return null
  if (parts.some((part) => !/^\d+$/.test(part))) return null
  const nums = parts.map((part) => Number(part))
  let hours = 0
  let minutes = 0
  let seconds = 0
  if (nums.length === 3) {
    hours = nums[0] ?? 0
    minutes = nums[1] ?? 0
    seconds = nums[2] ?? 0
  } else {
    minutes = nums[0] ?? 0
    seconds = nums[1] ?? 0
  }
  if (minutes > 59 || seconds > 59) return null
  const ms = ((hours * 60 + minutes) * 60 + seconds) * 1000
  if (ms > REGIE_MAX_OFFSET_MS) return null
  return ms
}

export function formatOffsetMs(offsetMs: number): string {
  const total = Math.max(0, Math.floor(offsetMs / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, "0"))
    .join(":")
}

export function formatElapsedMs(elapsedMs: number): string {
  return formatOffsetMs(Math.max(0, elapsedMs))
}

export function parseRfc3339Ms(value: unknown): number | null {
  if (typeof value !== "string" || !value.trim()) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}
