import { describe, expect, it } from "vitest"

import {
  PROMO_DEFAULT_DURATION_MS,
  PROMO_DEFAULT_INTERVAL_MS,
} from "@/lib/overlay/promo"
import { promoCarouselItems } from "@/lib/overlay/promo-carousel"

describe("promoCarouselItems", () => {
  it("ne garde que les promotions actives et aplatie leurs lignes", () => {
    const items = promoCarouselItems([
      {
        templateId: "toast-1",
        kind: "toast",
        message: "Pause",
        durationMs: 6_000,
        intervalMs: null,
        enabled: true,
        offsetMs: 0,
      },
      {
        templateId: "promo-off",
        kind: "promo",
        message: "ignoré",
        durationMs: 8_000,
        intervalMs: 60_000,
        enabled: false,
        offsetMs: 10,
      },
      {
        templateId: "promo-1",
        kind: "promo",
        message: "abonne-toi\nrediffs",
        durationMs: 8_000,
        intervalMs: 90_000,
        enabled: true,
        offsetMs: 20,
      },
    ])

    expect(items.map((item) => item.message)).toEqual(["abonne-toi", "rediffs"])
    expect(items[0]?.durationMs).toBe(8_000)
    expect(items[0]?.intervalMs).toBe(90_000)
  })

  it("utilise les durées par défaut si le message n’a pas d’intervalle", () => {
    const items = promoCarouselItems([
      {
        templateId: "promo-2",
        kind: "promo",
        message: "hello",
        durationMs: 0,
        intervalMs: null,
        enabled: true,
        offsetMs: 0,
      },
    ])
    expect(items).toHaveLength(1)
    expect(items[0]?.durationMs).toBe(PROMO_DEFAULT_DURATION_MS)
    expect(items[0]?.intervalMs).toBe(PROMO_DEFAULT_INTERVAL_MS)
  })
})
