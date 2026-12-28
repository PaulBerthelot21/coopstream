"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"

const HASH_ROUTES: Record<string, string> = {
  objectifs: "/admin/follower-goal",
  defis: "/admin/challenges",
  roue: "/admin/wheel",
  reseaux: "/admin/social",
  social: "/admin/social",
}

export function LegacyLiveRedirect() {
  const pathname = usePathname()
  const router = useRouter()

  React.useEffect(() => {
    if (pathname !== "/admin/animations") return
    const hash = window.location.hash.replace(/^#/, "")
    router.replace(HASH_ROUTES[hash] ?? "/admin")
  }, [pathname, router])

  return null
}
