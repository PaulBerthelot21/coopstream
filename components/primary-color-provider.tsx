"use client"

import * as React from "react"

type PrimaryColorContextValue = {
  primaryColor: string
  setPrimaryColor: (value: string) => void
  resetPrimaryColor: () => void
}

const STORAGE_KEY = "coopstream-primary-color"
const LEGACY_DEFAULT_PRIMARY = "#4F46E5"
const DEFAULT_PRIMARY_LIGHT = "#c2410c"
const DEFAULT_PRIMARY_DARK = "#d97706"

const PrimaryColorContext = React.createContext<PrimaryColorContextValue | undefined>(
  undefined,
)

export function PrimaryColorProvider({ children }: { children: React.ReactNode }) {
  const [primaryColor, setPrimaryColorState] = React.useState<string>(
    DEFAULT_PRIMARY_LIGHT,
  )
  const customColorRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (typeof window === "undefined") return

    const syncDefault = () => {
      if (customColorRef.current) return
      clearInlineColor()
      const next = themeDefault()
      setPrimaryColorState(next)
    }

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored && stored.toUpperCase() !== LEGACY_DEFAULT_PRIMARY) {
        customColorRef.current = stored
        setPrimaryColorState(stored)
        applyColor(stored)
      } else {
        if (stored) window.localStorage.removeItem(STORAGE_KEY)
        customColorRef.current = null
        syncDefault()
      }
    } catch {
      customColorRef.current = null
      syncDefault()
    }

    const observer = new MutationObserver(syncDefault)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])

  const setPrimaryColor = React.useCallback((value: string) => {
    customColorRef.current = value
    setPrimaryColorState(value)
    applyColor(value)
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, value)
      } catch {
        // ignore
      }
    }
  }, [])

  const resetPrimaryColor = React.useCallback(() => {
    customColorRef.current = null
    clearInlineColor()
    setPrimaryColorState(themeDefault())
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY)
      } catch {
        // ignore
      }
    }
  }, [])

  return (
    <PrimaryColorContext.Provider
      value={{ primaryColor, setPrimaryColor, resetPrimaryColor }}
    >
      {children}
    </PrimaryColorContext.Provider>
  )
}

function contrastForeground(hex: string) {
  const value = hex.replace("#", "")
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return "#fffaf5"
  const channel = (start: number) => parseInt(value.slice(start, start + 2), 16) / 255
  const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const luminance = 0.2126 * linear(channel(0)) + 0.7152 * linear(channel(2)) + 0.0722 * linear(channel(4))
  return luminance > 0.4 ? "#141415" : "#fffaf5"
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

function applyColor(value: string) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.style.setProperty("--primary", value)
  root.style.setProperty("--sidebar-primary", value)
  root.style.setProperty("--ring", value)
  root.style.setProperty("--sidebar-ring", value)
  root.style.setProperty("--primary-foreground", contrastForeground(value))
  root.style.setProperty("--sidebar-primary-foreground", contrastForeground(value))
}

export function usePrimaryColor() {
  const ctx = React.useContext(PrimaryColorContext)
  if (!ctx) {
    throw new Error("usePrimaryColor must be used within PrimaryColorProvider")
  }
  return ctx
}
