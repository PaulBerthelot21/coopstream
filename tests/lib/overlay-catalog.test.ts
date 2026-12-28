import { describe, expect, it } from "vitest"

import {
  ORIGINAL_OVERLAY_HREFS,
  OVERLAY_FAMILIES,
  OVERLAYS,
  overlaysForFamily,
} from "@/lib/overlay/catalog"
import { buildOverlayRelativeHref, previewHref } from "@/lib/overlay/library-href"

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
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-new-follower")?.previewDemo).toBe(true)
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-new-sub")?.previewDemo).toBe(true)
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-new-raid")?.previewDemo).toBe(true)
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-regie-toast")?.previewDemo).toBe(true)
    expect(overlaysForFamily("games", "default").map((overlay) => overlay.href)).toEqual([
      "/overlay-wheel-texte",
      "/overlay-defi-carrousel",
      "/overlay-wheel-result",
    ])
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-defi-carrousel")?.title).toBe(
      "Carrousel de défis",
    )
    expect(OVERLAYS.find((overlay) => overlay.href === "/overlay-wheel-result")?.title).toBe(
      "Résultat de la roue",
    )
    for (const href of [
      "/overlay-new-gage",
      "/overlay-scoreboard",
      "/overlay-clips-wall",
      "/overlay-sound-cue",
    ]) {
      expect(OVERLAYS.some((overlay) => overlay.href === href)).toBe(true)
      expect(overlaysForFamily("games", "default").some((overlay) => overlay.href === href)).toBe(
        false,
      )
    }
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
    expect(
      buildOverlayRelativeHref({
        ...defaults,
        href: "/overlay-regie-toast",
        preset: "lecalme-rebrand",
      }),
    ).toBe(
      "/overlay-regie-toast?coopstreamKey=room-42&channel=streamer&preset=lecalme-rebrand",
    )
    expect(
      buildOverlayRelativeHref({
        ...defaults,
        href: "/overlay-regie-promo",
        preset: "lecalme-rebrand",
      }),
    ).toBe("/overlay-regie-promo?coopstreamKey=room-42&preset=lecalme-rebrand")
    expect(
      buildOverlayRelativeHref({
        ...defaults,
        href: "/overlay-promo",
        preset: "lecalme-rebrand",
      }),
    ).toBe("/overlay-promo?coopstreamKey=room-42&preset=lecalme-rebrand")
    expect(
      previewHref(
        "/overlay-new-follower?coopstreamKey=room-42&channel=streamer&preset=lecalme-rebrand",
        true,
      ),
    ).toBe(
      "/overlay-new-follower?coopstreamKey=room-42&channel=streamer&preset=lecalme-rebrand&demo=1",
    )
    expect(
      buildOverlayRelativeHref({ ...defaults, href: "/overlay-defi-carrousel" }),
    ).toBe("/overlay-defi-carrousel?coopstreamKey=room-42")
    expect(
      buildOverlayRelativeHref({
        ...defaults,
        href: "/overlay-wheel-result",
        preset: "lecalme-rebrand",
      }),
    ).toBe("/overlay-wheel-result?coopstreamKey=room-42&preset=lecalme-rebrand")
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
