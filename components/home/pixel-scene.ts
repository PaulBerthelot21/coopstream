export const SCENE_W = 96
export const SCENE_H = 96

export const SCENE = {
  ink: "#140e0b",
  walnut: "#3f281c",
  wood: "#6a4330",
  bark: "#8a5a3e",
  sand: "#c4a574",
  cream: "#fff6ea",
  paper: "#f3eadc",
  ember: "#c2410c",
  beak: "#e07a2f",
  glow: "#f0c089",
  night: "#241710",
  shadow: "#1c140e",
  mute: "#6b5c4c",
  leaf: "#3d4a2a",
  tally: "#d7261e",
} as const

type Grid = string[][]

export type SceneLayer = "all" | "base"

export type Pixel = { x: number; y: number; color: string }

export const LIVE_VU_FLOOR = 30
export const LIVE_VU_BARS = Array.from({ length: 7 }, (_, i) => {
  const h = 4 + ((i * 5) % 12)
  return {
    i,
    x: 11 + i * 5,
    y: LIVE_VU_FLOOR - h,
    w: 3,
    h,
    color: i > 4 ? SCENE.ember : SCENE.glow,
  }
})

export const LIVE_TALLY = { cx: 80, cy: 37, outer: 4, inner: 2 } as const

export const STUDIO_LAMP = { cx: 72, cy: 16, outer: 6, inner: 3 } as const
export const STUDIO_SUN = { cx: 34, cy: 32, r: 4 } as const

function blank(fill: string): Grid {
  return Array.from({ length: SCENE_H }, () => Array.from({ length: SCENE_W }, () => fill))
}

function inBounds(x: number, y: number) {
  return x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H
}

function set(grid: Grid, x: number, y: number, color: string) {
  if (inBounds(x, y)) grid[y][x] = color
}

function rect(grid: Grid, x: number, y: number, w: number, h: number, color: string) {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) set(grid, xx, yy, color)
  }
}

function frame(grid: Grid, x: number, y: number, w: number, h: number, color: string) {
  rect(grid, x, y, w, 1, color)
  rect(grid, x, y + h - 1, w, 1, color)
  rect(grid, x, y, 1, h, color)
  rect(grid, x + w - 1, y, 1, h, color)
}

function disc(grid: Grid, cx: number, cy: number, r: number, color: string) {
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(grid, x, y, color)
    }
  }
}

export function discPixels(cx: number, cy: number, r: number, color: string): Pixel[] {
  const pixels: Pixel[] = []
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r && inBounds(x, y)) {
        pixels.push({ x, y, color })
      }
    }
  }
  return pixels
}

export function ringPixels(cx: number, cy: number, inner: number, outer: number, color: string): Pixel[] {
  const pixels: Pixel[] = []
  const inner2 = inner * inner
  const outer2 = outer * outer
  for (let y = cy - outer; y <= cy + outer; y += 1) {
    for (let x = cx - outer; x <= cx + outer; x += 1) {
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy)
      if (d > inner2 && d <= outer2 && inBounds(x, y)) pixels.push({ x, y, color })
    }
  }
  return pixels
}

function wall(grid: Grid, color: string) {
  rect(grid, 0, 0, SCENE_W, SCENE_H, color)
  rect(grid, 0, 0, SCENE_W, 5, SCENE.shadow)
  rect(grid, 0, 5, SCENE_W, 1, SCENE.walnut)
}

export function liveScene(layer: SceneLayer = "all"): Grid {
  const g = blank(SCENE.night)
  wall(g, "#2a1b13")
  const drawMotion = layer === "all"

  rect(g, 6, 10, 40, 26, SCENE.shadow)
  frame(g, 6, 10, 40, 26, SCENE.bark)
  rect(g, 8, 12, 36, 22, "#1a120e")
  if (drawMotion) {
    for (const bar of LIVE_VU_BARS) {
      rect(g, bar.x, bar.y, bar.w, bar.h, bar.color)
    }
  }

  rect(g, 50, 10, 40, 26, SCENE.shadow)
  frame(g, 50, 10, 40, 26, SCENE.bark)
  rect(g, 52, 12, 36, 22, "#1a120e")
  for (let x = 54; x < 86; x += 1) {
    const y = 22 + Math.round(Math.sin(x / 3.1) * 5 + Math.cos(x / 1.8) * 2)
    set(g, x, y, SCENE.glow)
    set(g, x, y + 1, SCENE.beak)
  }

  rect(g, 78, 40, 5, 12, SCENE.wood)
  if (drawMotion) {
    disc(g, LIVE_TALLY.cx, LIVE_TALLY.cy, LIVE_TALLY.outer, SCENE.tally)
    disc(g, LIVE_TALLY.cx, LIVE_TALLY.cy, LIVE_TALLY.inner, SCENE.glow)
  }

  rect(g, 8, 42, 10, 3, SCENE.mute)
  disc(g, 10, 48, 4, SCENE.walnut)
  disc(g, 20, 48, 4, SCENE.walnut)
  rect(g, 10, 48, 10, 2, SCENE.ink)

  rect(g, 0, 56, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 60, SCENE_W, 36, SCENE.walnut)
  rect(g, 0, 59, SCENE_W, 1, SCENE.sand)

  rect(g, 5, 63, 70, 28, SCENE.shadow)
  frame(g, 5, 63, 70, 28, SCENE.bark)
  for (let i = 0; i < 9; i += 1) {
    const x = 9 + i * 7
    rect(g, x, 67, 3, 18, SCENE.ink)
    const knob = 69 + ((i * 4) % 12)
    rect(g, x - 1, knob, 5, 3, i % 2 === 0 ? SCENE.ember : SCENE.beak)
    rect(g, x, 86, 3, 2, i === 3 ? SCENE.tally : SCENE.mute)
  }

  rect(g, 78, 64, 13, 26, SCENE.shadow)
  frame(g, 78, 64, 13, 26, SCENE.bark)
  for (let i = 0; i < 3; i += 1) {
    const h = 8 + i * 4
    rect(g, 81 + i * 3, 86 - h, 2, h, i === 2 ? SCENE.ember : SCENE.glow)
  }

  return g
}

