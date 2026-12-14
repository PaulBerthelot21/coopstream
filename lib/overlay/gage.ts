export type GageStatus = "IDLE" | "PENDING" | "DONE"

export type GageState = {
  id: string
  text: string
  status: GageStatus
  drawnAt: number | null
  doneAt: number | null
}

export type GageSnapshot = {
  /** Gage tiré et pas encore fait (au plus un par room). */
  pending: GageState | null
  /** Dernier gage fait, renvoyé seulement s'il vient de l'être (voir GAGE_DONE_VISIBLE_MS). */
  recentlyDone: GageState | null
  doneCount: number
  totalCount: number
}

export const GAGE_DONE_VISIBLE_MS = 30_000

type PickableGage = { id: string; status: string }

/**
 * Tirage : un gage déjà en attente n'est jamais retiré (le tirage renvoie alors
 * le gage en cours). Sinon on privilégie les gages pas encore faits, puis on
 * retombe sur toute la liste quand ils ont tous été faits.
 */
export function pickGage<T extends PickableGage>(
  items: T[],
  random: () => number = Math.random,
): { gage: T; reused: boolean } | null {
  const pending = items.find((i) => i.status === "PENDING")
  if (pending) return { gage: pending, reused: true }

  const fresh = items.filter((i) => i.status !== "DONE")
  const pool = fresh.length > 0 ? fresh : items
  if (pool.length === 0) return null

  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
  return { gage: pool[index]!, reused: false }
}

export function normalizeGageStatus(value: string): GageStatus {
  return value === "PENDING" || value === "DONE" ? value : "IDLE"
}
