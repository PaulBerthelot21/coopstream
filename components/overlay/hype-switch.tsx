"use client"

import * as React from "react"
import { Flame } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  createHypeModeState,
  publishHypeMode,
} from "@/lib/overlay/hype-mode"
import { useHypeMode } from "@/lib/overlay/use-hype-mode"

const COOPSTREAM_KEY_STORAGE = "coopstream-last-coopstreamKey"

export function HypeSwitch() {
  const [storedKey, setStoredKey] = React.useState("")
  const enabled = useHypeMode(storedKey)
  const [busy, setBusy] = React.useState(false)
  const [optimistic, setOptimistic] = React.useState<boolean | null>(null)
  const shown = optimistic ?? enabled

  React.useEffect(() => {
    try {
      setStoredKey(window.localStorage.getItem(COOPSTREAM_KEY_STORAGE)?.trim() ?? "")
    } catch {
      // ignore
    }
  }, [])

  const toggle = React.useCallback(async () => {
    const next = !shown
    setOptimistic(next)
    setBusy(true)
    const state = createHypeModeState(next)
    publishHypeMode(state)

    let coopstreamKey = ""
    try {
      coopstreamKey = window.localStorage.getItem(COOPSTREAM_KEY_STORAGE)?.trim() ?? ""
    } catch {
      // ignore
    }
    if (!coopstreamKey) {
      toast.error("coopstreamKey requise pour le mode hype")
      setOptimistic(null)
      setBusy(false)
      return
    }

    try {
      const res = await fetch("/api/overlay/hype", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next, coopstreamKey, at: state.at }),
      })
      if (!res.ok) {
        toast.error("Impossible d’activer le mode hype")
        setOptimistic(null)
        return
      }
      toast.success(next ? "Mode hype ON" : "Mode hype OFF")
    } catch {
      toast.error("Impossible d’activer le mode hype")
      setOptimistic(null)
    } finally {
      setBusy(false)
    }
  }, [shown])

  React.useEffect(() => {
    setOptimistic(null)
  }, [enabled])

  return (
    <Button
      type="button"
      size="sm"
      variant={shown ? "default" : "outline"}
      disabled={busy}
      onClick={() => void toggle()}
      className={shown ? "gap-1.5 bg-orange-500 text-black hover:bg-orange-400" : "gap-1.5"}
      title="Switch intensité des overlays OBS"
    >
      <Flame className="h-3.5 w-3.5" />
      {shown ? "Hype ON" : "Hype"}
    </Button>
  )
}