export function studioScene(layer: SceneLayer = "all"): Grid {
  const g = blank("#2c1c14")
  wall(g, "#332116")
  const drawMotion = layer === "all"

  rect(g, 70, 8, 4, 18, SCENE.wood)
  rect(g, 62, 8, 20, 3, SCENE.bark)
  if (drawMotion) {
    disc(g, STUDIO_LAMP.cx, STUDIO_LAMP.cy, STUDIO_LAMP.outer, SCENE.beak)
    disc(g, STUDIO_LAMP.cx, STUDIO_LAMP.cy, STUDIO_LAMP.inner, SCENE.glow)
    rect(g, 68, 22, 8, 2, SCENE.glow)
  }
  rect(g, 64, 24, 16, 3, "#4a301f")
  rect(g, 60, 27, 24, 3, "#3f281c")

  rect(g, 10, 18, 5, 58, SCENE.wood)
  rect(g, 41, 18, 5, 58, SCENE.wood)
  rect(g, 8, 16, 40, 4, SCENE.bark)
  rect(g, 12, 22, 32, 40, SCENE.cream)
  frame(g, 12, 22, 32, 40, SCENE.walnut)
  rect(g, 14, 24, 28, 36, SCENE.paper)
  if (drawMotion) disc(g, STUDIO_SUN.cx, STUDIO_SUN.cy, STUDIO_SUN.r, SCENE.ember)
  rect(g, 16, 42, 12, 8, SCENE.leaf)
  rect(g, 26, 44, 14, 6, "#4d5c34")
  rect(g, 14, 50, 28, 10, "#c4a06a")
  rect(g, 18, 52, 16, 2, SCENE.wood)

  rect(g, 52, 40, 36, 22, SCENE.shadow)
  frame(g, 52, 40, 36, 22, SCENE.bark)
  rect(g, 54, 42, 32, 18, "#1c140e")
  rect(g, 58, 46, 10, 8, SCENE.beak)
  rect(g, 70, 48, 12, 8, SCENE.sand)
  rect(g, 60, 54, 16, 3, SCENE.ember)

  rect(g, 0, 74, SCENE_W, 22, SCENE.walnut)
  rect(g, 0, 73, SCENE_W, 2, SCENE.wood)

  rect(g, 8, 78, 22, 14, SCENE.shadow)
  frame(g, 8, 78, 22, 14, SCENE.bark)
  const swatches = [SCENE.ember, SCENE.beak, SCENE.glow, SCENE.cream, SCENE.leaf, SCENE.sand]
  swatches.forEach((color, i) => {
    rect(g, 11 + (i % 3) * 6, 81 + Math.floor(i / 3) * 5, 4, 3, color)
  })

  rect(g, 36, 80, 10, 12, SCENE.wood)
  rect(g, 37, 78, 8, 3, SCENE.bark)
  rect(g, 38, 70, 2, 9, SCENE.ember)
  rect(g, 41, 68, 2, 11, SCENE.beak)
  rect(g, 43, 71, 2, 8, SCENE.glow)

  rect(g, 54, 78, 32, 14, SCENE.paper)
  frame(g, 54, 78, 32, 14, SCENE.walnut)
  rect(g, 57, 81, 26, 1, SCENE.sand)
  rect(g, 57, 84, 20, 1, SCENE.sand)
  rect(g, 57, 87, 24, 1, SCENE.sand)

  return g
}

