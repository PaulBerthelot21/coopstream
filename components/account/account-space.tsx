"use client"

import * as React from "react"
import Link from "next/link"
import { Copy, Eye, EyeOff, LogOut, Monitor, Moon, SunMedium } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"

import { CsPage, CsPageHeader } from "@/components/ds/page"
import { DsBird } from "@/components/ds/ds-bird"
import { CsLoading } from "@/components/ds/loading"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { resolveAccountSection } from "@/lib/account-sections"
import { readStoredChannel, writeStoredChannel } from "@/lib/appearance"
import { authClient, signInWithTwitch } from "@/lib/auth.client"
import { useAuthSession } from "@/lib/useAuthSession"

const THEME_OPTIONS = [
  { id: "light", label: "Clair", icon: SunMedium },
  { id: "dark", label: "Sombre", icon: Moon },
  { id: "system", label: "Système", icon: Monitor },
] as const

const subscribeHydration = () => () => {}

export function AccountSpace() {
  const { isPending } = authClient.useSession()
  const session = useAuthSession()
  const hydrated = React.useSyncExternalStore(subscribeHydration, () => true, () => false)
  const user = session?.user
  const isAuthed = Boolean(user)
  const displayName = user?.name ?? user?.email ?? "Twitch"
  const avatarUrl = user?.image ?? null
  const initial = displayName?.[0]?.toUpperCase?.() ?? "T"

  const { theme, setTheme } = useTheme()
  const [themeReady, setThemeReady] = React.useState(false)
  const [twitchChannel, setTwitchChannel] = React.useState("")
  const [keyVisible, setKeyVisible] = React.useState(false)

  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [coopstreamKeyStatus, setCoopstreamKeyStatus] = React.useState<"loading" | "ok" | "error">("loading")
  const [coopstreamKeyError, setCoopstreamKeyError] = React.useState("")

  React.useEffect(() => {
    setThemeReady(true)
    setTwitchChannel(readStoredChannel())
  }, [])

  React.useEffect(() => {
    const sync = () => {
      const params = new URLSearchParams(window.location.search)
      const requested = Boolean(window.location.hash || params.get("section"))
      if (!requested) return
      const section = resolveAccountSection(window.location.hash, window.location.search)
      if (!window.location.hash) {
        window.history.replaceState(null, "", `#${section}`)
      }
      document.getElementById(section)?.scrollIntoView({ block: "start" })
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])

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
          setCoopstreamKeyError(payload?.message || payload?.error || `HTTP ${res.status}`)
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

  function saveTwitchChannel() {
    setTwitchChannel(writeStoredChannel(twitchChannel))
  }

  async function copyRoomKey() {
    if (!coopstreamKey) return
    try {
      await navigator.clipboard.writeText(coopstreamKey)
      toast.success("Clé copiée")
    } catch {
      toast.error("Copie impossible")
    }
  }

  const selectedTheme = !themeReady ? "system" : theme ?? "system"
  const maskedKey = coopstreamKey ? "•".repeat(Math.min(coopstreamKey.length, 18)) : ""

  if (!hydrated || isPending) {
    return (
      <CsPage>
        <CsPageHeader
          kicker="Compte"
          title="Mon espace"
          description="Profil, thème et paramètres techniques"
        />
        <CsLoading label="Chargement de l’espace" variant="page" bird />
      </CsPage>
    )
  }

  return (
    <CsPage>
      <CsPageHeader
        kicker="Compte"
        title="Mon espace"
        description="Profil, thème et paramètres techniques"
      />

      <div className="cs-espace">
        <section id="profil" className="cs-espace-profile cs-account-section">
          {isAuthed ? (
            <div className="cs-espace-identity">
              <Avatar className="h-14 w-14">
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt={displayName} referrerPolicy="no-referrer" />
                ) : null}
                <AvatarFallback className="bg-muted text-foreground">{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="cs-title truncate" style={{ fontSize: 22, margin: 0 }}>{displayName}</p>
                <p className="cs-mute truncate" style={{ margin: "4px 0 0" }}>{user?.email ?? "—"}</p>
                <p className="cs-mute" style={{ margin: "6px 0 0", fontSize: 12 }}>Source : Twitch (SSO)</p>
              </div>
            </div>
          ) : (
            <div className="cs-espace-identity">
              <DsBird pixel={2} mood="sleep" />
              <div className="min-w-0">
                <p className="cs-title" style={{ fontSize: 22, margin: 0 }}>Connexion Twitch</p>
                <p className="cs-mute" style={{ margin: "4px 0 12px" }}>Connecte-toi pour voir ton profil et la clé de room.</p>
                <Button onClick={() => void signInWithTwitch()}>Connexion Twitch</Button>
              </div>
            </div>
          )}
        </section>

        <div className="cs-espace-split">
          <div className="cs-espace-stack">
            <section id="preferences" className="cs-espace-panel cs-account-section">
              <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Préférences</h2>
              <p className="cs-mute" style={{ margin: "6px 0 0" }}>Thème de l’interface. Les overlays restent transparents.</p>
              <div className="cs-espace-theme" role="group" aria-label="Thème">
                {THEME_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const selected = selectedTheme === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      className={`cs-btn cs-btn-sm ${selected ? "cs-btn-primary" : "cs-btn-secondary"}`}
                      onClick={() => setTheme(option.id)}
                    >
                      <Icon className="size-4" strokeWidth={1.5} />
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </section>

            <section id="outils" className="cs-espace-tools cs-account-section">
              <h2 className="cs-title" style={{ fontSize: 16, margin: 0 }}>Outils</h2>
              <Button asChild variant="outline" size="sm">
                <Link href="/skins">Bibliothèque de skins</Link>
              </Button>
            </section>

            <section id="deconnexion" className="cs-espace-tools cs-account-section">
              <h2 className="cs-title" style={{ fontSize: 16, margin: 0 }}>Déconnexion</h2>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="cs-espace-signout-btn"
                onClick={() => void authClient.signOut()}
              >
                <LogOut className="size-4" strokeWidth={1.5} />
                Se déconnecter
              </Button>
            </section>
          </div>

          <section id="technique" className="cs-espace-panel cs-account-section">
            <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Paramètres techniques</h2>
            <div className="cs-espace-fields">
              <div>
                <p className="cs-label">Clé de la room</p>
                {isAuthed ? (
                  <>
                    {coopstreamKeyStatus === "loading" ? (
                      <CsLoading label="Chargement de la clé" variant="inline" />
                    ) : (
                      <p className="cs-mono cs-espace-key">
                        {coopstreamKeyStatus === "error"
                          ? coopstreamKeyError || "Erreur"
                          : keyVisible
                            ? coopstreamKey
                            : maskedKey || "—"}
                      </p>
                    )}
                    <div className="cs-row">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={coopstreamKeyStatus !== "ok"}
                        onClick={() => setKeyVisible((value) => !value)}
                      >
                        {keyVisible ? <EyeOff className="size-4" strokeWidth={1.5} /> : <Eye className="size-4" strokeWidth={1.5} />}
                        {keyVisible ? "Masquer" : "Afficher"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={coopstreamKeyStatus !== "ok"}
                        onClick={() => void copyRoomKey()}
                      >
                        <Copy className="size-4" strokeWidth={1.5} />
                        Copier
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="cs-mute" style={{ margin: "8px 0 0" }}>Connecte-toi avec Twitch pour afficher la clé de ta room.</p>
                )}
              </div>

              <div>
                <label className="cs-field">
                  <span className="cs-label">Canal Twitch</span>
                  <input
                    type="text"
                    value={twitchChannel}
                    onChange={(e) => setTwitchChannel(e.target.value)}
                    placeholder="@chaine"
                    className="cs-input"
                  />
                </label>
                <div className="cs-espace-save">
                  <span className="cs-mute text-xs">
                    Tu peux aussi passer <span className="cs-mono">?channel=...</span> dans l’URL
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={saveTwitchChannel}>
                    Sauvegarder
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </CsPage>
  )
}
