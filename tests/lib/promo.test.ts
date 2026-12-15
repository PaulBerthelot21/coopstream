import { describe, expect, it } from "vitest"

import {
  PROMO_DEFAULT_DURATION_MS,
  PROMO_DEFAULT_INTERVAL_MS,
  clampPromoTiming,
  parsePromoMessages,
  promoConfigFromRoom,
  serializePromoMessages,
} from "@/lib/overlay/promo"

describe("promo helpers", () => {
  it("parse les messages depuis string multiligne ou tableau", () => {
    expect(parsePromoMessages("abonne-toi\nrediffs sur YouTube\n")).toEqual([
      "abonne-toi",
      "rediffs sur YouTube",
    ])
    expect(parsePromoMessages(["  a  ", "", "b"])).toEqual(["a", "b"])
    expect(parsePromoMessages(null)).toEqual([])
  })

  it("sérialise les messages en une seule string", () => {
    expect(serializePromoMessages(["a", "b"])).toBe("a\nb")
    expect(serializePromoMessages([])).toBeNull()
  })

  it("borne intervalle et durée", () => {
    expect(clampPromoTiming({})).toEqual({
      intervalMs: PROMO_DEFAULT_INTERVAL_MS,
      durationMs: PROMO_DEFAULT_DURATION_MS,
    })
    expect(clampPromoTiming({ intervalMs: 100, durationMs: 50 })).toEqual({
      intervalMs: 5_000,
      durationMs: 1_000,
    })
    expect(clampPromoTiming({ intervalMs: 10_000, durationMs: 12_000 }).durationMs).toBeLessThan(
      10_000,
    )
  })

  it("construit la config depuis une room", () => {
    const cfg = promoConfigFromRoom({
      promoEnabled: true,
      promoMessage: "hello\nworld",
      promoLink: "https://example.com",
      promoCta: "Go",
      promoIntervalMs: 60_000,
      promoDurationMs: 5_000,
    })
    expect(cfg.enabled).toBe(true)
    expect(cfg.messages).toEqual(["hello", "world"])
    expect(cfg.link).toBe("https://example.com")
    expect(cfg.cta).toBe("Go")
    expect(cfg.intervalMs).toBe(60_000)
    expect(cfg.durationMs).toBe(5_000)
  })
})