export function overlaysScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  rect(g, 6, 8, 84, 52, SCENE.shadow)
  frame(g, 6, 8, 84, 52, SCENE.bark)
  rect(g, 9, 11, 78, 46, "#2b1c14")
  rect(g, 9, 11, 78, 16, "#3d2a1c")
  disc(g, 74, 18, 5, SCENE.beak)
  rect(g, 9, 27, 78, 30, "#4a3220")
  rect(g, 9, 40, 78, 17, SCENE.walnut)
  rect(g, 16, 32, 14, 10, SCENE.wood)
  rect(g, 20, 28, 7, 5, SCENE.bark)

  frame(g, 14, 15, 68, 38, SCENE.ember)
  rect(g, 14, 15, 6, 2, SCENE.glow)
  rect(g, 14, 15, 2, 6, SCENE.glow)
  rect(g, 76, 15, 6, 2, SCENE.glow)
  rect(g, 80, 15, 2, 6, SCENE.glow)
  rect(g, 14, 51, 6, 2, SCENE.glow)
  rect(g, 14, 47, 2, 6, SCENE.glow)
  rect(g, 76, 51, 6, 2, SCENE.glow)
  rect(g, 80, 47, 2, 6, SCENE.glow)

  rect(g, 16, 42, 40, 9, SCENE.ink)
  rect(g, 16, 42, 3, 9, SCENE.ember)
  rect(g, 22, 44, 22, 2, SCENE.cream)
  rect(g, 22, 47, 14, 2, SCENE.sand)

  rect(g, 60, 18, 18, 7, SCENE.cream)
  rect(g, 62, 20, 10, 2, SCENE.walnut)
  rect(g, 64, 28, 16, 7, SCENE.paper)
  rect(g, 66, 30, 9, 2, SCENE.walnut)
  rect(g, 58, 37, 18, 6, SCENE.cream)
  rect(g, 60, 39, 10, 2, SCENE.walnut)

  rect(g, 6, 64, 34, 26, SCENE.shadow)
  frame(g, 6, 64, 34, 26, SCENE.bark)
  rect(g, 8, 66, 30, 22, "#2a1c14")
  disc(g, 23, 75, 5, SCENE.wood)
  rect(g, 16, 80, 14, 6, SCENE.bark)
  frame(g, 10, 68, 26, 18, SCENE.beak)

  rect(g, 44, 64, 46, 26, SCENE.shadow)
  frame(g, 44, 64, 46, 26, SCENE.bark)
  const buttons = [SCENE.ember, SCENE.beak, SCENE.glow, SCENE.sand, SCENE.leaf, SCENE.cream]
  buttons.forEach((color, i) => {
    const x = 48 + (i % 3) * 13
    const y = 68 + Math.floor(i / 3) * 10
    rect(g, x, y, 10, 7, color)
    rect(g, x + 1, y + 1, 8, 2, SCENE.cream)
  })

  return g
}

export function programmationScene(): Grid {
  const g = blank("#241710")
  wall(g, "#2a1b13")

  rect(g, 8, 12, 50, 42, SCENE.shadow)
  frame(g, 8, 12, 50, 42, SCENE.bark)
  rect(g, 10, 14, 46, 38, SCENE.paper)
  rect(g, 10, 14, 46, 8, SCENE.walnut)
  rect(g, 14, 16, 18, 3, SCENE.sand)
  rect(g, 42, 16, 10, 3, SCENE.ember)

  const slots = [
    { y: 26, w: 22, color: SCENE.ember },
    { y: 33, w: 30, color: SCENE.beak },
    { y: 40, w: 16, color: SCENE.glow },
    { y: 47, w: 26, color: SCENE.leaf },
  ]
  slots.forEach((slot, i) => {
    rect(g, 14, slot.y, 4, 4, SCENE.walnut)
    rect(g, 20, slot.y + 1, slot.w, 2, slot.color)
    if (i === 1) {
      rect(g, 52, slot.y, 2, 4, SCENE.ember)
      rect(g, 50, slot.y + 1, 2, 2, SCENE.beak)
    }
  })

  disc(g, 76, 28, 12, SCENE.shadow)
  disc(g, 76, 28, 10, SCENE.cream)
  disc(g, 76, 28, 9, SCENE.paper)
  rect(g, 75, 20, 2, 3, SCENE.walnut)
  rect(g, 75, 34, 2, 3, SCENE.walnut)
  rect(g, 68, 27, 3, 2, SCENE.walnut)
  rect(g, 82, 27, 3, 2, SCENE.walnut)
  rect(g, 75, 27, 2, 2, SCENE.ember)
  rect(g, 76, 22, 1, 6, SCENE.ink)
  rect(g, 76, 28, 6, 1, SCENE.beak)

  rect(g, 0, 58, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 62, SCENE_W, 34, SCENE.walnut)
  rect(g, 0, 61, SCENE_W, 1, SCENE.sand)

  rect(g, 8, 68, 36, 22, SCENE.shadow)
  frame(g, 8, 68, 36, 22, SCENE.bark)
  rect(g, 10, 70, 32, 18, "#1c140e")
  rect(g, 12, 73, 20, 3, SCENE.cream)
  rect(g, 12, 78, 14, 2, SCENE.sand)
  rect(g, 12, 83, 8, 2, SCENE.ember)

  rect(g, 50, 68, 38, 22, SCENE.shadow)
  frame(g, 50, 68, 38, 22, SCENE.bark)
  rect(g, 52, 70, 34, 18, "#1c140e")
  disc(g, 60, 79, 5, SCENE.beak)
  disc(g, 60, 79, 2, SCENE.glow)
  rect(g, 68, 75, 14, 2, SCENE.cream)
  rect(g, 68, 79, 10, 2, SCENE.sand)
  rect(g, 68, 83, 12, 2, SCENE.glow)

  return g
}

