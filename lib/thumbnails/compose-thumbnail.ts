import { foregroundOrder } from "./layers"
import { getBadgePreset } from "@/lib/thumbnails/badges"
import {
  ensureThumbnailFont,
  getThumbnailFont,
} from "@/lib/thumbnails/fonts"
import {
  createBadgeItem,
  createTextItem,
  textFromTemplate,
} from "@/lib/thumbnails/text-items"
import {
  DEFAULT_EFFECTS,
  THUMB_H,
  THUMB_W,
  type ImageFit,
  type LayerState,
  type RelRect,
  type TextItem,
  type ThumbnailEditorState,
  type ThumbnailEffects,
  type ThumbnailTemplate,
  type TitleStyle,
} from "@/lib/thumbnails/types"
import { getThumbnailTemplate } from "@/lib/thumbnails/templates"
import { portraitBounds } from "@/lib/thumbnails/portrait-bounds"

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n))
}

function toPx(r: RelRect) {
  return {
    x: r.x * THUMB_W,
    y: r.y * THUMB_H,
    w: r.w * THUMB_W,
    h: r.h * THUMB_H,
  }
}

const imageCache = new Map<string, Promise<HTMLImageElement>>()
function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url)
  if (cached) return cached
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => { imageCache.delete(url); reject(new Error(`Impossible de charger ${url}`)) }
    img.src = url
  })
  if (imageCache.size >= 24) imageCache.delete(imageCache.keys().next().value!)
  imageCache.set(url, promise)
  return promise
}

function fittedDrawBox(
  img: HTMLImageElement,
  rect: RelRect,
  fit: ImageFit,
  trimPortrait: boolean,
) {
  const box = toPx(rect)
  const source = trimPortrait ? portraitBounds(img) : { x: 0, y: 0, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height }
  const iw = source.width
  const ih = source.height
  if (!iw || !ih || box.w <= 0 || box.h <= 0) return null

  const scale =
    fit === "cover"
      ? Math.max(box.w / iw, box.h / ih)
      : Math.min(box.w / iw, box.h / ih)

  const dw = iw * scale
  const dh = ih * scale
  const dx = box.x + (box.w - dw) / 2
  // Portraits with a cropped torso should meet the bottom of their preset slot.
  const dy = trimPortrait && fit === "contain" ? box.y + box.h - dh : box.y + (box.h - dh) / 2
  return { box, dx, dy, dw, dh, source }
}

function drawFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  rect: RelRect,
  fit: ImageFit,
  shadow?: { blur: number; opacity: number } | null,
  trimPortrait = false,
) {
  const fitted = fittedDrawBox(img, rect, fit, trimPortrait)
  if (!fitted) return
  const { box, dx, dy, dw, dh, source } = fitted

  ctx.save()
  if (fit === "cover") {
    ctx.beginPath()
    ctx.rect(box.x, box.y, box.w, box.h)
    ctx.clip()
  }
  if (shadow && shadow.opacity > 0) {
    ctx.shadowColor = `rgba(0,0,0,${clamp01(shadow.opacity)})`
    ctx.shadowBlur = shadow.blur
    ctx.shadowOffsetX = Math.round(shadow.blur * 0.15)
    ctx.shadowOffsetY = Math.round(shadow.blur * 0.35)
  }
  ctx.drawImage(img, source.x, source.y, source.width, source.height, dx, dy, dw, dh)
  ctx.restore()
}

