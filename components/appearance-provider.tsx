"use client"

import * as React from "react"

import {
  DEFAULT_LOOK,
  LOOK_STORAGE_KEY,
  applyLookClass,
  isLookId,
  readStoredLook,
  type LookId,
} from "@/lib/appearance"

type AppearanceContextValue = {
  look: LookId
  setLook: (look: LookId) => void
}

const AppearanceContext = React.createContext<AppearanceContextValue | undefined>(undefined)

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [look, setLookState] = React.useState<LookId>(DEFAULT_LOOK)

  React.useEffect(() => {
    const next = readStoredLook()
    setLookState(next)
    applyLookClass(next)

    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOOK_STORAGE_KEY && event.key !== null) return
      const stored = isLookId(event.newValue) ? event.newValue : DEFAULT_LOOK
      setLookState(stored)
      applyLookClass(stored)
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const setLook = React.useCallback((next: LookId) => {
    setLookState(next)
    applyLookClass(next)
    try {
      window.localStorage.setItem(LOOK_STORAGE_KEY, next)
    } catch {
      // ignore
    }
  }, [])

  return (
    <AppearanceContext.Provider value={{ look, setLook }}>
      {children}
    </AppearanceContext.Provider>
  )
}

export function useAppearance() {
  const ctx = React.useContext(AppearanceContext)
  if (!ctx) throw new Error("useAppearance must be used within AppearanceProvider")
  return ctx
}