export function animationsScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  disc(g, 24, 30, 16, SCENE.shadow)
  disc(g, 24, 30, 14, SCENE.bark)
  disc(g, 24, 30, 11, SCENE.paper)
  disc(g, 24, 30, 7, SCENE.ember)
  disc(g, 24, 30, 4, SCENE.cream)
  disc(g, 24, 30, 2, SCENE.tally)
  rect(g, 22, 12, 4, 4, SCENE.beak)
  rect(g, 23, 10, 2, 3, SCENE.glow)

  disc(g, 70, 34, 20, SCENE.shadow)
  disc(g, 70, 34, 18, SCENE.walnut)
  const wedges = [SCENE.ember, SCENE.beak, SCENE.glow, SCENE.sand, SCENE.leaf, SCENE.cream]
  for (let y = 16; y <= 52; y += 1) {
    for (let x = 52; x <= 88; x += 1) {
      const dx = x - 70
      const dy = y - 34
      const d = dx * dx + dy * dy
      if (d > 16 * 16 || d < 4 * 4) continue
      const angle = Math.atan2(dy, dx)
      const slice = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 6) % 6
      set(g, x, y, wedges[slice] ?? SCENE.ember)
    }
  }
  disc(g, 70, 34, 4, SCENE.ink)
  disc(g, 70, 34, 2, SCENE.glow)
  rect(g, 68, 12, 4, 5, SCENE.cream)
  rect(g, 69, 11, 2, 2, SCENE.ember)

  rect(g, 0, 60, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 64, SCENE_W, 32, SCENE.walnut)
  rect(g, 0, 63, SCENE_W, 1, SCENE.sand)

  rect(g, 8, 70, 38, 20, SCENE.shadow)
  frame(g, 8, 70, 38, 20, SCENE.bark)
  rect(g, 10, 72, 34, 16, SCENE.cream)
  rect(g, 12, 75, 8, 8, SCENE.beak)
  rect(g, 22, 76, 18, 2, SCENE.walnut)
  rect(g, 22, 80, 12, 2, SCENE.sand)

  rect(g, 52, 70, 36, 20, SCENE.shadow)
  frame(g, 52, 70, 36, 20, SCENE.bark)
  rect(g, 54, 72, 32, 16, SCENE.paper)
  rect(g, 56, 75, 10, 3, SCENE.ember)
  rect(g, 68, 75, 14, 3, SCENE.beak)
  rect(g, 56, 81, 26, 2, SCENE.mute)

  return g
}

export function objectifsScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  disc(g, 48, 34, 22, SCENE.shadow)
  disc(g, 48, 34, 20, SCENE.bark)
  disc(g, 48, 34, 15, SCENE.paper)
  disc(g, 48, 34, 10, SCENE.ember)
  disc(g, 48, 34, 6, SCENE.cream)
  disc(g, 48, 34, 3, SCENE.tally)
  rect(g, 46, 10, 4, 5, SCENE.beak)
  rect(g, 47, 8, 2, 3, SCENE.glow)

  rect(g, 0, 60, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 64, SCENE_W, 32, SCENE.walnut)
  rect(g, 0, 63, SCENE_W, 1, SCENE.sand)

  rect(g, 10, 70, 76, 20, SCENE.shadow)
  frame(g, 10, 70, 76, 20, SCENE.bark)
  rect(g, 12, 72, 72, 16, SCENE.cream)
  rect(g, 16, 76, 18, 8, SCENE.ember)
  rect(g, 38, 78, 40, 3, SCENE.walnut)
  rect(g, 38, 83, 26, 2, SCENE.sand)

  return g
}

export function roueScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  disc(g, 48, 34, 24, SCENE.shadow)
  disc(g, 48, 34, 22, SCENE.walnut)
  const wedges = [SCENE.ember, SCENE.beak, SCENE.glow, SCENE.sand, SCENE.leaf, SCENE.cream]
  for (let y = 12; y <= 56; y += 1) {
    for (let x = 26; x <= 70; x += 1) {
      const dx = x - 48
      const dy = y - 34
      const d = dx * dx + dy * dy
      if (d > 20 * 20 || d < 5 * 5) continue
      const angle = Math.atan2(dy, dx)
      const slice = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 6) % 6
      set(g, x, y, wedges[slice] ?? SCENE.ember)
    }
  }
  disc(g, 48, 34, 5, SCENE.ink)
  disc(g, 48, 34, 2, SCENE.glow)
  rect(g, 46, 8, 4, 6, SCENE.cream)
  rect(g, 47, 7, 2, 2, SCENE.ember)

  rect(g, 0, 60, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 64, SCENE_W, 32, SCENE.walnut)
  rect(g, 0, 63, SCENE_W, 1, SCENE.sand)

  rect(g, 10, 70, 76, 20, SCENE.shadow)
  frame(g, 10, 70, 76, 20, SCENE.bark)
  rect(g, 12, 72, 72, 16, SCENE.paper)
  rect(g, 16, 76, 12, 8, SCENE.ember)
  rect(g, 32, 77, 22, 2, SCENE.walnut)
  rect(g, 32, 82, 16, 2, SCENE.sand)
  rect(g, 60, 76, 18, 8, SCENE.beak)

  return g
}

