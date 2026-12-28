"use client"

import * as React from "react"
import {
  OVERLAY_PRESET_EVENT,
  OVERLAY_PRESET_STORAGE_KEY,
  readStoredOverlayPreset,
  resolveWorkspacePreset,
  type OverlayPreset,
} from "@/lib/overlay/presets"

type PresetContext = {
  preset: OverlayPreset
  ready: boolean
  selectPreset: (preset: OverlayPreset) => void
}
const Context = React.createContext<PresetContext | null>(null)

function subscribePreset(onStoreChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === OVERLAY_PRESET_STORAGE_KEY || event.key === null) onStoreChange()
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener(OVERLAY_PRESET_EVENT, onStoreChange)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(OVERLAY_PRESET_EVENT, onStoreChange)
  }
}

function getPresetSnapshot() {
  return readStoredOverlayPreset()
}

function getPresetServerSnapshot(): OverlayPreset {
  return "default"
}

function subscribeReady() {
  return () => {}
}

function getReadySnapshot() {
  return true
}

function getReadyServerSnapshot() {
  return false
}

export function OverlayPresetProvider({ children }: { children: React.ReactNode }) {
  const preset = React.useSyncExternalStore(
    subscribePreset,
    getPresetSnapshot,
    getPresetServerSnapshot,
  )
  const ready = React.useSyncExternalStore(subscribeReady, getReadySnapshot, getReadyServerSnapshot)

  const selectPreset = React.useCallback((next: OverlayPreset) => {
    const value = resolveWorkspacePreset(next)
    try {
      window.localStorage.setItem(OVERLAY_PRESET_STORAGE_KEY, value)
    } catch {
      /* Keep switching available without storage. */
    }
    window.dispatchEvent(new Event(OVERLAY_PRESET_EVENT))
  }, [])

  const value = React.useMemo(
    () => ({ preset, ready, selectPreset }),
    [preset, ready, selectPreset],
  )

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useOverlayPreset() {
  const context = React.useContext(Context)
  if (!context) throw new Error("useOverlayPreset requires OverlayPresetProvider")
  return context
}
