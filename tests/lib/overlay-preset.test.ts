import { describe, expect, it } from "vitest"

import { parseOverlayPreset, resolveWorkspacePreset } from "@/lib/overlay/presets"

describe("overlay preset resolution", () => {
  it("résout le preset workspace dans les deux sens", () => {
    expect(resolveWorkspacePreset("default")).toBe("default")
    expect(resolveWorkspacePreset("lecalme-rebrand")).toBe("lecalme-rebrand")
    expect(resolveWorkspacePreset("lecalme")).toBe("lecalme-rebrand")
    expect(resolveWorkspacePreset(null)).toBe("default")
    expect(resolveWorkspacePreset("inconnu")).toBe("default")
  })

  it("garde la variante OBS lue depuis l’URL", () => {
    expect(parseOverlayPreset(undefined)).toBe("default")
    expect(parseOverlayPreset("default")).toBe("default")
    expect(parseOverlayPreset("lecalme-rebrand")).toBe("lecalme-rebrand")
    expect(parseOverlayPreset("lecalme")).toBe("lecalme")
  })
})
