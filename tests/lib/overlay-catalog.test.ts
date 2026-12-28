import { describe, expect, it } from "vitest"

import {
  ORIGINAL_OVERLAY_HREFS,
  OVERLAY_FAMILIES,
  OVERLAYS,
  overlaysForFamily,
} from "@/lib/overlay/catalog"
import { buildOverlayRelativeHref } from "@/lib/overlay/library-href"

const defaults = {
  origin: "https://coopstream.example",
  isAuthed: true,
  coopstreamKey: "room-42",
  channel: "Streamer",
  preset: "default",
  overlayPlatform: "youtube",
  overlayHandle: "",
  chibiVariant: "goal",
  animateTitle: true,
  animateChibi: true,
  timerSeconds: "300",
  sceneFormats: {},
  introSeconds: "300",
  introSubtitle: "",
  introFx: "medium" as const,
  outroTitle: "Merci d'avoir suivi",
  outroSubtitle: "",
  outroFx: "medium" as const,
  pauseTitle: "Pause",
  pauseSubtitle: "",
  pauseFx: "medium" as const,
  intro3dSeconds: "300",
  intro3dSubtitle: "",
  intro3dFx: "medium" as const,
  intro3dScene: "portal",
  introCsSeconds: "300",
  introCsSubtitle: "",
  introCsFx: "medium" as const,
}

describe("overlay catalog", () => {
  it("conserve les 27 sources d’origine et les range en cinq familles", () => {
    expect(ORIGINAL_OVERLAY_HREFS).toHaveLength(27)
    for (const href of ORIGINAL_OVERLAY_HREFS) {
      expect(OVERLAYS.some((overlay) => overlay.href === href)).toBe(true)
    }
    expect(OVERLAY_FAMILIES.map((family) => family.id)).toEqual([
      "scenes",
      "widgets",
      "alerts",
      "games",
      "visuals",
    ])
    expect(overlaysForFamily("scenes", "default").map((overlay) => overlay.href)).toEqual([
      "/overlay-intro",
      "/overlay-outro",
      "/overlay-pause",
    ])
    expect(overlaysForFamily("widgets", "default").some((overlay) => overlay.href === "/overlay-talk")).toBe(false)
    expect(OVERLAYS.some((overlay) => overlay.href === "/overlay-talk")).toBe(true)
    expect(OVERLAYS.some((overlay) => overlay.href === "/overlay-scene-chat")).toBe(true)
    expect(OVERLAYS.some((overlay) => overlay.href === "/overlay-intro-3d")).toBe(true)
    expect(OVERLAYS.some((overlay) => overlay.href === "/overlay-intro-cs")).toBe(true)
    expect(overlaysForFamily("visuals", "default").map((overlay) => overlay.href)).toEqual([
      "/overlay-timer",
      "/overlay-camera",
    ])
    expect(overlaysForFamily("visuals", "lecalme-rebrand")).toHaveLength(5)
    expect(overlaysForFamily("alerts", "default").some((overlay) => overlay.href === "/overlay-promo")).toBe(true)
    expect(overlaysForFamily("alerts", "default").some((overlay) => overlay.href === "/overlay-regie-promo")).toBe(true)
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-promo")?.title).toBe("Carrousel Promotion")
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-regie-promo")?.title).toBe("Promotion")
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-regie-toast")?.title).toBe("Notification")
  })
})

describe("buildOverlayRelativeHref", () => {
  it("injecte coopstreamKey, channel et preset comme avant", () => {
    expect(
      buildOverlayRelativeHref({ ...defaults, href: "/overlay-new-follower" }),
    ).toBe("/overlay-new-follower?coopstreamKey=room-42&channel=streamer")
    expect(
      buildOverlayRelativeHref({
        ...defaults,
        href: "/overlay-new-follower",
        preset: "lecalme-rebrand",
      }),
    ).toBe("/overlay-new-follower?coopstreamKey=room-42&channel=streamer&preset=lecalme-rebrand")
    expect(
      buildOverlayRelativeHref({ ...defaults, href: "/overlay-camera", preset: "lecalme-rebrand" }),
    ).toBe("/overlay-camera?preset=lecalme-rebrand")
    expect(
      buildOverlayRelativeHref({ ...defaults, href: "/overlay-new-gage" }),
    ).toBe("/overlay-new-gage?coopstreamKey=room-42")
    expect(
      buildOverlayRelativeHref({ ...defaults, href: "/overlay-regie-promo" }),
    ).toBe("/overlay-regie-promo?coopstreamKey=room-42")
  })

  it("garde les paramètres d’intro, portrait et titre animé", () => {
    expect(
      buildOverlayRelativeHref({
        ...defaults,
        href: "/overlay-intro",
        introSeconds: "180",
        introSubtitle: "Bientôt",
        introFx: "low",
        sceneFormats: { "/overlay-intro": "portrait" },
      }),
    ).toBe("/overlay-intro?coopstreamKey=room-42&channel=streamer&format=portrait&seconds=180&subtitle=Bient%C3%B4t&fx=low")
    expect(
      buildOverlayRelativeHref({ ...defaults, href: "/overlay-brand-title", animateTitle: false }),
    ).toBe("/overlay-brand-title?animate=0")
  })
})
