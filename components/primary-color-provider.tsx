"use client"

import * as React from "react"

import { PRIMARY_COLOR_STORAGE_KEY } from "@/lib/appearance"

type PrimaryColorContextValue = {
  primaryColor: string
  setPrimaryColor: () => void
  resetPrimaryColor: () => void
}

const DEFAULT_PRIMARY_LIGHT = "#c2410c"
const DEFAULT_PRIMARY_DARK = "#d97706"

const PrimaryColorContext = React.createContext<PrimaryColorContextValue | undefined>(
  undefined,
)

export function PrimaryColorProvider({ children }: { children: React.ReactNode }) {
  const [primaryColor, setPrimaryColorState] = React.useState<string>(
    DEFAULT_PRIMARY_LIGHT,
  )

  React.useEffect(() => {
    if (typeof window === "undefined") return

    const syncDefault = () => {
      try {
        window.localStorage.removeItem(PRIMARY_COLOR_STORAGE_KEY)
      } catch {
        // ignore
      }
      clearInlineColor()
      setPrimaryColorState(themeDefault())
    }

    syncDefault()

    const observer = new MutationObserver(syncDefault)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])

  const resetPrimaryColor = React.useCallback(() => {
    clearInlineColor()
    setPrimaryColorState(themeDefault())
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(PRIMARY_COLOR_STORAGE_KEY)
      } catch {
        // ignore
      }
    }
  }, [])

  const setPrimaryColor = React.useCallback(() => {
    resetPrimaryColor()
  }, [resetPrimaryColor])

  return (
    <PrimaryColorContext.Provider
      value={{ primaryColor, setPrimaryColor, resetPrimaryColor }}
    >
      {children}
    </PrimaryColorContext.Provider>
  )
}

function themeDefault() {
  if (typeof document === "undefined") return DEFAULT_PRIMARY_LIGHT
  return document.documentElement.classList.contains("dark")
    ? DEFAULT_PRIMARY_DARK
    : DEFAULT_PRIMARY_LIGHT
}

function clearInlineColor() {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.style.removeProperty("--primary")
  root.style.removeProperty("--sidebar-primary")
  root.style.removeProperty("--ring")
  root.style.removeProperty("--sidebar-ring")
  root.style.removeProperty("--primary-foreground")
  root.style.removeProperty("--sidebar-primary-foreground")
}

export function usePrimaryColor() {
  const ctx = React.useContext(PrimaryColorContext)
  if (!ctx) {
    throw new Error("usePrimaryColor must be used within PrimaryColorProvider")
  }
  return ctx
}
