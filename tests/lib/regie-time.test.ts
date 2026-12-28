import { describe, expect, it } from "vitest"

import {
  formatFrenchCue,
  formatFrenchSpan,
  formatOffsetMs,
  parseFriendlyTimeMs,
  parseOffsetMs,
} from "@/lib/regie/time"
import { regieEventId } from "@/lib/regie/ids"

describe("regie time", () => {
  it("parse 00:35:00", () => {
    expect(parseOffsetMs("00:35:00")).toBe(35 * 60 * 1000)
    expect(formatOffsetMs(35 * 60 * 1000)).toBe("00:35:00")
  })

  it("refuse un offset invalide", () => {
    expect(parseOffsetMs("35:99")).toBeNull()
    expect(parseOffsetMs("abc")).toBeNull()
  })

  it("formule les moments en français naturel", () => {
    expect(formatFrenchSpan(10 * 60_000)).toBe("10 min")
    expect(formatFrenchCue(10 * 60_000, 30 * 60_000)).toBe("À 10 min, toutes les 30 min")
    expect(formatFrenchCue(35 * 60_000)).toBe("À 35 min")
    expect(formatFrenchCue(0)).toBe("Dès le début")
  })

  it("lit un moment saisi simplement", () => {
    expect(parseFriendlyTimeMs("10 min")).toBe(10 * 60_000)
    expect(parseFriendlyTimeMs("10")).toBe(10 * 60_000)
    expect(parseFriendlyTimeMs("1 h 30")).toBe(90 * 60_000)
    expect(parseFriendlyTimeMs("00:15:00")).toBe(15 * 60_000)
    expect(parseFriendlyTimeMs("abc")).toBeNull()
  })

  it("id unique session+event", () => {
    expect(regieEventId("sess-1", "toast-a")).toBe("sess-1:toast-a")
    expect(regieEventId("sess-1", "toast-a")).not.toBe(
      regieEventId("sess-2", "toast-a"),
    )
  })
})
