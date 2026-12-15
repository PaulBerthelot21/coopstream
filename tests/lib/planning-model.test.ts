import { describe, expect, it } from "vitest"
import {
  PlanningSchema,
  defaultAccentLineForRange,
  defaultPlanning,
  dayLabel,
  normalizePlanning,
  resolveAccentLine,
  resolveKicker,
  suggestedAccentLine,
  suggestedKicker,
} from "@/lib/planning/model"
import { timelineBounds } from "@/lib/planning/timeline"

describe("planning day scope", () => {
  it("crée un planning journée avec plage 8h–00h", () => {
    const state = defaultPlanning("day")
    expect(state.scope).toBe("day")
    expect(state.timelineStart).toBe("08:00")
    expect(state.timelineEnd).toBe("00:00")
    expect(state.days[0]?.status).toBe("live")
    expect(state.days[0]?.events.length).toBeGreaterThanOrEqual(1)
  })

  it("calcule une ligne d’accent du type 16H DE LIVE", () => {
    expect(defaultAccentLineForRange("08:00", "00:00")).toBe("16H DE LIVE · 8H – 00H")
  })

  it("accepte un brouillon semaine legacy sans kicker/accentLine/scope", () => {
    const week = defaultPlanning("week")
    const { kicker: _k, accentLine: _a, scope: _s, dayDate: _d, ...legacy } = week
    const parsed = PlanningSchema.safeParse(legacy)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    const normalized = normalizePlanning(parsed.data)
    expect(normalized.scope).toBe("week")
    expect(resolveKicker(normalized).length).toBeGreaterThan(0)
    expect(resolveAccentLine(normalized).length).toBeGreaterThan(0)
  })

  it("préfère les textes custom aux suggestions", () => {
    const state = {
      ...defaultPlanning("day"),
      kicker: "DIMANCHE 20 DÉCEMBRE",
      title: "DERNIER LIVE DE L'ANNEE",
      accentLine: "16H DE LIVE - 8H - 00H",
    }
    expect(resolveKicker(state)).toBe("DIMANCHE 20 DÉCEMBRE")
    expect(resolveAccentLine(state)).toBe("16H DE LIVE - 8H - 00H")
    expect(state.title).toBe("DERNIER LIVE DE L'ANNEE")
  })

  it("timelineBounds gère 08:00 → 00:00", () => {
    const state = defaultPlanning("day")
    const bounds = timelineBounds(state)
    expect(bounds.duration).toBe(16 * 60)
  })

  it("dayLabel formate une date FR en majuscules", () => {
    expect(dayLabel("2026-12-20")).toContain("DÉCEMBRE")
    expect(suggestedKicker({ scope: "day", dayDate: "2026-12-20", weekStart: "2026-12-14", showDates: true })).toContain("20")
    expect(suggestedAccentLine(defaultPlanning("day"))).toMatch(/DE LIVE/)
  })
})
