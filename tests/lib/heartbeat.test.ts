import { describe, expect, it } from "vitest"

import { formatPingAge, parseWheelStatus, sanitizeOverlayId } from "@/lib/overlay/heartbeat"
import { readOverlayKey } from "@/lib/overlay/use-overlay-heartbeat"

describe("heartbeat helpers", () => {
  it("formate l'âge du dernier ping", () => {
    expect(formatPingAge(1000)).toBe("à l’instant")
    expect(formatPingAge(12_000)).toBe("il y a 12s")
    expect(formatPingAge(125_000)).toBe("il y a 2 min")
    expect(formatPingAge(2 * 3600_000)).toBe("il y a 2 h")
    expect(formatPingAge(-500)).toBe("à l’instant")
  })

  it("nettoie le nom d'overlay", () => {
    expect(sanitizeOverlayId("/overlay-chat")).toBe("/overlay-chat")
    expect(sanitizeOverlayId("  ")).toBe("unknown")
    expect(sanitizeOverlayId(42)).toBe("unknown")
    expect(sanitizeOverlayId("/a".repeat(100)).length).toBe(48)
  })

  it("valide le statut EventSub", () => {
    expect(parseWheelStatus("subscribed")).toBe("subscribed")
    expect(parseWheelStatus("nope")).toBeNull()
    expect(parseWheelStatus(undefined)).toBeNull()
  })

  it("lit la clé depuis la query", () => {
    expect(readOverlayKey("?coopstreamKey=abc")).toBe("abc")
    expect(readOverlayKey("?scopeKey= legacy ")).toBe("legacy")
    expect(readOverlayKey("")).toBe("")
  })
})
