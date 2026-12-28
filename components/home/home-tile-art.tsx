import {
  liveScene,
  overlaysScene,
  SCENE_H,
  SCENE_W,
  sceneToRects,
  studioScene,
} from "@/components/home/pixel-scene"

const SCENES = {
  live: liveScene,
  studio: studioScene,
  overlays: overlaysScene,
} as const

export function HomeTileArt({ space }: { space: keyof typeof SCENES }) {
  const rects = sceneToRects(SCENES[space]())
  return (
    <svg
      className="cs-home-tile-art"
      viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}
      preserveAspectRatio="xMidYMid slice"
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
    </svg>
  )
}
