"use client"

import * as React from "react"

import { authClient } from "@/lib/auth.client"
import { extractAuthSession, type AuthSession } from "@/lib/auth-session"

type SessionSnapshot = {
  data?: unknown
} | null

type SessionAtom = {
  get?: () => SessionSnapshot
  subscribe?: (listener: (value: SessionSnapshot) => void) => (() => void) | void
}

function resolveSessionAtom(client: unknown): SessionAtom | null {
  if (!client || typeof client !== "object") return null
  const record = client as Record<string, unknown>
  const candidate = record.useSession ?? record.session
  if (!candidate || typeof candidate !== "object") return null
  return candidate as SessionAtom
}

export function useAuthSession() {
  const sessionAtom = React.useMemo(() => resolveSessionAtom(authClient), [])

  const [session, setSession] = React.useState<AuthSession>(() => {
    try {
      const value = sessionAtom?.get?.() ?? null
      return extractAuthSession(value?.data ?? null)
    } catch {
      return null
    }
  })

  React.useEffect(() => {
    if (!sessionAtom?.subscribe) return
    return sessionAtom.subscribe((value) => {
      setSession(extractAuthSession(value?.data ?? null))
    })
  }, [sessionAtom])

  return session
}

