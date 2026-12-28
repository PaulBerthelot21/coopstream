"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"

const HASH_ROUTES: Record<string, string> = {
  objectifs: "/admin/animations/objectifs",
  defis: "/admin/animations/defis",
  roue: "/admin/animations/roue",
}

export function AnimationsEntry({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()

  React.useEffect(() => {
    if (pathname !== "/admin/animations") return
    const hash = window.location.hash.replace(/^#/, "")
    router.replace(HASH_ROUTES[hash] ?? "/admin/animations/objectifs")
  }, [pathname, router])

  if (pathname === "/admin/animations") {
    return <p className="cs-mute">Ouverture des animations…</p>
  }

  return <>{children}</>
}
