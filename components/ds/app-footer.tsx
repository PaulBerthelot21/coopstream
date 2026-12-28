"use client"

import * as React from "react"
import { usePathname } from "next/navigation"

import { CsFooter } from "@/components/ds/chrome"
import { isBareChromePath } from "@/lib/chrome-paths"
import { useDeskIdentity } from "@/lib/use-desk-identity"
import { useAuthSession } from "@/lib/useAuthSession"

const LIVE_POLL_MS = 15_000

export function AppFooter() {
  const pathname = usePathname()
  const session = useAuthSession()
  const { roomKey } = useDeskIdentity()
  const authed = Boolean(session?.user)
  const [live, setLive] = React.useState(false)

  React.useEffect(() => {
    if (!authed || !roomKey) {
      setLive(false)
      return
    }

    let cancelled = false
    const poll = async () => {
      try {
        const res = await fetch(`/api/coopstream/rooms/${encodeURIComponent(roomKey)}/live`, {
          cache: "no-store",
        })
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as { twitchLive?: boolean }
        if (!cancelled) setLive(Boolean(data.twitchLive))
      } catch {
        if (!cancelled) setLive(false)
      }
    }

    void poll()
    const id = window.setInterval(() => void poll(), LIVE_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [authed, roomKey])

  if (isBareChromePath(pathname)) return null

  return <CsFooter live={live} />
}
