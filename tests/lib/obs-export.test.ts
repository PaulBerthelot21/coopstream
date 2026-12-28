import { describe, expect, it } from "vitest"

import { buildObsExport } from "@/lib/overlay/obs-export"

describe("buildObsExport", () => {
  it("injecte coopstreamKey et preset dans les URLs", () => {
    const payload = buildObsExport({
      origin: "https://coopstream.example",
      overlays: [
        { href: "/overlay-new-gage", title: "Gage" },
        { href: "/overlay-scoreboard", title: "CS2" },
      ],
      coopstreamKey: "room-42",
      preset: "lecalme-rebrand",
      channel: "streamer",
    })

    expect(payload.version).toBe(1)
    expect(payload.sources).toHaveLength(2)
    expect(payload.sources[0]?.url).toContain("coopstreamKey=room-42")
    expect(payload.sources[0]?.url).toContain("preset=lecalme-rebrand")
    expect(payload.sources[1]?.url).toContain("channel=streamer")
  })

  it("exporte /overlay-promo avec la taille dédiée", () => {
    const payload = buildObsExport({
      origin: "https://coopstream.example",
      overlays: [{ href: "/overlay-promo", title: "Promo CTA" }],
      coopstreamKey: "room-promo",
    })

    expect(payload.sources).toHaveLength(1)
    expect(payload.sources[0]?.width).toBe(1920)
    expect(payload.sources[0]?.height).toBe(320)
    expect(payload.sources[0]?.url).toContain("coopstreamKey=room-promo")
    expect(payload.sources[0]?.url).toContain("/overlay-promo")
  })

  it("exporte /overlay-regie-promo avec la taille promo", () => {
    const payload = buildObsExport({
      origin: "https://coopstream.example",
      overlays: [{ href: "/overlay-regie-promo", title: "Promotion" }],
      coopstreamKey: "room-promo",
    })
    expect(payload.sources[0]?.width).toBe(1920)
    expect(payload.sources[0]?.height).toBe(320)
    expect(payload.sources[0]?.url).toContain("/overlay-regie-promo")
  })

  it("exporte /overlay-regie-toast avec la taille toast", () => {
    const payload = buildObsExport({
      origin: "https://coopstream.example",
      overlays: [{ href: "/overlay-regie-toast", title: "Toast régie" }],
      coopstreamKey: "room-regie",
      channel: "bryan",
    })
    expect(payload.sources[0]?.width).toBe(420)
    expect(payload.sources[0]?.height).toBe(180)
    expect(payload.sources[0]?.url).toContain("coopstreamKey=room-regie")
  })
})