export function reseauxScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  const cards = [
    { x: 8, y: 14, color: SCENE.ember },
    { x: 50, y: 14, color: SCENE.beak },
    { x: 8, y: 36, color: SCENE.glow },
    { x: 50, y: 36, color: SCENE.leaf },
  ]
  cards.forEach((card) => {
    rect(g, card.x, card.y, 38, 18, SCENE.shadow)
    frame(g, card.x, card.y, 38, 18, SCENE.bark)
    rect(g, card.x + 2, card.y + 2, 34, 14, SCENE.cream)
    rect(g, card.x + 5, card.y + 5, 8, 8, card.color)
    rect(g, card.x + 16, card.y + 6, 16, 2, SCENE.walnut)
    rect(g, card.x + 16, card.y + 10, 12, 2, SCENE.sand)
  })

  rect(g, 0, 60, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 64, SCENE_W, 32, SCENE.walnut)
  rect(g, 0, 63, SCENE_W, 1, SCENE.sand)

  rect(g, 10, 70, 76, 20, SCENE.shadow)
  frame(g, 10, 70, 76, 20, SCENE.bark)
  rect(g, 12, 72, 72, 16, SCENE.paper)
  rect(g, 16, 76, 10, 8, SCENE.ember)
  rect(g, 30, 76, 10, 8, SCENE.beak)
  rect(g, 44, 76, 10, 8, SCENE.glow)
  rect(g, 58, 76, 10, 8, SCENE.leaf)

  return g
}

export function defisScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  rect(g, 10, 12, 76, 20, SCENE.shadow)
  frame(g, 10, 12, 76, 20, SCENE.bark)
  rect(g, 12, 14, 72, 16, SCENE.cream)
  rect(g, 16, 18, 10, 8, SCENE.ember)
  rect(g, 30, 19, 34, 2, SCENE.walnut)
  rect(g, 30, 24, 22, 2, SCENE.sand)
  rect(g, 16, 28, 52, 2, SCENE.paper)
  rect(g, 16, 28, 34, 2, SCENE.ember)

  rect(g, 10, 36, 76, 20, SCENE.shadow)
  frame(g, 10, 36, 76, 20, SCENE.bark)
  rect(g, 12, 38, 72, 16, SCENE.paper)
  rect(g, 16, 42, 10, 8, SCENE.beak)
  rect(g, 30, 43, 28, 2, SCENE.walnut)
  rect(g, 30, 48, 18, 2, SCENE.sand)
  rect(g, 16, 52, 52, 2, SCENE.cream)
  rect(g, 16, 52, 20, 2, SCENE.beak)

  rect(g, 0, 60, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 64, SCENE_W, 32, SCENE.walnut)
  rect(g, 0, 63, SCENE_W, 1, SCENE.sand)

  rect(g, 10, 70, 36, 20, SCENE.shadow)
  frame(g, 10, 70, 36, 20, SCENE.bark)
  rect(g, 12, 72, 32, 16, SCENE.cream)
  rect(g, 16, 76, 18, 3, SCENE.walnut)
  rect(g, 16, 81, 12, 2, SCENE.ember)

  rect(g, 50, 70, 36, 20, SCENE.shadow)
  frame(g, 50, 70, 36, 20, SCENE.bark)
  rect(g, 52, 72, 32, 16, SCENE.paper)
  rect(g, 56, 76, 10, 8, SCENE.glow)
  rect(g, 70, 78, 10, 3, SCENE.walnut)

  return g
}

export function controlesScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")

  rect(g, 8, 12, 50, 44, SCENE.shadow)
  frame(g, 8, 12, 50, 44, SCENE.bark)
  rect(g, 10, 14, 46, 40, "#241710")
  const pads = [SCENE.ember, SCENE.beak, SCENE.glow, SCENE.sand, SCENE.leaf, SCENE.cream]
  pads.forEach((color, i) => {
    const x = 14 + (i % 3) * 13
    const y = 18 + Math.floor(i / 3) * 16
    rect(g, x, y, 11, 12, color)
    rect(g, x + 1, y + 1, 9, 3, SCENE.cream)
  })

  rect(g, 64, 12, 24, 44, SCENE.shadow)
  frame(g, 64, 12, 24, 44, SCENE.bark)
  rect(g, 66, 14, 20, 40, "#1c140e")
  rect(g, 70, 20, 12, 8, SCENE.ember)
  rect(g, 70, 32, 12, 8, SCENE.beak)
  rect(g, 70, 44, 12, 8, SCENE.glow)

  rect(g, 0, 60, SCENE_W, 4, SCENE.wood)
  rect(g, 0, 64, SCENE_W, 32, SCENE.walnut)
  rect(g, 0, 63, SCENE_W, 1, SCENE.sand)

  rect(g, 8, 70, 36, 20, SCENE.shadow)
  frame(g, 8, 70, 36, 20, SCENE.bark)
  rect(g, 10, 72, 32, 16, SCENE.cream)
  rect(g, 12, 76, 18, 3, SCENE.walnut)
  rect(g, 12, 81, 12, 2, SCENE.sand)

  rect(g, 50, 70, 38, 20, SCENE.shadow)
  frame(g, 50, 70, 38, 20, SCENE.bark)
  rect(g, 52, 72, 34, 16, SCENE.paper)
  rect(g, 56, 76, 10, 8, SCENE.ember)
  rect(g, 70, 78, 12, 3, SCENE.walnut)

  return g
}

function studioDesk(grid: Grid) {
  rect(grid, 0, 64, SCENE_W, 4, SCENE.wood)
  rect(grid, 0, 68, SCENE_W, 28, SCENE.walnut)
  rect(grid, 0, 67, SCENE_W, 1, SCENE.sand)
}

