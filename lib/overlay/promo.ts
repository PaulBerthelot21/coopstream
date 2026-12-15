/** Valeurs par défaut / bornes pour l’overlay promo intermittent. */

export const PROMO_DEFAULT_INTERVAL_MS = 5 * 60_000
export const PROMO_DEFAULT_DURATION_MS = 8_000
export const PROMO_MIN_INTERVAL_MS = 5_000
export const PROMO_MAX_INTERVAL_MS = 60 * 60_000
export const PROMO_MIN_DURATION_MS = 1_000
export const PROMO_MAX_DURATION_MS = 60_000

export type PromoConfig = {
  enabled: boolean
  messages: string[]
  link: string | null
  cta: string | null
  intervalMs: number
  durationMs: number
}

export function parsePromoMessages(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((m) => (typeof m === "string" ? m.trim() : ""))
      .filter(Boolean)
  }
  if (typeof raw === "string") {
    return raw
      .split(/\r?\n/)
      .map((m) => m.trim())
      .filter(Boolean)
  }
  return []
}

export function serializePromoMessages(messages: string[]): string | null {
  const cleaned = messages.map((m) => m.trim()).filter(Boolean)
  return cleaned.length ? cleaned.join("\n") : null
}

export function clampPromoTiming(input: {
  intervalMs?: number | null
  durationMs?: number | null
}): { intervalMs: number; durationMs: number } {
  const intervalMs = clampInt(
    input.intervalMs,
    PROMO_DEFAULT_INTERVAL_MS,
    PROMO_MIN_INTERVAL_MS,
    PROMO_MAX_INTERVAL_MS,
  )
  let durationMs = clampInt(
    input.durationMs,
    PROMO_DEFAULT_DURATION_MS,
    PROMO_MIN_DURATION_MS,
    PROMO_MAX_DURATION_MS,
  )
  // La durée d’affichage ne doit pas dépasser l’intervalle.
  if (durationMs >= intervalMs) {
    durationMs = Math.max(PROMO_MIN_DURATION_MS, intervalMs - 500)
  }
  return { intervalMs, durationMs }
}

function clampInt(
  value: number | null | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

export function promoConfigFromRoom(room: {
  promoEnabled?: boolean | null
  promoMessage?: string | null
  promoLink?: string | null
  promoCta?: string | null
  promoIntervalMs?: number | null
  promoDurationMs?: number | null
}): PromoConfig {
  const { intervalMs, durationMs } = clampPromoTiming({
    intervalMs: room.promoIntervalMs,
    durationMs: room.promoDurationMs,
  })
  return {
    enabled: Boolean(room.promoEnabled),
    messages: parsePromoMessages(room.promoMessage),
    link: room.promoLink?.trim() || null,
    cta: room.promoCta?.trim() || null,
    intervalMs,
    durationMs,
  }
}
