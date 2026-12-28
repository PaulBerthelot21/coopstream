"use client"

import { usePathname } from "next/navigation"

import { CsFooter } from "@/components/ds/chrome"
import { isBareChromePath } from "@/lib/chrome-paths"
import { useDeskIdentity } from "@/lib/use-desk-identity"

const APP_FOOTER_LINKS = [
  { href: "/admin", label: "Live" },
  { href: "/studio", label: "Studio" },
  { href: "/overlay", label: "Overlays" },
  { href: "/espace", label: "Mon espace" },
]

export function AppFooter() {
  const pathname = usePathname()
  const { overlayConnected, channel, hype } = useDeskIdentity()

  if (isBareChromePath(pathname)) return null

  return (
    <CsFooter
      live={overlayConnected}
      railLabel="Pupitre CoopStream"
      links={APP_FOOTER_LINKS}
      statusLabel={hype ? "Hype" : overlayConnected ? "Overlay" : "Standby"}
      timeLabel={channel ? `@${channel}` : "Canal libre"}
    />
  )
}
