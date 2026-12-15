"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { authClient, signInWithTwitch } from "@/lib/auth.client"
import { extractAuthSession } from "@/lib/auth-session"

const subscribeHydration = () => () => {}

export function AdminProtected({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession()
  const session = extractAuthSession(data ?? null)
  const hydrated = React.useSyncExternalStore(subscribeHydration, () => true, () => false)
  const pending = !hydrated || isPending

  if (pending) return <AdminSessionSkeleton />

  if (!session?.user) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-4 px-6 py-10 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Connexion requise</h1>
        <p className="text-sm text-muted-foreground">
          Connecte-toi avec Twitch pour accéder à l’admin.
        </p>
        <Button size="sm" onClick={() => void signInWithTwitch()}>
          Se connecter Twitch
        </Button>
      </div>
    )
  }

  return <>{children}</>
}

function AdminSessionSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-7"
      role="status"
      aria-label="Chargement"
    >
      <div className="space-y-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="space-y-4 rounded-xl border border-border/60 bg-card p-6 shadow-sm">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-64 max-w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <div className="flex justify-end border-t border-border/60 pt-4">
          <Skeleton className="h-8 w-28" />
        </div>
      </div>
    </div>
  )
}

