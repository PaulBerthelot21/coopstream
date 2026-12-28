"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { DsBird } from "@/components/ds/ds-bird"
import { CsPage } from "@/components/ds/page"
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
      <CsPage width="narrow">
        <div className="cs-card cs-card-raised" style={{ textAlign: "center", padding: 32 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
            <DsBird pixel={3} mood="sleep" />
          </div>
          <p className="cs-kicker">Accès régie</p>
          <h1 className="cs-display" style={{ fontSize: 32, margin: "8px 0" }}>Connexion requise</h1>
          <p className="cs-mute">Connecte-toi avec Twitch pour ouvrir le pupitre.</p>
          <div className="cs-row" style={{ justifyContent: "center", marginTop: 18 }}>
            <Button onClick={() => void signInWithTwitch()}>Connexion Twitch</Button>
          </div>
        </div>
      </CsPage>
    )
  }

  return <>{children}</>
}

function AdminSessionSkeleton() {
  return (
    <CsPage>
      <div role="status" aria-label="Chargement">
        <div className="cs-skel" style={{ width: 220, marginBottom: 10 }} />
        <div className="cs-skel" style={{ width: "min(100%, 360px)", marginBottom: 20 }} />
        <div className="cs-card">
          <div className="cs-skel" style={{ width: 160, marginBottom: 10 }} />
          <div className="cs-skel" style={{ width: 240, marginBottom: 16 }} />
          <div className="cs-skel" style={{ width: "100%", height: 36, marginBottom: 10 }} />
          <div className="cs-skel" style={{ width: "100%", height: 36 }} />
        </div>
      </div>
    </CsPage>
  )
}
