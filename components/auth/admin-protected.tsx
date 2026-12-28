"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { DsBird } from "@/components/ds/ds-bird"
import { CsPage } from "@/components/ds/page"
import { CsLoading } from "@/components/ds/loading"
import { authClient, signInWithTwitch } from "@/lib/auth.client"
import { extractAuthSession } from "@/lib/auth-session"

const subscribeHydration = () => () => {}

export function AdminProtected({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession()
  const session = extractAuthSession(data ?? null)
  const hydrated = React.useSyncExternalStore(subscribeHydration, () => true, () => false)
  const pending = !hydrated || isPending

  if (pending) {
    return (
      <CsPage className="cs-app-pending">
        <CsLoading label="Ouverture du poste" variant="page" bird />
      </CsPage>
    )
  }

  if (!session?.user) {
    return (
      <CsPage width="narrow">
        <div className="cs-card cs-card-raised" style={{ textAlign: "center", padding: 32 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
            <DsBird pixel={3} mood="sleep" />
          </div>
          <p className="cs-kicker">Accès Live</p>
          <h1 className="cs-display" style={{ fontSize: 32, margin: "8px 0" }}>Connexion requise</h1>
          <p className="cs-mute">Connecte-toi avec Twitch pour ouvrir Live.</p>
          <div className="cs-row" style={{ justifyContent: "center", marginTop: 18 }}>
            <Button onClick={() => void signInWithTwitch()}>Connexion Twitch</Button>
          </div>
        </div>
      </CsPage>
    )
  }

  return <>{children}</>
}
