"use client"

import { usePathname } from "next/navigation"

import { useOverlayHeartbeat } from "@/lib/overlay/use-overlay-heartbeat"

const NON_OBS_PATHS = new Set(["/overlay-test"])

/** Monté dans le layout : ping uniquement sur les sources OBS `/overlay-*`. */
export function OverlayHeartbeat() {
  const pathname = usePathname() ?? ""
  const isObsOverlay =
    pathname.startsWith("/overlay-") && !NON_OBS_PATHS.has(pathname)
  useOverlayHeartbeat(pathname, isObsOverlay)
  return null
}
