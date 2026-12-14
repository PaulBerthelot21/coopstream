import type { Cs2GsiSnapshot } from "@/lib/gsi/types"

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null
  return value as Record<string, unknown>
}

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const n = Number(value)
    return Number.isFinite(n) ? n : undefined
  }
  return undefined
}

function str(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const t = value.trim()
  return t || undefined
}

/** Parse le payload Game State Integration CS2 / CS:GO. */
export function parseCs2GsiPayload(body: unknown): Cs2GsiSnapshot {
  const root = asRecord(body) ?? {}
  const map = asRecord(root.map)
  const round = asRecord(root.round)
  const player = asRecord(root.player)
  const matchStats = asRecord(player?.match_stats)
  const state = asRecord(player?.state)
  const teamCt = asRecord(map?.team_ct)
  const teamT = asRecord(map?.team_t)

  return {
    at: Date.now(),
    map: str(map?.name),
    phase: str(round?.phase) ?? str(map?.phase),
    round: num(map?.round),
    scoreCt: num(teamCt?.score),
    scoreT: num(teamT?.score),
    kills: num(matchStats?.kills),
    deaths: num(matchStats?.deaths),
    assists: num(matchStats?.assists),
    health: num(state?.health),
    armor: num(state?.armor),
    name: str(player?.name),
    team: str(player?.team),
  }
}
