import {
  LIVE_TALLY,
  LIVE_VU_BARS,
  SCENE,
  SCENE_H,
  SCENE_W,
  STUDIO_LAMP,
  STUDIO_SUN,
  discPixels,
  liveScene,
  overlaysScene,
  ringPixels,
  sceneToRects,
  studioScene,
  type Pixel,
} from "@/components/home/pixel-scene"

function sceneFor(space: "live" | "studio" | "overlays") {
  if (space === "live") return liveScene("base")
  if (space === "studio") return studioScene("base")
  return overlaysScene()
}

function PixelRects({ pixels }: { pixels: Pixel[] }) {
  return pixels.map((pixel) => (
    <rect
      key={`${pixel.x}-${pixel.y}-${pixel.color}`}
      x={pixel.x}
      y={pixel.y}
      width={1}
      height={1}
      fill={pixel.color}
    />
  ))
}

function LiveMotion() {
  const tallyOuter = discPixels(LIVE_TALLY.cx, LIVE_TALLY.cy, LIVE_TALLY.outer, SCENE.tally).filter(
    (pixel) => {
      const dx = pixel.x - LIVE_TALLY.cx
      const dy = pixel.y - LIVE_TALLY.cy
      return dx * dx + dy * dy > LIVE_TALLY.inner * LIVE_TALLY.inner
    },
  )
  const tallyInner = discPixels(LIVE_TALLY.cx, LIVE_TALLY.cy, LIVE_TALLY.inner, SCENE.glow)
  const tallyHalo = ringPixels(LIVE_TALLY.cx, LIVE_TALLY.cy, LIVE_TALLY.outer, LIVE_TALLY.outer + 1, SCENE.beak)

  return (
    <g className="cs-home-motion cs-home-motion-live">
      {LIVE_VU_BARS.map((bar) => (
        <rect
          key={bar.i}
          className={`cs-home-vu cs-home-vu-${bar.i}`}
          x={bar.x}
          y={bar.y}
          width={bar.w}
          height={bar.h}
          fill={bar.color}
        />
      ))}
      <g className="cs-home-tally">
        <PixelRects pixels={tallyOuter} />
        <g className="cs-home-tally-core">
          <PixelRects pixels={tallyInner} />
        </g>
        <g className="cs-home-tally-halo">
          <PixelRects pixels={tallyHalo} />
        </g>
      </g>
    </g>
  )
}

function StudioMotion() {
  const lampOuter = discPixels(STUDIO_LAMP.cx, STUDIO_LAMP.cy, STUDIO_LAMP.outer, SCENE.beak).filter(
    (pixel) => {
      const dx = pixel.x - STUDIO_LAMP.cx
      const dy = pixel.y - STUDIO_LAMP.cy
      return dx * dx + dy * dy > STUDIO_LAMP.inner * STUDIO_LAMP.inner
    },
  )
  const lampInner = discPixels(STUDIO_LAMP.cx, STUDIO_LAMP.cy, STUDIO_LAMP.inner, SCENE.glow)
  const lampHalo = ringPixels(STUDIO_LAMP.cx, STUDIO_LAMP.cy, STUDIO_LAMP.outer, STUDIO_LAMP.outer + 1, SCENE.glow)
  const sun = discPixels(STUDIO_SUN.cx, STUDIO_SUN.cy, STUDIO_SUN.r, SCENE.ember)

  return (
    <g className="cs-home-motion cs-home-motion-studio">
      <g className="cs-home-lamp">
        <g className="cs-home-lamp-bulb">
          <PixelRects pixels={lampOuter} />
        </g>
        <g className="cs-home-lamp-core">
          <PixelRects pixels={lampInner} />
        </g>
        <rect className="cs-home-lamp-neck" x={68} y={22} width={8} height={2} fill={SCENE.glow} />
        <g className="cs-home-lamp-halo">
          <PixelRects pixels={lampHalo} />
        </g>
      </g>
      <g className="cs-home-sun">
        <PixelRects pixels={sun} />
      </g>
    </g>
  )
}

function OverlaysMotion() {
  return (
    <g className="cs-home-motion cs-home-motion-overlays">
      <g className="cs-home-ov-note">
        <rect x={18} y={18} width={16} height={7} fill={SCENE.cream} />
        <rect x={18} y={18} width={2} height={7} fill={SCENE.ember} />
        <rect x={22} y={20} width={9} height={2} fill={SCENE.walnut} />
        <rect x={22} y={23} width={6} height={1} fill={SCENE.sand} />
      </g>
    </g>
  )
}

export function HomeTileArt({ space }: { space: "live" | "studio" | "overlays" }) {
  const rects = sceneToRects(sceneFor(space))
  return (
    <svg
      className="cs-home-tile-art"
      viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects.map((pixel, index) => (
        <rect
          key={`${pixel.x}-${pixel.y}-${index}`}
          x={pixel.x}
          y={pixel.y}
          width={pixel.w}
          height={1}
          fill={pixel.color}
        />
      ))}
      {space === "live" ? <LiveMotion /> : null}
      {space === "studio" ? <StudioMotion /> : null}
      {space === "overlays" ? <OverlaysMotion /> : null}
    </svg>
  )
}
