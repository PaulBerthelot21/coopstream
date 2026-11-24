/**
 * Exporte le cadre caméra rebrand (marbre + trou transparent) en PNG.
 *
 * Usage: node scripts/export-camera-frame.mjs
 */
import { mkdir } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, "..")
const marbleSrc = path.join(root, "public/overlays/lecalme-rebrand/background.jpg")
const outDir = path.join(root, "public/overlays/lecalme-rebrand")
const outPng = path.join(outDir, "camera-frame.png")

const SIZE = 1024
const FRAME_PX = Math.round((20 / 520) * SIZE)
const OUTER_RADIUS = Math.round((64 / 520) * SIZE)
const INNER_RADIUS = Math.max(0, OUTER_RADIUS - FRAME_PX)
const ACCENT = "#ffc4a8"

function roundedRectPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  return [
    `M ${x + rr} ${y}`,
    `H ${x + w - rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + w} ${y + rr}`,
    `V ${y + h - rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}`,
    `H ${x + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x} ${y + h - rr}`,
    `V ${y + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + rr} ${y}`,
    "Z",
  ].join(" ")
}

const hole = SIZE - FRAME_PX * 2
const outer = roundedRectPath(0, 0, SIZE, SIZE, OUTER_RADIUS)
const inner = roundedRectPath(FRAME_PX, FRAME_PX, hole, hole, INNER_RADIUS)

await mkdir(outDir, { recursive: true })

const marble = await sharp(marbleSrc)
  .resize(SIZE, SIZE, { fit: "cover", position: "centre" })
  .ensureAlpha()
  .toBuffer()

const veil = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
  <rect width="100%" height="100%" fill="rgb(12,6,28)" fill-opacity="0.4"/>
</svg>
`)

const filled = await sharp(marble)
  .composite([{ input: veil, blend: "over" }])
  .png()
  .toBuffer()

const maskSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
  <path fill-rule="evenodd" fill="#fff" d="${outer} ${inner}"/>
</svg>
`)

const masked = await sharp(filled)
  .composite([{ input: maskSvg, blend: "dest-in" }])
  .png()
  .toBuffer()

const strokeSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
  <!-- Anneau blanc extérieur -->
  <path d="${outer}" fill="none" stroke="rgba(236,240,255,0.95)" stroke-width="3"/>
  <!-- Bordure violet -->
  <path d="${outer}" fill="none" stroke="#2a1f5c" stroke-width="6"/>
  <!-- Filet intérieur pêche -->
  <path d="${inner}" fill="none" stroke="${ACCENT}" stroke-width="3" stroke-opacity="0.75"/>
</svg>
`)

await sharp(masked)
  .composite([{ input: strokeSvg, blend: "over" }])
  .png({ compressionLevel: 9 })
  .toFile(outPng)

console.log("OK")
console.log(" PNG:", outPng)
console.log(" Size:", `${SIZE}×${SIZE}`)
