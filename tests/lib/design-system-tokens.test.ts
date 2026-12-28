import { describe, expect, it } from "vitest"

import { DS_PALETTE, DS_TRACK, DS_TYPE } from "@/components/ds/tokens"

describe("design system tokens", () => {
  it("keeps the cream and ember identity", () => {
    expect(DS_PALETTE.paper.hex).toBe("#f3eadc")
    expect(DS_PALETTE.ember.hex).toBe("#c2410c")
    expect(DS_PALETTE.beak.hex).toBe("#e07a2f")
  })

  it("locks the retained control-desk track", () => {
    expect(DS_TRACK).toBe("cles")
  })

  it("uses a modern grotesque for titles", () => {
    expect(DS_TYPE[0]?.spec).toContain("Bricolage Grotesque")
  })
})
