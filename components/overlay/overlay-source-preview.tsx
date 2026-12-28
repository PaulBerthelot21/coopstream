"use client"

import * as React from "react"

import { CsLoading } from "@/components/ds/loading"

export function OverlaySourcePreview({
  src,
  title,
  width,
  height,
}: {
  src: string
  title: string
  width: number
  height: number
}) {
  const frameRef = React.useRef<HTMLDivElement>(null)
  const [visible, setVisible] = React.useState(false)
  const [scale, setScale] = React.useState(0.2)

  React.useEffect(() => {
    const node = frameRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setVisible(true)
      },
      { rootMargin: "120px" },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    const node = frameRef.current
    if (!node) return
    const update = () => {
      const next = Math.min(node.clientWidth / width, node.clientHeight / height)
      setScale(Number.isFinite(next) && next > 0 ? next : 0.2)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [height, width])

  return (
    <div
      ref={frameRef}
      className="cs-overlay-preview"
    >
      {visible ? (
        <iframe
          title={`Aperçu ${title}`}
          src={src}
          width={width}
          height={height}
          tabIndex={-1}
          scrolling="no"
          className="cs-overlay-preview-frame"
          style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
        />
      ) : (
        <CsLoading label={`Aperçu ${title}`} variant="inline" />
      )}
    </div>
  )
}
