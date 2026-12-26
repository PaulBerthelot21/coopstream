"use client"

import * as React from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import { useAuthSession } from "@/lib/useAuthSession"
import { authClient } from "@/lib/auth.client"
import { signInWithTwitch } from "@/lib/auth.client"

export default function ProfilePage() {
  const session = useAuthSession()
  const user = session?.user
  const isAuthed = Boolean(user)

  const displayName = user?.name ?? user?.email ?? "Twitch"
  const avatarUrl = user?.image ?? null
  const initial = displayName?.[0]?.toUpperCase?.() ?? "T"

  const [coopstreamKey, setCoopstreamKey] = React.useState<string>("")
  const [coopstreamKeyStatus, setCoopstreamKeyStatus] = React.useState<
    "loading" | "ok" | "error"
  >("loading")
  const [coopstreamKeyError, setCoopstreamKeyError] = React.useState<string>("")

  React.useEffect(() => {
    if (!isAuthed) return

    let alive = true
    setCoopstreamKeyStatus("loading")
    setCoopstreamKeyError("")
    ;(async () => {
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) {
          if (!alive) return
          setCoopstreamKeyStatus("error")
          let payload: { message?: string; error?: string } | null = null
          try {
            payload = await res.json()
          } catch {
            // ignore
          }
          const message =
            payload?.message ||
            payload?.error ||
            `HTTP ${res.status}`
          setCoopstreamKeyError(message)
          return
        }
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data?.coopstreamKey?.trim() ?? ""
        if (!alive) return
        if (key) {
          setCoopstreamKey(key)
          setCoopstreamKeyStatus("ok")
        } else {
          setCoopstreamKeyStatus("error")
          setCoopstreamKeyError("Réponse sans coopstreamKey")
        }
      } catch {
        if (!alive) return
        setCoopstreamKeyStatus("error")
        setCoopstreamKeyError("Fetch échoué")
      }
    })()

    return () => {
      alive = false
    }
  }, [isAuthed])

  if (!isAuthed) {
    return (
      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-10">
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-4 px-6 py-10 text-center">
            <div className="text-xl font-medium tracking-tight">Connexion requise</div>
            <div className="text-sm text-muted-foreground">
              Connecte-toi avec Twitch pour voir ton profil
            </div>
            <Button size="sm" onClick={() => void signInWithTwitch()}>
              Connexion Twitch
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 py-8">
      <section className="max-w-2xl">
        <p className="text-xs text-muted-foreground">Compte</p>
        <h1 className="mt-2 text-[32px] font-medium leading-[1.15] tracking-tight">Profil</h1>
        <p className="mt-3 text-sm leading-5 text-muted-foreground">
          Connexion Twitch et clé de la room
        </p>
      </section>

      <section className="grid max-w-3xl gap-4">
        <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                {avatarUrl ? (
                  <AvatarImage
                    src={avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                  />
                ) : null}
                <AvatarFallback className="bg-muted text-foreground">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{displayName}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {user?.email ?? "—"}
                </div>
              </div>
            </div>

            <div className="text-xs text-muted-foreground">
              Source : Twitch (SSO)
            </div>

            <div className="mt-3">
              <div className="text-xs text-muted-foreground">
                Clé de la room
              </div>
              <div className="mt-1 break-all font-mono text-[12px] text-foreground/80">
                {coopstreamKeyStatus === "loading"
                  ? "Chargement…"
                  : coopstreamKeyStatus === "error"
                    ? coopstreamKeyError || "Erreur"
                    : coopstreamKey || "—"}
              </div>
            </div>

            <div className="mt-2">
              <Button
                variant="outline"
                onClick={() => void authClient.signOut()}
                className="gap-2"
              >
                Se déconnecter
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="text-sm font-medium">À venir</div>
            <div className="mt-1 text-sm text-muted-foreground">
              Rôles et préférences pourront s’ajouter ici
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}

