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

/** Durée lisible : `10 min`, `1 h 30`, `45 s`. */
export function formatFrenchSpan(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000))
  if (totalSec === 0) return "0 min"
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const parts: string[] = []
  if (hours) parts.push(`${hours} h`)
  if (minutes) parts.push(`${minutes} min`)
  if (seconds) parts.push(`${seconds} s`)
  return parts.join(" ")
}

/** Moment de première apparition, avec répétition éventuelle. */
export function formatFrenchCue(offsetMs: number, intervalMs?: number | null): string {
  const first = offsetMs <= 0 ? "Dès le début" : `À ${formatFrenchSpan(offsetMs)}`
  if (intervalMs && intervalMs > 0) {
    return `${first}, toutes les ${formatFrenchSpan(intervalMs)}`
  }
  return first
}

/**
 * Parse un moment saisi simplement : `10 min`, `1 h 30`, `45 s`, `00:10:00`.
 * Un nombre seul est lu en minutes (`10` → 10 min).
 */
export function parseFriendlyTimeMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = Math.round(value)
    if (ms < 0 || ms > REGIE_MAX_OFFSET_MS) return null
    return ms
  }
  if (typeof value !== "string") return null
  const raw = value.trim().toLowerCase().replace(/,/g, ".")
  if (!raw) return null
  if (raw === "début" || raw === "debut" || raw === "dès le début" || raw === "des le debut") {
    return 0
  }

  if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(raw)) {
    return parseOffsetMs(raw)
  }

  const hoursMatch = raw.match(
    /^(\d+(?:\.\d+)?)\s*h(?:eures?)?(?:\s*(\d+(?:\.\d+)?)\s*(?:min(?:utes?)?)?)?$/,
  )
  if (hoursMatch) {
    const hours = Number(hoursMatch[1])
    const minutes = hoursMatch[2] ? Number(hoursMatch[2]) : 0
    if (!Number.isFinite(hours) || !Number.isFinite(minutes) || minutes >= 60) return null
    return clampFriendlyMs((hours * 60 + minutes) * 60_000)
  }

  const mixedMatch = raw.match(
    /^(\d+(?:\.\d+)?)\s*min(?:utes?)?\s+(\d+(?:\.\d+)?)\s*s(?:ec(?:ondes?)?)?$/,
  )
  if (mixedMatch) {
    const minutes = Number(mixedMatch[1])
    const seconds = Number(mixedMatch[2])
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds >= 60) return null
    return clampFriendlyMs((minutes * 60 + seconds) * 1000)
  }

  const minutesMatch = raw.match(/^(\d+(?:\.\d+)?)\s*(?:min(?:utes?)?|m)$/)
  if (minutesMatch) {
    const minutes = Number(minutesMatch[1])
    if (!Number.isFinite(minutes)) return null
    return clampFriendlyMs(minutes * 60_000)
  }

  const secondsMatch = raw.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec(?:ondes?)?)$/)
  if (secondsMatch) {
    const seconds = Number(secondsMatch[1])
    if (!Number.isFinite(seconds)) return null
    return clampFriendlyMs(seconds * 1000)
  }

  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const minutes = Number(raw)
    if (!Number.isFinite(minutes)) return null
    return clampFriendlyMs(minutes * 60_000)
  }

  return null
}

function clampFriendlyMs(ms: number): number | null {
  const rounded = Math.round(ms)
  if (!Number.isFinite(rounded) || rounded < 0 || rounded > REGIE_MAX_OFFSET_MS) return null
  return rounded
}

export function parseRfc3339Ms(value: unknown): number | null {
  if (typeof value !== "string" || !value.trim()) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}
