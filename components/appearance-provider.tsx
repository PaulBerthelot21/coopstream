"use client"

import * as React from "react"

import {
  DEFAULT_LOOK,
  LOOK_STORAGE_KEY,
  applyLookClass,
  normalizeStoredAppearance,
  type LookId,
} from "@/lib/appearance"

type AppearanceContextValue = {
  look: LookId
  setLook: () => void
}

const AppearanceContext = React.createContext<AppearanceContextValue | undefined>(undefined)

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [look, setLookState] = React.useState<LookId>(DEFAULT_LOOK)

  React.useEffect(() => {
    const next = normalizeStoredAppearance()
    setLookState(next)
    applyLookClass(next)
  }, [])

  const setLook = React.useCallback(() => {
    setLookState(DEFAULT_LOOK)
    applyLookClass(DEFAULT_LOOK)
    try {
      window.localStorage.setItem(LOOK_STORAGE_KEY, DEFAULT_LOOK)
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
