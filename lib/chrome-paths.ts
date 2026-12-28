export const OVERLAY_ONLY_PATHS = [
  "/overlay-music",
  "/overlay-background",
  "/overlay-social",
  "/overlay-followers-summary",
  "/overlay-brand-title",
  "/overlay-chibi",
  "/overlay-timer",
  "/overlay-defi-carrousel",
  "/overlay-wheel-result",
  "/overlay-chat",
  "/overlay-comments",
  "/overlay-planning",
  "/overlay-camera",
  "/overlay-follower-goal",
  "/overlay-intro",
  "/overlay-outro",
  "/overlay-pause",
  "/overlay-scene-chat",
  "/overlay-last-follower",
  "/overlay-new-follower",
  "/overlay-new-sub",
  "/overlay-new-raid",
  "/overlay-new-gage",
  "/overlay-regie-toast",
  "/overlay-regie-promo",
  "/overlay-sound-cue",
  "/overlay-wheel-texte",
  "/overlay-scoreboard",
  "/overlay-clips-wall",
  "/overlay-promo",
  "/overlay-intro-3d",
  "/overlay-intro-cs",
  "/overlay-talk",
] as const

export function isOverlayOnlyPath(pathname: string) {
  if (pathname === "/overlay-test" || pathname.startsWith("/overlay-test/")) return false
  if (pathname === "/overlay" || pathname.startsWith("/overlay/")) return false
  return pathname.startsWith("/overlay-")
}

export function isBareChromePath(pathname: string) {
  return isOverlayOnlyPath(pathname) || pathname.startsWith("/design-system")
}
