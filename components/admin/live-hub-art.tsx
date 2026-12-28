import type { ReactNode } from "react"

import {
  SCENE,
  SCENE_H,
  SCENE_W,
  animationsScene,
  programmationScene,
  sceneToRects,
} from "@/components/home/pixel-scene"

function PixelArt({
  scene,
  children,
}: {
  scene: "programmation" | "animations"
  children?: ReactNode
}) {
  const rects = sceneToRects(scene === "programmation" ? programmationScene() : animationsScene())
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
      {children}
    </svg>
  )
}

export function LiveHubArt({ space }: { space: "programmation" | "animations" }) {
  if (space === "programmation") {
    return (
      <PixelArt scene="programmation">
        <g className="cs-live-motion cs-live-motion-program">
          <rect className="cs-live-clock-hand" x={76} y={22} width={1} height={6} fill={SCENE.ink} />
          <rect className="cs-live-slot-glow" x={20} y={34} width={30} height={2} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  return (
    <PixelArt scene="animations">
      <g className="cs-live-motion cs-live-motion-anim">
        <rect className="cs-live-wheel-pip" x={68} y={16} width={4} height={3} fill={SCENE.cream} />
        <rect className="cs-live-goal-core" x={23} y={29} width={2} height={2} fill={SCENE.glow} />
      </g>
    </PixelArt>
  )
}