export function musicStudioScene(): Grid {
  const g = blank("#2c1c14")
  wall(g, "#332116")

  rect(g, 8, 12, 28, 40, SCENE.shadow)
  frame(g, 8, 12, 28, 40, SCENE.bark)
  rect(g, 10, 14, 24, 36, "#1c140e")
  disc(g, 22, 28, 9, SCENE.walnut)
  disc(g, 22, 28, 6, SCENE.wood)
  disc(g, 22, 28, 2, SCENE.ember)
  rect(g, 14, 42, 16, 2, SCENE.mute)
  rect(g, 16, 46, 12, 2, SCENE.sand)

  rect(g, 42, 10, 46, 46, SCENE.shadow)
  frame(g, 42, 10, 46, 46, SCENE.bark)
  rect(g, 44, 12, 42, 42, "#1a120e")
  disc(g, 65, 33, 16, SCENE.walnut)
  disc(g, 65, 33, 14, SCENE.ink)
  disc(g, 65, 33, 11, SCENE.wood)
  disc(g, 65, 33, 5, SCENE.cream)
  disc(g, 65, 33, 2, SCENE.ember)
  rect(g, 78, 16, 6, 3, SCENE.beak)
  rect(g, 80, 18, 2, 10, SCENE.sand)

  studioDesk(g)
  rect(g, 8, 74, 34, 16, SCENE.shadow)
  frame(g, 8, 74, 34, 16, SCENE.bark)
  rect(g, 10, 76, 30, 12, SCENE.paper)
  rect(g, 12, 78, 18, 2, SCENE.walnut)
  rect(g, 12, 82, 22, 2, SCENE.sand)
  rect(g, 12, 86, 14, 2, SCENE.ember)

  rect(g, 50, 74, 38, 16, SCENE.shadow)
  frame(g, 50, 74, 38, 16, SCENE.bark)
  rect(g, 52, 76, 34, 12, "#1c140e")
  rect(g, 56, 80, 4, 6, SCENE.glow)
  rect(g, 62, 78, 4, 8, SCENE.beak)
  rect(g, 68, 81, 4, 5, SCENE.ember)
  rect(g, 74, 79, 4, 7, SCENE.glow)
  rect(g, 80, 82, 4, 4, SCENE.sand)

  return g
}

export function thumbnailsStudioScene(): Grid {
  const g = blank("#2c1c14")
  wall(g, "#332116")

  rect(g, 8, 12, 80, 46, SCENE.shadow)
  frame(g, 8, 12, 80, 46, SCENE.bark)
  rect(g, 10, 14, 76, 42, SCENE.cream)
  rect(g, 12, 16, 72, 38, SCENE.paper)
  disc(g, 68, 24, 5, SCENE.ember)
  rect(g, 14, 36, 28, 12, SCENE.leaf)
  rect(g, 36, 38, 32, 10, "#4d5c34")
  rect(g, 12, 46, 72, 8, "#c4a06a")
  disc(g, 28, 30, 7, SCENE.wood)
  disc(g, 28, 30, 5, SCENE.sand)
  rect(g, 24, 36, 8, 8, SCENE.bark)
  rect(g, 14, 40, 40, 8, SCENE.ink)
  rect(g, 14, 40, 3, 8, SCENE.ember)
  rect(g, 20, 43, 26, 2, SCENE.cream)

  studioDesk(g)
  rect(g, 8, 74, 28, 16, SCENE.shadow)
  frame(g, 8, 74, 28, 16, SCENE.bark)
  const swatches = [SCENE.ember, SCENE.beak, SCENE.glow, SCENE.cream, SCENE.leaf, SCENE.sand]
  swatches.forEach((color, i) => {
    rect(g, 11 + (i % 3) * 8, 77 + Math.floor(i / 3) * 6, 6, 4, color)
  })

  rect(g, 44, 74, 44, 16, SCENE.shadow)
  frame(g, 44, 74, 44, 16, SCENE.bark)
  rect(g, 46, 76, 40, 12, SCENE.paper)
  rect(g, 48, 78, 16, 8, SCENE.leaf)
  rect(g, 66, 79, 16, 2, SCENE.walnut)
  rect(g, 66, 83, 12, 2, SCENE.sand)

  return g
}

export function planningStudioScene(): Grid {
  const g = blank("#241710")
  wall(g, "#2a1b13")

  rect(g, 8, 10, 80, 50, SCENE.shadow)
  frame(g, 8, 10, 80, 50, SCENE.bark)
  rect(g, 10, 12, 76, 46, SCENE.paper)
  rect(g, 10, 12, 76, 8, SCENE.walnut)
  rect(g, 14, 14, 22, 3, SCENE.sand)
  rect(g, 70, 14, 12, 3, SCENE.ember)

  for (let i = 0; i < 7; i += 1) {
    const x = 13 + i * 10
    rect(g, x, 23, 8, 3, i === 2 ? SCENE.ember : SCENE.walnut)
  }

  const bars = [
    { day: 0, y: 30, h: 8, color: SCENE.beak },
    { day: 1, y: 34, h: 10, color: SCENE.glow },
    { day: 2, y: 28, h: 16, color: SCENE.ember },
    { day: 3, y: 32, h: 8, color: SCENE.leaf },
    { day: 4, y: 30, h: 12, color: SCENE.sand },
    { day: 5, y: 36, h: 8, color: SCENE.beak },
    { day: 6, y: 33, h: 10, color: SCENE.glow },
  ]
  bars.forEach((bar) => {
    rect(g, 14 + bar.day * 10, bar.y, 6, bar.h, bar.color)
  })

  studioDesk(g)
  rect(g, 8, 74, 38, 16, SCENE.shadow)
  frame(g, 8, 74, 38, 16, SCENE.bark)
  rect(g, 10, 76, 34, 12, "#1c140e")
  rect(g, 12, 78, 20, 2, SCENE.cream)
  rect(g, 12, 82, 14, 2, SCENE.sand)
  rect(g, 12, 86, 8, 2, SCENE.ember)

  rect(g, 54, 74, 34, 16, SCENE.shadow)
  frame(g, 54, 74, 34, 16, SCENE.bark)
  rect(g, 56, 76, 30, 12, SCENE.cream)
  rect(g, 58, 79, 8, 6, SCENE.beak)
  rect(g, 68, 80, 14, 2, SCENE.walnut)
  rect(g, 68, 84, 10, 2, SCENE.sand)

  return g
}

