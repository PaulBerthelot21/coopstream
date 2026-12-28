"use client"

import { usePathname } from "next/navigation"

import { isBareChromePath } from "@/lib/chrome-paths"

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (isBareChromePath(pathname)) return children
  return <div className="cs-app-shell">{children}</div>
}
