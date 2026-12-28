import type { ReactNode } from "react"

import {
  SCENE,
  SCENE_H,
  SCENE_W,
  controlesScene,
  defisScene,
  objectifsScene,
  programmationScene,
  reseauxScene,
  roueScene,
  sceneToRects,
} from "@/components/home/pixel-scene"

export type LiveHubSpace =
  | "programmation"
  | "controles"
  | "objectifs"
  | "roue"
  | "reseaux"
  | "defis"

function sceneFor(space: LiveHubSpace) {
  if (space === "programmation") return programmationScene()
  if (space === "objectifs") return objectifsScene()
  if (space === "roue") return roueScene()
  if (space === "reseaux") return reseauxScene()
  if (space === "defis") return defisScene()
  return controlesScene()
}

function PixelArt({
  space,
  children,
}: {
  space: LiveHubSpace
  children?: ReactNode
}) {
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
      {children}
    </svg>
  )
}

export function LiveHubArt({ space }: { space: LiveHubSpace }) {
  if (space === "programmation") {
    return (
      <PixelArt space={space}>
        <g className="cs-live-motion cs-live-motion-program">
          <rect className="cs-live-clock-hand" x={76} y={22} width={1} height={6} fill={SCENE.ink} />
          <rect className="cs-live-slot-glow" x={20} y={34} width={30} height={2} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  if (space === "objectifs") {
    return (
      <PixelArt space={space}>
        <g className="cs-live-motion cs-live-motion-anim">
          <rect className="cs-live-goal-core" x={47} y={33} width={2} height={2} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  if (space === "roue") {
    return (
      <PixelArt space={space}>
        <g className="cs-live-motion cs-live-motion-anim">
          <rect className="cs-live-wheel-pip" x={46} y={8} width={4} height={3} fill={SCENE.cream} />
        </g>
      </PixelArt>
    )
  }

  if (space === "reseaux") {
    return (
      <PixelArt space={space}>
        <g className="cs-live-motion cs-live-motion-anim">
          <rect className="cs-live-social-glow" x={13} y={19} width={8} height={8} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  if (space === "defis") {
    return (
      <PixelArt space={space}>
        <g className="cs-live-motion cs-live-motion-anim">
          <rect className="cs-live-defi-glow" x={16} y={28} width={34} height={2} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  return (
    <PixelArt space={space}>
      <g className="cs-live-motion cs-live-motion-controles">
        <rect className="cs-live-pad-glow" x={14} y={18} width={11} height={12} fill={SCENE.glow} />
        <rect className="cs-live-test-glow" x={70} y={20} width={12} height={3} fill={SCENE.cream} />
      </g>
    </PixelArt>
  )
}
