import type { OverlayFormat } from "@/lib/overlay/format"

export type OverlayFx = "low" | "medium" | "high" | "off"

export type OverlayLibraryHrefInput = {
  href: string
  origin?: string
  isAuthed: boolean
  coopstreamKey: string
  channel: string
  preset: string
  overlayPlatform: string
  overlayHandle: string
  chibiVariant: string
  animateTitle: boolean
  animateChibi: boolean
  timerSeconds: string
  sceneFormats: Record<string, OverlayFormat>
  introSeconds: string
  introSubtitle: string
  introFx: OverlayFx
  outroTitle: string
  outroSubtitle: string
  outroFx: OverlayFx
  pauseTitle: string
  pauseSubtitle: string
  pauseFx: OverlayFx
  intro3dSeconds: string
  intro3dSubtitle: string
  intro3dFx: OverlayFx
  intro3dScene: string
  introCsSeconds: string
  introCsSubtitle: string
  introCsFx: OverlayFx
  musicKey?: string
}

const KEY_HREFS = new Set([
  "/overlay-social",
  "/overlay-followers-summary",
  "/overlay-defi-carrousel",
  "/overlay-wheel-result",
  "/overlay-follower-goal",
  "/overlay-promo",
  "/overlay-regie-toast",
  "/overlay-regie-promo",
  "/overlay-wheel-texte",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-new-gage",
  "/overlay-sound-cue",
  "/overlay-scoreboard",
  "/overlay-clips-wall",
  "/overlay-intro",
  "/overlay-outro",
  "/overlay-pause",
  "/overlay-scene-chat",
  "/overlay-planning",
])

const CHANNEL_HREFS = new Set([
  "/overlay-followers-summary",
  "/overlay-chat",
  "/overlay-comments",
  "/overlay-planning",
  "/overlay-follower-goal",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-regie-toast",
  "/overlay-wheel-texte",
  "/overlay-intro",
  "/overlay-outro",
  "/overlay-pause",
  "/overlay-scene-chat",
  "/overlay-talk",
])

const PRESET_HREFS = new Set([
  "/overlay-social",
  "/overlay-followers-summary",
  "/overlay-timer",
  "/overlay-background",
  "/overlay-chat",
  "/overlay-comments",
  "/overlay-planning",
  "/overlay-camera",
  "/overlay-defi-carrousel",
  "/overlay-wheel-result",
  "/overlay-follower-goal",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-wheel-texte",
  "/overlay-regie-toast",
  "/overlay-regie-promo",
  "/overlay-promo",
  "/overlay-intro",
  "/overlay-outro",
  "/overlay-pause",
  "/overlay-scene-chat",
  "/overlay-talk",
])

export function normalizeChannel(input: string) {
  let ch = input.trim()
  ch = ch.replace(/^@/, "")
  ch = ch.replace(/^https?:\/\/(www\.)?twitch\.tv\//i, "")
  ch = ch.split("/")[0] ?? ""
  return ch.toLowerCase()
}

function applySceneFx(url: URL, title: string, subtitle: string, fx: OverlayFx) {
  const nextTitle = title.trim()
  if (nextTitle) url.searchParams.set("title", nextTitle)
  const sub = subtitle.trim()
  if (sub) url.searchParams.set("subtitle", sub)
  if (fx !== "medium") url.searchParams.set("fx", fx)
}

export function buildOverlayRelativeHref(input: OverlayLibraryHrefInput) {
  const { href } = input
  const url = new URL(href, input.origin || "http://localhost")

  if (input.isAuthed) {
    if (KEY_HREFS.has(href) && input.coopstreamKey) {
      url.searchParams.set("coopstreamKey", input.coopstreamKey)
    }
    if (CHANNEL_HREFS.has(href) && input.channel) {
      url.searchParams.set("channel", normalizeChannel(input.channel))
    }
  }

  if (input.preset !== "default" && PRESET_HREFS.has(href)) {
    url.searchParams.set("preset", input.preset)
  }

  if (["/overlay-intro", "/overlay-pause", "/overlay-outro"].includes(href) && input.sceneFormats[href] === "portrait") {
    url.searchParams.set("format", "portrait")
  }
  if (href === "/overlay-brand-title") url.searchParams.set("animate", input.animateTitle ? "1" : "0")
  if (href === "/overlay-social") {
    url.searchParams.set("platform", input.overlayPlatform)
    if (input.overlayHandle.trim()) url.searchParams.set("handle", input.overlayHandle.trim())
  }
  if (href === "/overlay-followers-summary" && input.channel.trim()) {
    url.searchParams.set("channel", normalizeChannel(input.channel))
  }
  if (href === "/overlay-chibi") {
    url.searchParams.set("variant", input.chibiVariant)
    url.searchParams.set("animate", input.animateChibi ? "1" : "0")
  }
  if (href === "/overlay-timer") {
    const value = Number(input.timerSeconds)
    url.searchParams.set(
      "seconds",
      String(Number.isFinite(value) ? Math.max(0, Math.min(86400, Math.floor(value))) : 300),
    )
  }
  if (href === "/overlay-intro") {
    const sec = Number(input.introSeconds)
    if (Number.isFinite(sec) && sec > 0) url.searchParams.set("seconds", String(Math.floor(sec)))
    const sub = input.introSubtitle.trim()
    if (sub) url.searchParams.set("subtitle", sub)
    if (input.introFx !== "medium") url.searchParams.set("fx", input.introFx)
  }
  if (href === "/overlay-outro") {
    applySceneFx(url, input.outroTitle, input.outroSubtitle, input.outroFx)
  }
  if (href === "/overlay-pause") {
    applySceneFx(url, input.pauseTitle, input.pauseSubtitle, input.pauseFx)
  }
  if (href === "/overlay-intro-3d") {
    const sec = Number(input.intro3dSeconds)
    if (Number.isFinite(sec) && sec > 0) url.searchParams.set("seconds", String(Math.floor(sec)))
    const sub = input.intro3dSubtitle.trim()
    if (sub) url.searchParams.set("subtitle", sub)
    if (input.intro3dFx !== "medium") url.searchParams.set("fx", input.intro3dFx)
    if (input.intro3dScene && input.intro3dScene !== "portal") url.searchParams.set("scene", input.intro3dScene)
  }
  if (href === "/overlay-intro-cs") {
    const sec = Number(input.introCsSeconds)
    if (Number.isFinite(sec) && sec > 0) url.searchParams.set("seconds", String(Math.floor(sec)))
    const sub = input.introCsSubtitle.trim()
    if (sub) url.searchParams.set("subtitle", sub)
    if (input.introCsFx !== "medium") url.searchParams.set("fx", input.introCsFx)
  }
  if (href === "/overlay-music" && input.musicKey) {
    url.searchParams.set("key", input.musicKey)
  }

  if (!url.searchParams.toString()) return url.pathname
  return `${url.pathname}?${url.searchParams.toString()}`
}

export function previewHref(relativeHref: string, demo?: boolean) {
  if (!demo) return relativeHref
  const url = new URL(relativeHref, "http://localhost")
  url.searchParams.set("demo", "1")
  return `${url.pathname}?${url.searchParams.toString()}`
}
