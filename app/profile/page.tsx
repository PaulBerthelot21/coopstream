"use client"

import * as React from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { DsBird } from "@/components/ds/ds-bird"
import { CsPage, CsPageHeader } from "@/components/ds/page"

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
      <CsPage width="narrow">
        <div className="cs-card cs-card-raised" style={{ textAlign: "center", padding: 32 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
            <DsBird pixel={3} mood="sleep" />
          </div>
          <p className="cs-kicker">Compte</p>
          <h1 className="cs-display" style={{ fontSize: 32, margin: "8px 0" }}>Connexion requise</h1>
          <p className="cs-mute">Connecte-toi avec Twitch pour voir ton profil</p>
          <div className="cs-row" style={{ justifyContent: "center", marginTop: 18 }}>
            <Button onClick={() => void signInWithTwitch()}>Connexion Twitch</Button>
          </div>
        </div>
      </CsPage>
    )
  }

  return (
    <CsPage width="narrow">
      <CsPageHeader
        kicker="Compte"
        title="Profil"
        description="Connexion Twitch et clé de la room"
      />

      <section className="cs-card cs-card-raised">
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
            <div className="cs-mute truncate text-xs">
              {user?.email ?? "—"}
            </div>
          </div>
        </div>

        <p className="cs-mute" style={{ margin: "16px 0 0", fontSize: 12 }}>
          Source : Twitch (SSO)
        </p>

        <div style={{ marginTop: 16 }}>
          <div className="cs-kicker">Clé de la room</div>
          <div className="cs-mono" style={{ marginTop: 6, wordBreak: "break-all" }}>
            {coopstreamKeyStatus === "loading"
              ? "Chargement…"
              : coopstreamKeyStatus === "error"
                ? coopstreamKeyError || "Erreur"
                : coopstreamKey || "—"}
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <Button
            variant="outline"
            onClick={() => void authClient.signOut()}
          >
            Se déconnecter
          </Button>
        </div>
      </section>

      <section className="cs-well">
        <strong>À venir</strong>
        <p className="cs-mute" style={{ margin: "6px 0 0" }}>
          Rôles et préférences pourront s’ajouter ici
        </p>
      </section>
    </CsPage>
  )
}
