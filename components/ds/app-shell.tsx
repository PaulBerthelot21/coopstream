"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

import { isBareChromePath } from "@/lib/chrome-paths"

export function AppShell({
  nav,
  footer,
  children,
}: {
  nav: ReactNode
  footer: ReactNode
  children: ReactNode
}) {
  const pathname = usePathname()
  if (isBareChromePath(pathname)) {
    return (
      <>
        {nav}
        {children}
        {footer}
      </>
    )
  }

  return (
    <div className="cs-app-shell">
      {nav}
      <div className="cs-app-main">{children}</div>
      {footer}
    </div>
  )
}
