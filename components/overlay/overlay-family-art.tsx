import type { ReactNode } from "react"

import {
  SCENE,
  SCENE_H,
  SCENE_W,
  overlayAlertsFamilyScene,
  overlayGamesFamilyScene,
  overlayScenesFamilyScene,
  overlayVisualsFamilyScene,
  overlayWidgetsFamilyScene,
  sceneToRects,
} from "@/components/home/pixel-scene"
import type { OverlayFamilyId } from "@/lib/overlay/catalog"

function sceneFor(family: OverlayFamilyId) {
  if (family === "scenes") return overlayScenesFamilyScene()
  if (family === "widgets") return overlayWidgetsFamilyScene()
  if (family === "alerts") return overlayAlertsFamilyScene()
  if (family === "games") return overlayGamesFamilyScene()
  return overlayVisualsFamilyScene()
}

function PixelArt({
  family,
  children,
}: {
  family: OverlayFamilyId
  children?: ReactNode
}) {
  const rects = sceneToRects(sceneFor(family))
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

export function OverlayFamilyArt({ family }: { family: OverlayFamilyId }) {
  if (family === "scenes") {
    return (
      <PixelArt family={family}>
        <g className="cs-overlay-motion">
          <rect className="cs-overlay-glow" x={22} y={34} width={20} height={3} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }
  if (family === "widgets") {
    return (
      <PixelArt family={family}>
        <g className="cs-overlay-motion">
          <rect className="cs-overlay-glow" x={14} y={20} width={24} height={6} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }
  if (family === "alerts") {
    return (
      <PixelArt family={family}>
        <g className="cs-overlay-motion">
          <rect className="cs-overlay-glow" x={16} y={76} width={40} height={3} fill={SCENE.glow} />
        </g>
      </PixelArt>
    )
  }
  if (family === "games") {
    return (
      <PixelArt family={family}>
        <g className="cs-overlay-motion">
          <rect className="cs-overlay-glow" x={31} y={16} width={2} height={8} fill={SCENE.cream} />
        </g>
      </PixelArt>
    )
  }
  return (
    <PixelArt family={family}>
      <g className="cs-overlay-motion">
        <rect className="cs-overlay-glow" x={24} y={20} width={48} height={4} fill={SCENE.glow} />
      </g>
    </PixelArt>
  )
}
