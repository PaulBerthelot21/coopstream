import { describe, expect, it } from "vitest"

import { normalizeGageStatus, pickGage } from "@/lib/overlay/gage"

const item = (id: string, status: string) => ({ id, status })

describe("pickGage", () => {
  it("renvoie null sans gage", () => {
    expect(pickGage([])).toBeNull()
  })

  it("ne retire jamais tant qu'un gage est en attente", () => {
    const result = pickGage([item("a", "IDLE"), item("b", "PENDING")], () => 0)
    expect(result).toEqual({ gage: item("b", "PENDING"), reused: true })
  })

  it("privilégie les gages pas encore faits", () => {
    const items = [item("a", "DONE"), item("b", "IDLE"), item("c", "DONE")]
    expect(pickGage(items, () => 0.99)?.gage.id).toBe("b")
  })

  it("retombe sur toute la liste quand tout est fait", () => {
    const items = [item("a", "DONE"), item("b", "DONE")]
    const result = pickGage(items, () => 0.99)
    expect(result).toEqual({ gage: item("b", "DONE"), reused: false })
  })
})

describe("normalizeGageStatus", () => {
  it("retombe sur IDLE pour une valeur inconnue", () => {
    expect(normalizeGageStatus("PENDING")).toBe("PENDING")
    expect(normalizeGageStatus("DONE")).toBe("DONE")
    expect(normalizeGageStatus("nope")).toBe("IDLE")
  })
})
