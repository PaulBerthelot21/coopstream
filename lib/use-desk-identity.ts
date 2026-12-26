"use client"

import * as React from "react"

import {
  CHANNEL_EVENT,
  CHANNEL_STORAGE_KEY,
  COOPSTREAM_KEY_STORAGE,
  readStoredChannel,
} from "@/lib/appearance"
import { useHypeMode } from "@/lib/overlay/use-hype-mode"
import { useOverlayStatus } from "@/lib/overlay/use-overlay-status"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"

export function useDeskIdentity() {
  const { preset } = useOverlayPreset()
  const [channel, setChannel] = React.useState("")
  const [roomKey, setRoomKey] = React.useState("")
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    const sync = () => {
      setChannel(readStoredChannel())
      try {
        setRoomKey(window.localStorage.getItem(COOPSTREAM_KEY_STORAGE)?.trim() ?? "")
      } catch {
        setRoomKey("")
      }
      setReady(true)
    }
    sync()
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === CHANNEL_STORAGE_KEY ||
        event.key === COOPSTREAM_KEY_STORAGE ||
        event.key === null
      ) {
        sync()
      }
    }
    window.addEventListener("storage", onStorage)
    window.addEventListener(CHANNEL_EVENT, sync)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener(CHANNEL_EVENT, sync)
    }
  }, [])

  const hype = useHypeMode(roomKey)
  const { status, reachable } = useOverlayStatus(roomKey)
  const overlayConnected = Boolean(roomKey && reachable && status?.connected)

  return {
    ready,
    channel,
    preset,
    roomKey,
    hype,
    overlayConnected,
    hasRoom: Boolean(roomKey),
  }
}
