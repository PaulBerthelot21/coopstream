export const SPRITE_W = 64
export const SPRITE_H = 40
export const SCALE = 8

export const PALETTE = {
  k: "#241710",
  d: "#3f281c",
  b: "#6a4330",
  l: "#8a5a3e",
  h: "#a56d49",
  a: "#f0c089",
  c: "#e0a86a",
  o: "#e07a2f",
  n: "#9a3412",
  w: "#fffaf3",
  e: "#140e0b",
  f: "#e2c49a",
  g: "#b08960",
  r: "#8a5530",
  s: "#5c351c",
  t: "#b07545",
} as const

export type FrameName = "stand" | "blink" | "hop" | "flap"

type Grid = string[][]

function blank(): Grid {
  return Array.from({ length: SPRITE_H }, () => Array.from({ length: SPRITE_W }, () => "."))
}

function inBounds(x: number, y: number) {
  return x >= 0 && y >= 0 && x < SPRITE_W && y < SPRITE_H
}

function set(grid: Grid, x: number, y: number, color: string) {
  if (inBounds(x, y)) grid[y][x] = color
}

function ellipse(
  grid: Grid,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const nx = (x - cx) / rx
      const ny = (y - cy) / ry
      if (nx * nx + ny * ny <= 1) set(grid, x, y, color)
    }
  }
}

function filled(grid: Grid, x: number, y: number) {
  return inBounds(x, y) && grid[y][x] !== "."
}

function outline(grid: Grid) {
  const next = grid.map((row) => row.slice())
  for (let y = 0; y < SPRITE_H; y += 1) {
    for (let x = 0; x < SPRITE_W; x += 1) {
      if (grid[y][x] !== ".") continue
      if (
        filled(grid, x - 1, y) ||
        filled(grid, x + 1, y) ||
        filled(grid, x, y - 1) ||
        filled(grid, x, y + 1)
      ) {
        next[y][x] = "k"
      }
    }
  }
  return next
}

function shadeBody(grid: Grid) {
  for (let y = 0; y < SPRITE_H; y += 1) {
    for (let x = 0; x < SPRITE_W; x += 1) {
      const cell = grid[y][x]
      if (cell !== "b") continue
      if (y <= 16 && x >= 36) grid[y][x] = "h"
      else if (y <= 19 && x >= 34) grid[y][x] = "l"
      else if (y >= 27 && x >= 24 && x <= 40) grid[y][x] = y >= 30 ? "c" : "a"
      else if (x <= 18) grid[y][x] = "d"
    }
  }
}

function drawWing(grid: Grid, raised: boolean, lift: number) {
  if (raised) {
    ellipse(grid, 23, 11 + lift, 12, 5, "d")
    ellipse(grid, 21, 10 + lift, 8, 3, "l")
    for (let x = 14; x <= 28; x += 2) set(grid, x, 9 + lift, "h")
    return
  }
  ellipse(grid, 24, 22 + lift, 11, 5, "d")
  ellipse(grid, 23, 21 + lift, 8, 3.4, "b")
  for (let x = 16; x <= 31; x += 1) {
    set(grid, x, 20 + lift, "l")
    if (x % 3 === 0) set(grid, x, 23 + lift, "d")
  }
}

function drawEye(grid: Grid, blink: boolean, lift: number) {
  if (blink) {
    for (let x = 43; x <= 47; x += 1) set(grid, x, 14 + lift, "k")
    set(grid, 44, 15 + lift, "d")
    return
  }
  ellipse(grid, 45, 14 + lift, 2.6, 2.6, "w")
  set(grid, 46, 14 + lift, "e")
  set(grid, 46, 15 + lift, "e")
  set(grid, 45, 15 + lift, "e")
  set(grid, 44, 13 + lift, "w")
}

function drawBeak(grid: Grid, beak: string, lift: number) {
  const cells: Array<[number, number, string]> = [
    [50, 15, beak],
    [51, 15, beak],
    [52, 15, beak],
    [53, 16, "n"],
    [50, 16, beak],
    [51, 16, beak],
    [52, 16, "n"],
    [50, 17, "n"],
    [51, 17, "n"],
  ]
  for (const [x, y, color] of cells) set(grid, x, y + lift, color)
}

function drawTail(grid: Grid, lift: number) {
  for (let i = 0; i < 11; i += 1) {
    const x = 13 - i
    set(grid, x, 19 + lift + Math.floor(i / 5), "d")
    set(grid, x, 20 + lift + Math.floor(i / 6), "b")
    set(grid, x, 21 + lift + Math.floor(i / 4), "d")
    if (i > 6) set(grid, x, 22 + lift, "k")
  }
  set(grid, 2, 21 + lift, "d")
  set(grid, 3, 23 + lift, "d")
  set(grid, 4, 18 + lift, "d")
}

function drawLegs(grid: Grid, hop: boolean) {
  if (hop) {
    set(grid, 29, 33, "d")
    set(grid, 30, 33, "g")
    set(grid, 34, 33, "g")
    set(grid, 35, 33, "d")
    set(grid, 28, 34, "d")
    set(grid, 36, 34, "d")
    return
  }
  for (let y = 32; y <= 36; y += 1) {
    set(grid, 29, y, "d")
    set(grid, 30, y, "g")
    set(grid, 34, y, "g")
    set(grid, 35, y, "d")
  }
  for (const x of [27, 28, 29, 30, 31]) set(grid, x, 37, x === 29 || x === 30 ? "g" : "d")
  for (const x of [33, 34, 35, 36, 37]) set(grid, x, 37, x === 34 || x === 35 ? "g" : "d")
}

function drawBird(frame: FrameName, beak: string): Grid {
  const grid = blank()
  const hop = frame === "hop"
  const lift = hop ? -2 : 0

  drawTail(grid, lift + 3)
  ellipse(grid, 27, 25 + lift, 13, 8, "b")
  ellipse(grid, 36, 23 + lift, 6, 5, "b")
  ellipse(grid, 42, 18 + lift, 8, 7, "b")
  ellipse(grid, 43, 20 + lift, 4.5, 3.5, "a")
  drawWing(grid, frame === "flap", lift + 3)
  shadeBody(grid)
  drawEye(grid, frame === "blink", lift + 3)
  drawBeak(grid, beak, lift + 3)
  drawLegs(grid, hop)

  return outline(grid)
}

export function renderFrame(frame: FrameName, beak: string) {
  return drawBird(frame, beak)
}

export const BRANCH: Grid = (() => {
  const grid = blank()
  for (let x = 6; x <= 57; x += 1) {
    set(grid, x, 37, "t")
    set(grid, x, 38, "r")
    set(grid, x, 39, "s")
  }
  set(grid, 5, 38, "s")
  set(grid, 4, 39, "s")
  set(grid, 58, 38, "s")
  set(grid, 59, 39, "s")
  return grid
})()

export const SEQUENCE: { frame: FrameName; ms: number }[] = [
  { frame: "stand", ms: 480 },
  { frame: "blink", ms: 130 },
  { frame: "stand", ms: 420 },
  { frame: "hop", ms: 180 },
  { frame: "flap", ms: 150 },
  { frame: "flap", ms: 170 },
  { frame: "stand", ms: 320 },
  { frame: "blink", ms: 130 },
]
