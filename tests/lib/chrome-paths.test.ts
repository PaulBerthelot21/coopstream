import { describe, expect, it } from "vitest"

import { isBareChromePath, isOverlayOnlyPath } from "@/lib/chrome-paths"

describe("chrome paths", () => {
  it("hides the control chrome on OBS overlay sources", () => {
    expect(isOverlayOnlyPath("/overlay-music")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-promo")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-regie-promo")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-regie-toast")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-talk")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-defi-carrousel")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-wheel-result")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-new-gage")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-scoreboard")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-clips-wall")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-sound-cue")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-intro-3d")).toBe(true)
    expect(isOverlayOnlyPath("/overlay-intro-cs")).toBe(true)
  })

  it("keeps chrome on the overlay library and alert tester", () => {
    expect(isOverlayOnlyPath("/overlay")).toBe(false)
    expect(isOverlayOnlyPath("/overlay/scenes")).toBe(false)
    expect(isOverlayOnlyPath("/overlay-test")).toBe(false)
    expect(isBareChromePath("/overlay")).toBe(false)
    expect(isBareChromePath("/overlay/widgets")).toBe(false)
  })

  it("keeps the design system as a private bare page", () => {
    expect(isBareChromePath("/design-system")).toBe(true)
  })
})
