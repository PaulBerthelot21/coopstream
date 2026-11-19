"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { overlayFrameScale, type OverlayFormat } from "@/lib/overlay/format"

/** A stable 9:16 composition, scaled equally for OBS and small previews. */
export function OverlaySceneFrame({ format, children }: { format: OverlayFormat; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    if (format !== "portrait" || !host.current) return
    const element = host.current
    const update = () => setScale(overlayFrameScale(element.clientWidth, element.clientHeight))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [format])
  if (format === "landscape") return <>{children}</>
  /* translate3d + rounded scale keeps title/chibi drift from shimmering on small mobile previews. */
  const snapped = Math.round(scale * 1000) / 1000
  return <div ref={host} data-overlay-format="portrait" className="relative h-full w-full overflow-hidden bg-black"><div className="absolute left-1/2 top-1/2 h-[960px] w-[540px] origin-center [backface-visibility:hidden]" style={{ transform: `translate3d(-50%, -50%, 0) scale(${snapped})`, visibility: snapped ? "visible" : "hidden" }}>{children}</div></div>
}