export function bannersStudioScene(): Grid {
  const g = blank("#2c1c14")
  wall(g, "#332116")

  rect(g, 6, 12, 84, 28, SCENE.shadow)
  frame(g, 6, 12, 84, 28, SCENE.bark)
  rect(g, 8, 14, 80, 24, SCENE.paper)
  rect(g, 8, 14, 80, 8, "#3d2a1c")
  disc(g, 72, 18, 3, SCENE.beak)
  disc(g, 20, 28, 7, SCENE.wood)
  disc(g, 20, 28, 5, SCENE.sand)
  rect(g, 30, 24, 28, 3, SCENE.walnut)
  rect(g, 30, 29, 20, 2, SCENE.sand)
  rect(g, 8, 34, 80, 4, SCENE.ember)

  rect(g, 10, 44, 50, 16, SCENE.shadow)
  frame(g, 10, 44, 50, 16, SCENE.bark)
  rect(g, 12, 46, 46, 12, SCENE.cream)
  rect(g, 14, 48, 10, 8, SCENE.beak)
  rect(g, 26, 50, 24, 2, SCENE.walnut)
  rect(g, 26, 54, 16, 2, SCENE.sand)

  rect(g, 66, 44, 22, 16, SCENE.shadow)
  frame(g, 66, 44, 22, 16, SCENE.bark)
  rect(g, 68, 46, 18, 12, SCENE.paper)
  disc(g, 77, 52, 4, SCENE.ember)

  studioDesk(g)
  rect(g, 8, 74, 36, 16, SCENE.shadow)
  frame(g, 8, 74, 36, 16, SCENE.bark)
  rect(g, 10, 76, 32, 12, "#1c140e")
  rect(g, 12, 79, 22, 2, SCENE.cream)
  rect(g, 12, 83, 14, 2, SCENE.glow)

  rect(g, 52, 74, 36, 16, SCENE.shadow)
  frame(g, 52, 74, 36, 16, SCENE.bark)
  rect(g, 54, 76, 32, 12, SCENE.paper)
  rect(g, 56, 79, 12, 3, SCENE.ember)
  rect(g, 70, 79, 12, 3, SCENE.beak)
  rect(g, 56, 84, 26, 2, SCENE.mute)

  return g
}

export function avatarStudioScene(): Grid {
  const g = blank("#2c1c14")
  wall(g, "#332116")

  disc(g, 48, 34, 24, SCENE.shadow)
  disc(g, 48, 34, 22, SCENE.bark)
  disc(g, 48, 34, 20, SCENE.cream)
  disc(g, 48, 34, 18, "#3d2a1c")
  disc(g, 48, 30, 8, SCENE.sand)
  disc(g, 48, 28, 6, SCENE.wood)
  rect(g, 38, 38, 20, 10, SCENE.bark)
  rect(g, 42, 40, 12, 4, SCENE.walnut)
  frame(g, 26, 12, 44, 44, SCENE.ember)
  rect(g, 26, 12, 6, 2, SCENE.glow)
  rect(g, 26, 12, 2, 6, SCENE.glow)
  rect(g, 64, 12, 6, 2, SCENE.glow)
  rect(g, 68, 12, 2, 6, SCENE.glow)
  rect(g, 26, 54, 6, 2, SCENE.glow)
  rect(g, 26, 50, 2, 6, SCENE.glow)
  rect(g, 64, 54, 6, 2, SCENE.glow)
  rect(g, 68, 50, 2, 6, SCENE.glow)

  studioDesk(g)
  rect(g, 8, 74, 28, 16, SCENE.shadow)
  frame(g, 8, 74, 28, 16, SCENE.bark)
  rect(g, 10, 76, 24, 12, SCENE.paper)
  disc(g, 22, 82, 5, SCENE.beak)
  disc(g, 22, 82, 2, SCENE.glow)

  rect(g, 44, 74, 44, 16, SCENE.shadow)
  frame(g, 44, 74, 44, 16, SCENE.bark)
  rect(g, 46, 76, 40, 12, "#1c140e")
  rect(g, 50, 80, 14, 3, SCENE.cream)
  rect(g, 50, 85, 22, 2, SCENE.sand)
  rect(g, 74, 80, 10, 8, SCENE.ember)

  return g
}

