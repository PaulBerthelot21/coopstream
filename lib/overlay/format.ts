export type OverlayFormat = "landscape" | "portrait"

export function parseOverlayFormat(value: unknown): OverlayFormat {
  return value === "portrait" ? "portrait" : "landscape"
}

export function overlayFrameScale(width: number, height: number) {
  return Math.max(0, Math.min(width / 540, height / 960))
}
