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