export function overlayScenesFamilyScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")
  rect(g, 8, 12, 80, 48, SCENE.shadow)
  frame(g, 8, 12, 80, 48, SCENE.bark)
  rect(g, 11, 15, 74, 42, "#2b1c14")
  rect(g, 11, 15, 74, 10, "#3d2a1c")
  disc(g, 74, 20, 4, SCENE.tally)
  rect(g, 18, 30, 28, 18, SCENE.walnut)
  rect(g, 22, 34, 20, 3, SCENE.cream)
  rect(g, 22, 40, 14, 2, SCENE.sand)
  rect(g, 52, 32, 26, 16, SCENE.ink)
  frame(g, 52, 32, 26, 16, SCENE.ember)
  rect(g, 56, 38, 18, 2, SCENE.glow)
  rect(g, 8, 66, 24, 22, SCENE.shadow)
  frame(g, 8, 66, 24, 22, SCENE.bark)
  rect(g, 36, 66, 24, 22, SCENE.shadow)
  frame(g, 36, 66, 24, 22, SCENE.bark)
  rect(g, 64, 66, 24, 22, SCENE.shadow)
  frame(g, 64, 66, 24, 22, SCENE.beak)
  return g
}

export function overlayWidgetsFamilyScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")
  rect(g, 8, 12, 36, 50, SCENE.shadow)
  frame(g, 8, 12, 36, 50, SCENE.bark)
  rect(g, 11, 15, 30, 44, "#241710")
  rect(g, 14, 20, 24, 6, SCENE.cream)
  rect(g, 14, 29, 20, 5, SCENE.paper)
  rect(g, 14, 37, 22, 5, SCENE.cream)
  rect(g, 14, 45, 16, 5, SCENE.paper)
  rect(g, 50, 12, 38, 22, SCENE.shadow)
  frame(g, 50, 12, 38, 22, SCENE.bark)
  rect(g, 54, 18, 18, 3, SCENE.ember)
  rect(g, 54, 24, 26, 2, SCENE.sand)
  rect(g, 50, 40, 38, 22, SCENE.shadow)
  frame(g, 50, 40, 38, 22, SCENE.beak)
  rect(g, 54, 46, 12, 10, SCENE.wood)
  rect(g, 70, 48, 14, 3, SCENE.cream)
  rect(g, 8, 68, 80, 20, SCENE.shadow)
  frame(g, 8, 68, 80, 20, SCENE.bark)
  rect(g, 14, 74, 28, 8, SCENE.walnut)
  rect(g, 48, 76, 32, 3, SCENE.glow)
  return g
}

export function overlayAlertsFamilyScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")
  rect(g, 14, 16, 68, 22, SCENE.cream)
  rect(g, 14, 16, 4, 22, SCENE.ember)
  rect(g, 24, 22, 40, 3, SCENE.walnut)
  rect(g, 24, 28, 28, 2, SCENE.sand)
  rect(g, 22, 44, 60, 18, SCENE.paper)
  rect(g, 22, 44, 4, 18, SCENE.beak)
  rect(g, 32, 50, 34, 3, SCENE.walnut)
  rect(g, 32, 56, 22, 2, SCENE.sand)
  rect(g, 10, 70, 76, 16, SCENE.ink)
  frame(g, 10, 70, 76, 16, SCENE.ember)
  rect(g, 16, 76, 40, 3, SCENE.cream)
  disc(g, 76, 78, 4, SCENE.tally)
  return g
}

export function overlayGamesFamilyScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#22160f")
  disc(g, 32, 36, 20, SCENE.shadow)
  disc(g, 32, 36, 16, SCENE.walnut)
  disc(g, 32, 36, 6, SCENE.ember)
  rect(g, 31, 16, 2, 8, SCENE.glow)
  rect(g, 58, 16, 28, 20, SCENE.shadow)
  frame(g, 58, 16, 28, 20, SCENE.bark)
  rect(g, 62, 22, 8, 8, SCENE.beak)
  rect(g, 74, 22, 8, 8, SCENE.leaf)
  rect(g, 10, 64, 76, 24, SCENE.shadow)
  frame(g, 10, 64, 76, 24, SCENE.bark)
  rect(g, 16, 70, 18, 12, SCENE.ember)
  rect(g, 38, 70, 18, 12, SCENE.beak)
  rect(g, 60, 70, 18, 12, SCENE.glow)
  return g
}

export function overlayVisualsFamilyScene(): Grid {
  const g = blank("#1c140e")
  wall(g, "#241710")
  rect(g, 0, 8, SCENE_W, 52, "#3a2418")
  rect(g, 0, 40, SCENE_W, 20, SCENE.walnut)
  rect(g, 18, 18, 60, 8, SCENE.cream)
  rect(g, 24, 20, 48, 4, SCENE.ember)
  rect(g, 28, 30, 40, 3, SCENE.sand)
  frame(g, 12, 58, 28, 28, SCENE.beak)
  rect(g, 16, 62, 20, 20, "#1a120e")
  disc(g, 64, 70, 10, SCENE.wood)
  disc(g, 64, 70, 4, SCENE.glow)
  rect(g, 48, 84, 32, 4, SCENE.bark)
  return g
}

export function sceneToRects(grid: Grid) {
  const rects: { x: number; y: number; w: number; color: string }[] = []
  for (let y = 0; y < grid.length; y += 1) {
    let x = 0
    while (x < grid[y].length) {
      const color = grid[y][x]
      let w = 1
      while (x + w < grid[y].length && grid[y][x + w] === color) w += 1
      rects.push({ x, y, w, color })
      x += w
    }
  }
  return rects
}