function drawBgEffects(
  ctx: CanvasRenderingContext2D,
  effects: ThumbnailEffects,
) {
  const wash = clamp01(effects.purpleWash ?? 0)
  if (wash > 0) {
    const tint = ctx.createLinearGradient(0, THUMB_H, THUMB_W, 0)
    tint.addColorStop(0, `rgba(46,16,101,${wash * .85})`)
    tint.addColorStop(1, `rgba(139,92,246,${wash * .25})`)
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, THUMB_W, THUMB_H)
  }
  // Grade gauche neutre
  const left = clamp01(effects.leftShade)
  if (left > 0.01) {
    const g = ctx.createLinearGradient(0, 0, THUMB_W * 0.58, 0)
    g.addColorStop(0, `rgba(0,0,0,${0.55 * left})`)
    g.addColorStop(0.5, `rgba(0,0,0,${0.2 * left})`)
    g.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, THUMB_W, THUMB_H)
  }

  // Voile ombré zone titres (bas-gauche) — fait ressortir le texte sur ciné clair
  const veil = clamp01(effects.textVeil ?? 0)
  if (veil > 0.01) {
    // Dégradé depuis le coin bas-gauche
    const corner = ctx.createRadialGradient(
      0,
      THUMB_H,
      THUMB_H * 0.05,
      THUMB_W * 0.08,
      THUMB_H * 0.92,
      THUMB_W * 0.72,
    )
    corner.addColorStop(0, `rgba(0,0,0,${0.78 * veil})`)
    corner.addColorStop(0.45, `rgba(0,0,0,${0.42 * veil})`)
    corner.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = corner
    ctx.fillRect(0, 0, THUMB_W, THUMB_H)

    // Renfort horizontal bas (sol clair du gameplay)
    const bottom = ctx.createLinearGradient(0, THUMB_H * 0.35, 0, THUMB_H)
    bottom.addColorStop(0, "rgba(0,0,0,0)")
    bottom.addColorStop(0.45, `rgba(0,0,0,${0.22 * veil})`)
    bottom.addColorStop(1, `rgba(0,0,0,${0.55 * veil})`)
    ctx.fillStyle = bottom
    // Clip approximatif côté texte (gauche ~55%)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, THUMB_W * 0.58, THUMB_H)
    ctx.clip()
    ctx.fillRect(0, 0, THUMB_W, THUMB_H)
    ctx.restore()
  }

  const vig = clamp01(effects.vignette)
  if (vig > 0.01) {
    const rad = ctx.createRadialGradient(
      THUMB_W * 0.55,
      THUMB_H * 0.4,
      THUMB_H * 0.15,
      THUMB_W * 0.5,
      THUMB_H * 0.5,
      THUMB_W * 0.78,
    )
    rad.addColorStop(0, "rgba(0,0,0,0)")
    rad.addColorStop(1, `rgba(0,0,0,${0.42 * vig})`)
    ctx.fillStyle = rad
    ctx.fillRect(0, 0, THUMB_W, THUMB_H)
  }
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  tracking = 0,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = words[0]!
  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`
    if (measureTrackedWidth(ctx, next, tracking) <= maxWidth) {
      current = next
    } else {
      lines.push(current)
      current = words[i]!
    }
  }
  lines.push(current)
  return lines
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

type DrawTextOpts = {
  verticalAlign?: TextItem["verticalAlign"]
  paddingTop?: number
  paddingBottom?: number
  paddingX?: number
  lineHeight?: number
  letterSpacing?: number
  shadow?: number
  fontId: string
  italic: boolean
  uppercase: boolean
  strokeWidth: number
  fillMode: "solid" | "outline"
  tightTracking: boolean
}

function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  line: string,
  trackingPx: number,
) {
  if (Math.abs(trackingPx) < 0.1) return ctx.measureText(line).width
  let w = 0
  for (let i = 0; i < line.length; i++) {
    w += ctx.measureText(line[i]!).width
    if (i < line.length - 1) w += trackingPx
  }
  return w
}

function strokeTracked(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  trackingPx: number,
) {
  if (Math.abs(trackingPx) < 0.1) {
    ctx.strokeText(line, x, y)
    return
  }
  let cursor = x
  for (const ch of line) {
    ctx.strokeText(ch, cursor, y)
    cursor += ctx.measureText(ch).width + trackingPx
  }
}

function fillTracked(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  trackingPx: number,
) {
  if (Math.abs(trackingPx) < 0.1) {
    ctx.fillText(line, x, y)
    return
  }
  let cursor = x
  for (const ch of line) {
    ctx.fillText(ch, cursor, y)
    cursor += ctx.measureText(ch).width + trackingPx
  }
}

function drawPlainText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rect: RelRect,
  style: TitleStyle,
  sizeScale: number,
  opts: DrawTextOpts,
) {
  const font = getThumbnailFont(opts.fontId)
  const outer = toPx(rect)
  const px = Math.min(opts.paddingX ?? 0, Math.max(0, (outer.w - 1) / 2))
  const pt = Math.min(opts.paddingTop ?? 0, Math.max(0, outer.h - 1))
  const pb = Math.min(opts.paddingBottom ?? 0, Math.max(0, outer.h - pt - 1))
  const box = { x: outer.x + px, y: outer.y + pt, w: outer.w - px * 2, h: outer.h - pt - pb }
  const fontSize = Math.max(18, style.fontSize * sizeScale)
  const italic = opts.italic ? "italic " : ""
  ctx.font = `${italic}${font.weight} ${fontSize}px ${font.stack}`
  ctx.textBaseline = "top"
  ctx.lineJoin = "round"
  ctx.miterLimit = 2

  const raw = opts.uppercase ? text.toUpperCase() : text
  const trackingPx = opts.letterSpacing ?? (opts.tightTracking ? fontSize * -0.04 : 0)
  const maxW = box.w * clamp01(style.maxWidth)
  const lineH =
    fontSize * (opts.lineHeight ?? (opts.fillMode === "outline" ? 0.82 : style.lineHeight))
  const lines = raw.split("\n").flatMap(paragraph => paragraph.trim() ? wrapLines(ctx, paragraph, maxW, trackingPx) : [""])
  const blockH = lines.length * lineH
  let y = box.y + Math.max(0, (box.h - blockH) / 2)
  if (opts.verticalAlign) {
    // Position the visible glyphs, avoiding the invisible ascent above capital letters.
    const metrics = lines.map(line => ctx.measureText(line || "M"))
    const tops = metrics.map((m, i) => i * lineH - m.actualBoundingBoxAscent)
    const bottoms = metrics.map((m, i) => i * lineH + m.actualBoundingBoxDescent)
    const top = Math.min(...tops)
    const inkHeight = Math.max(...bottoms) - top
    const free = Math.max(0, box.h - inkHeight)
    y = box.y - top + (opts.verticalAlign === "bottom" ? free : opts.verticalAlign === "center" ? free / 2 : 0)
  }

  const outline = opts.fillMode === "outline"
  const fillColor = outline
    ? null
    : !style.color || style.color === "transparent"
      ? "#ffffff"
      : style.color

  const strokeColor = outline
    ? style.strokeColor && style.strokeColor !== "transparent"
      ? style.strokeColor
      : "rgba(255,255,255,0.92)"
    : style.strokeColor
  const hasStroke =
    Boolean(strokeColor) &&
    strokeColor !== "transparent" &&
    (outline || opts.strokeWidth > 0)
  const strokeW = outline
    ? Math.max(2.2, Math.min(4.2, fontSize * 0.036))
    : Math.max(1, opts.strokeWidth * sizeScale)

  for (const line of lines) {
    const tw = measureTrackedWidth(ctx, line, trackingPx)
    let x = box.x
    if (style.align === "center") x = box.x + (box.w - tw) / 2
    if (style.align === "right") x = box.x + box.w - tw

    // Même esprit que l’intro : ombre douce, pas de « punch stroke » YouTube
    ctx.save()
    const shadow = clamp01(opts.shadow ?? .75)
    ctx.shadowColor = `rgba(10,2,30,${shadow})`
    ctx.shadowBlur = (outline ? 34 : 26) * shadow
    ctx.shadowOffsetY = (outline ? 9 : 6) * shadow

    if (hasStroke) {
      ctx.strokeStyle = strokeColor!
      ctx.lineWidth = strokeW
      strokeTracked(ctx, line, x, y, trackingPx)
    }
    if (fillColor) {
      ctx.fillStyle = fillColor
      fillTracked(ctx, line, x, y, trackingPx)
    }
    ctx.restore()

    if (hasStroke) {
      ctx.strokeStyle = strokeColor!
      ctx.lineWidth = strokeW
      strokeTracked(ctx, line, x, y, trackingPx)
    }
    if (fillColor) {
      ctx.fillStyle = fillColor
      fillTracked(ctx, line, x, y, trackingPx)
    }

    y += lineH
  }
}

export function drawBadge(ctx: CanvasRenderingContext2D, item: TextItem) {
  const preset = getBadgePreset(item.badgeVariant ?? "rediff")
  const style = item.badgeStyle ?? {}
  const appearance = style.appearance ?? "glass"
  const box = toPx(item.rect)
  if (box.w <= 0 || box.h <= 0) return
  const accent = style.accent ?? preset.bg
  const font = getThumbnailFont(item.fontId || "montserrat")
  const label = (item.uppercase ? item.text.toUpperCase() : item.text).trim() || "BADGE"
  const padding = Math.min(style.padding ?? 14, box.w / 4)
  const marker = style.marker ?? "square"
  const markerSize = marker === "none" ? 0 : Math.min(12, box.h * .22)
  const markerSpace = markerSize ? markerSize + 10 : 0
  const available = Math.max(1, box.w - padding * 2 - markerSpace)
  let fontSize = Math.max(1, Math.min(box.h * .5, 34) * item.sizeScale)
  const trackingRatio = style.tracking ?? .12
  ctx.save()
  ctx.font = `${item.italic ? "italic " : ""}700 ${fontSize}px ${font.stack}`
  const measured = measureTrackedWidth(ctx, label, fontSize * trackingRatio)
  fontSize *= Math.min(1, available / Math.max(1, measured), Math.max(1, box.h - 8) / fontSize)
  const tracking = fontSize * trackingRatio
  ctx.font = `${item.italic ? "italic " : ""}700 ${fontSize}px ${font.stack}`
  const textWidth = measureTrackedWidth(ctx, label, tracking)
  const width = box.w
  const height = box.h
  const border = Math.min(style.borderWidth ?? 1, height / 2, width / 2)
  const radius = Math.min(style.radius ?? 6, height / 2, width / 2)
  ctx.globalAlpha = clamp01(style.opacity ?? 1)
  if ((item.shadow ?? 0) > 0) {
    ctx.shadowColor = `rgba(0,0,0,${clamp01(item.shadow ?? 0) * .6})`
    ctx.shadowBlur = 20
    ctx.shadowOffsetY = 5
  }
  roundRect(ctx, box.x + border / 2, box.y + border / 2, width - border, height - border, radius)
  ctx.fillStyle = style.background ?? (appearance === "solid" ? accent : appearance === "soft" ? `${accent}33` : "rgba(8,6,14,0.72)")
  if (appearance !== "outline") ctx.fill()
  ctx.shadowColor = "transparent"
  if (border > 0) {
    ctx.strokeStyle = style.borderColor ?? (appearance === "outline" ? accent : "rgba(255,255,255,0.18)")
    ctx.lineWidth = border
    ctx.stroke()
  }
  const contentWidth = markerSpace + textWidth
  const left = item.align === "center" ? (width - contentWidth) / 2 : item.align === "right" ? width - padding - contentWidth : padding
  if (markerSize) {
    const x = box.x + left
    const y = box.y + (height - markerSize) / 2
    ctx.fillStyle = accent
    if (marker === "dot") { ctx.beginPath(); ctx.arc(x + markerSize / 2, y + markerSize / 2, markerSize / 2, 0, Math.PI * 2); ctx.fill() }
    else ctx.fillRect(x, y, markerSize, markerSize)
  }
  ctx.textBaseline = "middle"
  ctx.fillStyle = item.color || preset.fg
  let cursor = box.x + left + markerSpace
  for (const ch of label) {
    ctx.fillText(ch, cursor, box.y + height / 2)
    cursor += ctx.measureText(ch).width + tracking
  }
  ctx.restore()
}

export type ComposeInput = {
  state: ThumbnailEditorState
  template?: ThumbnailTemplate
}

export async function composeThumbnailToCanvas(
  canvas: HTMLCanvasElement,
  input: ComposeInput,
): Promise<void> {
  const template = input.template ?? getThumbnailTemplate(input.state.templateId)
  const savedState = input.state
  const firstText = savedState.texts.find(item => item.kind === "text")
  const state = template.id === "duclems-reset" && firstText?.fontId === "blackops"
    ? { ...savedState, texts: savedState.texts.map(item => item === firstText ? { ...item, fontId: "minercraftory" } : item) }
    : savedState
  const effects: ThumbnailEffects = {
    ...DEFAULT_EFFECTS,
    ...(template.effects ?? {}),
    ...state.effects,
  }

  const fontIds = new Set(
    state.texts
      .map((t) => t.fontId || "lecalme")
      .concat("lecalme", "montserrat"),
  )
  await Promise.all([...fontIds].map((id) => ensureThumbnailFont(id)))

  canvas.width = THUMB_W
  canvas.height = THUMB_H
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas 2D indisponible")

  ctx.clearRect(0, 0, THUMB_W, THUMB_H)
  ctx.fillStyle = "#12081f"
  ctx.fillRect(0, 0, THUMB_W, THUMB_H)

  const bg = state.layers.background
  if (bg.visible && state.backgroundUrl) {
    try {
      const img = await loadImage(state.backgroundUrl)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, THUMB_W, THUMB_H)
      ctx.clip()
      drawFitted(ctx, img, bg.rect, "cover")
      ctx.restore()
    } catch {
      // fond manquant
    }
  }

  drawBgEffects(ctx, effects)

  if (state.titleBand?.visible) {
    const b = toPx(state.titleBand)
    ctx.fillStyle = state.titleBand.color
    ctx.fillRect(b.x, b.y, b.w, b.h)
  }

  let episodePanel: HTMLCanvasElement | undefined
  if (template.episodePanel) {
    // Keep the white artwork separate: the episode digits remove only white,
    // leaving the original background visible rather than erasing the image.
    episodePanel = document.createElement("canvas")
    episodePanel.width = THUMB_W
    episodePanel.height = THUMB_H
    const panel = episodePanel.getContext("2d")!
    panel.fillStyle = "#ffffff"
    // Reference proportions: 12 px white slash, 14 px open gap,
    // 117 px white panel, all shifting 77 px over the 290 px height.
    // One shared slope keeps every edge exactly parallel.
    const slope = 77 / 525
    const slashLeft = 443 / 525
    const slashRight = slashLeft + 12 / 525
    const panelLeft = slashRight + 14 / 525
    const panelRight = panelLeft + 117 / 525
    const rightSlashLeft = panelRight + 14 / 525
    const rightSlashRight = rightSlashLeft + 12 / 525
    for (const [left, right] of [[slashLeft, slashRight], [panelLeft, panelRight], [rightSlashLeft, rightSlashRight]]) {
      const points = [[left, 0], [right, 0], [right - slope, 1], [left - slope, 1]]
      panel.beginPath()
      points.forEach(([x, y], index) => index === 0 ? panel.moveTo(x * THUMB_W, y * THUMB_H) : panel.lineTo(x * THUMB_W, y * THUMB_H))
      panel.closePath()
      panel.fill()
    }
  }

  const episodeNumber = template.episodePanel ? state.texts.filter(item => item.kind === "text")[1] : undefined
  for (const id of foregroundOrder(state)) {
    if (id === "head" || id === "prop") {
      const layer = state.layers[id]
      const url = id === "head" ? state.headUrl : state.propUrl
      if (layer.visible && url) {
        try {
          const image = await loadImage(url)
          const shadow = id === "head" ? (effects.headShadow ? { blur: effects.headShadowBlur, opacity: effects.headShadowOpacity } : null) : { blur: 16, opacity: .35 }
          drawFitted(ctx, image, layer.rect, id === "head" ? state.headFit : state.propFit, shadow, id === "head")
        } catch { /* An unavailable image does not prevent editing other layers. */ }
      }
      continue
    }
    const image = state.images?.find(layer => layer.id === id)
    if (image) {
      if (image.visible) {
        try { drawFitted(ctx, await loadImage(image.url), image.rect, image.fit) } catch { /* Unavailable image. */ }
      }
      continue
    }
    const item = state.texts.find(text => text.id === id)
    if (!item || !item.visible) continue
    if (item.kind === "badge") {
      drawBadge(ctx, item)
      continue
    }
    const style: TitleStyle = {
      ...template.title.style,
      align: item.align,
      color: item.color,
      strokeColor: item.stroke,
      maxWidth: 1,
    }
    const cutout = item === episodeNumber && episodePanel
    const target = cutout ? cutout.getContext("2d")! : ctx
    target.save()
    if (cutout) target.globalCompositeOperation = "destination-out"
    drawPlainText(target, item.text || "TEXTE", item.rect, cutout ? { ...style, color: "#000000", strokeWidth: 0 } : style, item.sizeScale, {
      verticalAlign: item.verticalAlign,
      paddingTop: item.paddingTop,
      paddingBottom: item.paddingBottom,
      paddingX: item.paddingX,
      lineHeight: item.lineHeight,
      letterSpacing: item.letterSpacing,
      fontId: item.fontId || "lecalme",
      italic: item.italic,
      uppercase: item.uppercase,
      strokeWidth: cutout ? 0 : item.strokeWidth,
      fillMode: cutout ? "solid" : item.fillMode ?? "outline",
      tightTracking: item.tightTracking ?? true,
      shadow: cutout ? 0 : item.shadow,
    })
    target.restore()
  }
  if (episodePanel) ctx.drawImage(episodePanel, 0, 0)
}

export async function exportThumbnailPng(
  state: ThumbnailEditorState,
  filename?: string,
): Promise<void> {
  const canvas = document.createElement("canvas")
  await composeThumbnailToCanvas(canvas, { state })
  await new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Export PNG échoué"))
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      const stamp = new Date().toISOString().slice(0, 10)
      a.href = url
      a.download = filename ?? `miniature-lecalme-${stamp}.png`
      a.click()
      URL.revokeObjectURL(url)
      resolve()
    }, "image/png")
  })
}

function layerFromRect(rect: RelRect, visible = true): LayerState {
  return { rect: { ...rect }, visible, locked: false }
}

export function layersFromTemplate(
  template: ThumbnailTemplate,
): ThumbnailEditorState["layers"] {
  return {
    background: layerFromRect(template.background, true),
    head: layerFromRect(template.head, true),
    prop: layerFromRect(template.prop, true),
  }
}

/**
 * Démo Bryan — calquée sur ta ref :
 * REDIFF · UNE NOUVELLE (outline) · AVENTURE (plein) · voile bas-gauche.
 */
export function defaultEditorState(): ThumbnailEditorState {
  const template = getThumbnailTemplate("bryan-cine")
  return {
    templateId: template.id,
    backgroundUrl: "/thumbnails/demo/bg-griffin-sunset.jpg",
    headUrl: "/thumbnails/demo/head-bryan-hearts.png",
    propUrl: null,
    headFit: "contain",
    propFit: template.prop.fit,
    layers: {
      background: {
        rect: { x: 0, y: 0, w: 1, h: 1 },
        visible: true,
        locked: false,
      },
      head: {
        rect: { x: 0.48, y: 0.18, w: 0.54, h: 0.88 },
        visible: true,
        locked: false,
      },
      prop: layerFromRect(template.prop, false),
    },
    texts: [
      createBadgeItem("rediff", { x: 0.04, y: 0.06, w: 0.2, h: 0.055 }),
      createTextItem({
        text: "UNE NOUVELLE",
        fontId: "lecalme",
        color: "transparent",
        stroke: "rgba(255,255,255,0.95)",
        strokeWidth: 2.5,
        sizeScale: 0.58,
        align: "left",
        italic: true,
        uppercase: true,
        fillMode: "outline",
        tightTracking: true,
        rect: { x: 0.04, y: 0.52, w: 0.5, h: 0.12 },
      }),
      createTextItem({
        text: "AVENTURE",
        fontId: "lecalme",
        color: "#FFFFFF",
        stroke: "transparent",
        strokeWidth: 0,
        sizeScale: 1.12,
        align: "left",
        italic: true,
        uppercase: true,
        fillMode: "solid",
        tightTracking: true,
        rect: { x: 0.04, y: 0.64, w: 0.52, h: 0.24 },
      }),
    ],
    titleBand: null,
    effects: {
      ...DEFAULT_EFFECTS,
      leftShade: 0.35,
      textVeil: 0.78,
      vignette: 0.18,
      headShadow: true,
      headShadowBlur: 26,
      headShadowOpacity: 0.45,
    },
  }
}

export function applyTemplateToState(
  prev: ThumbnailEditorState,
  templateId: string,
): ThumbnailEditorState {
  const template = getThumbnailTemplate(templateId)
  const previousMain = prev.texts.find((t) => t.kind === "text")
  const badges = prev.texts.filter((t) => t.kind === "badge")
  const main = textFromTemplate(template)
  if (previousMain) {
    main.text = previousMain.text
    main.fontId = previousMain.fontId
    main.color = previousMain.color
    main.stroke = previousMain.stroke
    main.strokeWidth = previousMain.strokeWidth
    main.sizeScale = previousMain.sizeScale
    main.italic = previousMain.italic
    main.uppercase = previousMain.uppercase
  }
  return {
    ...prev,
    templateId,
    headFit: template.head.fit,
    propFit: template.prop.fit,
    layers: layersFromTemplate(template),
    texts: [main, ...badges],
    titleBand: template.titleBand
      ? { ...template.titleBand, visible: true }
      : null,
    effects: {
      ...prev.effects,
      ...(template.effects ?? {}),
    },
  }
}

