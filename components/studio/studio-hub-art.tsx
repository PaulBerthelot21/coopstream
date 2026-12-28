import type { ReactNode } from "react"

import {
  SCENE,
  SCENE_H,
  SCENE_W,
  avatarStudioScene,
  bannersStudioScene,
  musicStudioScene,
  planningStudioScene,
  sceneToRects,
  thumbnailsStudioScene,
} from "@/components/home/pixel-scene"

export type StudioHubSpace = "music" | "thumbnails" | "planning" | "banners" | "avatar"

function sceneFor(space: StudioHubSpace) {
  if (space === "music") return musicStudioScene()
  if (space === "thumbnails") return thumbnailsStudioScene()
  if (space === "planning") return planningStudioScene()
  if (space === "banners") return bannersStudioScene()
  return avatarStudioScene()
}

function PixelArt({
  space,
  children,
}: {
  space: StudioHubSpace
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

export function StudioHubArt({ space }: { space: StudioHubSpace }) {
  if (space === "music") {
    return (
      <PixelArt space="music">
        <g className="cs-studio-motion">
          <rect className="cs-studio-note" x={18} y={18} width={10} height={6} fill={SCENE.cream} />
          <rect className="cs-studio-note" x={18} y={18} width={2} height={6} fill={SCENE.ember} />
          <rect className="cs-studio-note" x={22} y={20} width={5} height={2} fill={SCENE.walnut} />
        </g>
      </PixelArt>
    )
  }

  if (space === "thumbnails") {
    return (
      <PixelArt space="thumbnails">
        <g className="cs-studio-motion">
          <rect className="cs-studio-glow" x={20} y={43} width={22} height={2} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  if (space === "planning") {
    return (
      <PixelArt space="planning">
        <g className="cs-studio-motion">
          <rect className="cs-studio-glow" x={33} y={23} width={8} height={3} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  if (space === "banners") {
    return (
      <PixelArt space="banners">
        <g className="cs-studio-motion">
          <rect className="cs-studio-glow" x={8} y={34} width={80} height={2} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }

  return (
    <PixelArt space="avatar">
      <g className="cs-studio-motion">
        <rect className="cs-studio-glow" x={46} y={32} width={4} height={4} fill={SCENE.glow} />
      </g>
    </PixelArt>
  )
}
