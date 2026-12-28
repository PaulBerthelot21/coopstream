"use client"

import * as React from "react"
import Link from "next/link"
import { Moon, SunMedium } from "lucide-react"
import { useTheme } from "next-themes"

import { useAppearance } from "@/components/appearance-provider"
import { CsPage, CsPageHeader } from "@/components/ds/page"
import { DsBird } from "@/components/ds/ds-bird"
import { usePrimaryColor } from "@/components/primary-color-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  ACCOUNT_SECTIONS,
  resolveAccountSection,
  type AccountSectionId,
} from "@/lib/account-sections"
import {
  ACCENT_PRESETS,
  LOOKS,
  LOOK_META,
  readStoredChannel,
  writeStoredChannel,
} from "@/lib/appearance"
import { authClient, signInWithTwitch } from "@/lib/auth.client"
import { useAuthSession } from "@/lib/useAuthSession"

const LOOK_PREVIEW = {
  light: {
    graphite: { page: "#fafafa", card: "#ffffff" },
    bureau: { page: "#f3eadc", card: "#fbf6ee" },
    nuit: { page: "#f5f7fa", card: "#ffffff" },
  },
  dark: {
    graphite: { page: "#141415", card: "#19191b" },
    bureau: { page: "#1a130f", card: "#241910" },
    nuit: { page: "#0b0d14", card: "#11141c" },
  },
} as const

export function AccountSpace() {
  const session = useAuthSession()
  const user = session?.user
  const isAuthed = Boolean(user)
  const displayName = user?.name ?? user?.email ?? "Twitch"
  const avatarUrl = user?.image ?? null
  const initial = displayName?.[0]?.toUpperCase?.() ?? "T"

  const { primaryColor, setPrimaryColor, resetPrimaryColor } = usePrimaryColor()
  const { look, setLook } = useAppearance()
  const { theme, setTheme } = useTheme()
  const [themeReady, setThemeReady] = React.useState(false)
  const [twitchChannel, setTwitchChannel] = React.useState("")
  const [activeSection, setActiveSection] = React.useState<AccountSectionId>("profil")

  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [coopstreamKeyStatus, setCoopstreamKeyStatus] = React.useState<"loading" | "ok" | "error">("loading")
  const [coopstreamKeyError, setCoopstreamKeyError] = React.useState("")

  React.useEffect(() => {
    setThemeReady(true)
    setTwitchChannel(readStoredChannel())
  }, [])

  React.useEffect(() => {
    const sync = () => {
      const section = resolveAccountSection(window.location.hash, window.location.search)
      setActiveSection(section)
      if (!window.location.hash) {
        window.history.replaceState(null, "", `#${section}`)
      }
      const target = document.getElementById(section)
      target?.scrollIntoView({ block: "start" })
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

  const selectedPreset = ACCENT_PRESETS.find(
    (preset) => preset.value.toLowerCase() === primaryColor.toLowerCase(),
  )
  const previewTheme = !themeReady || theme === "dark" || !theme ? "dark" : "light"

  return (
    <CsPage width="narrow">
      <CsPageHeader
        kicker="Compte"
        title="Mon espace"
        description="Profil, préférences d’interface et paramètres techniques au même endroit"
      />

      <nav aria-label="Sections de Mon espace" className="cs-account-nav">
        {ACCOUNT_SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-current={activeSection === section.id ? "true" : undefined}
          >
            {section.label}
          </a>
        ))}
      </nav>

      <section id="profil" className="cs-card cs-card-raised cs-account-section">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Profil</h2>
        {isAuthed ? (
          <>
            <div className="mt-4 flex items-center gap-4">
              <Avatar className="h-16 w-16">
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt={displayName} referrerPolicy="no-referrer" />
                ) : null}
                <AvatarFallback className="bg-muted text-foreground">{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{displayName}</div>
                <div className="cs-mute truncate text-xs">{user?.email ?? "—"}</div>
              </div>
            </div>
            <p className="cs-mute" style={{ margin: "16px 0 0", fontSize: 12 }}>
              Source : Twitch (SSO)
            </p>
          </>
        ) : (
          <div style={{ marginTop: 16, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
              <DsBird pixel={3} mood="sleep" />
            </div>
            <p className="cs-mute">Connecte-toi avec Twitch pour voir ton profil</p>
            <div className="cs-row" style={{ justifyContent: "center", marginTop: 18 }}>
              <Button onClick={() => void signInWithTwitch()}>Connexion Twitch</Button>
            </div>
          </div>
        )}
      </section>

      <section id="preferences" className="cs-account-section">
        <h2 className="cs-title" style={{ fontSize: 22, margin: "0 0 12px" }}>Préférences</h2>
        <div className="grid gap-4">
          <section className="cs-card">
            <h3 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Ambiance</h3>
            <p className="cs-mute" style={{ margin: "6px 0 0" }}>
              Teinte des surfaces de l’interface, les overlays restent inchangés
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {LOOKS.map((id) => {
                const selected = look === id
                const preview = LOOK_PREVIEW[previewTheme][id]
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setLook(id)}
                    className={`rounded-[10px] border p-3 text-left ${selected ? "border-[var(--cs-ember)] bg-[rgb(194_65_12_/_8%)]" : "border-[var(--cs-line)]"}`}
                  >
                    <span
                      className="mb-3 flex h-12 items-end overflow-hidden rounded-md border border-[var(--cs-line)] p-2"
                      style={{ backgroundColor: preview.page }}
                    >
                      <span className="h-6 flex-1 rounded-sm" style={{ backgroundColor: preview.card }} />
                    </span>
                    <span className="block text-sm font-medium">{LOOK_META[id].label}</span>
                    <span className="cs-mute mt-1 block text-xs leading-4">{LOOK_META[id].description}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="cs-card">
            <h3 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Couleur d’accent</h3>
            <p className="cs-mute" style={{ margin: "6px 0 0" }}>
              Boutons, sélection et éléments mis en avant de l’interface
            </p>
            <div className="cs-row" style={{ marginTop: 16 }}>
              {ACCENT_PRESETS.map((preset) => {
                const selected = selectedPreset?.id === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPrimaryColor(preset.value)}
                    className={`cs-btn cs-btn-sm ${selected ? "cs-btn-primary" : "cs-btn-secondary"}`}
                  >
                    <span className="size-3 rounded-full" style={{ backgroundColor: preset.value }} />
                    {preset.label}
                  </button>
                )
              })}
            </div>
            <div className="cs-row" style={{ marginTop: 16 }}>
              <label className="cs-row text-sm">
                <span className="cs-mute">Couleur libre</span>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded-md border border-[var(--cs-line)] bg-transparent p-0"
                />
              </label>
              <label className="cs-row text-xs">
                <span className="cs-mute">Hex</span>
                <input
                  type="text"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="cs-input cs-mono"
                  style={{ width: 112 }}
                />
              </label>
              <Button variant="outline" size="sm" onClick={resetPrimaryColor}>
                Réinitialiser
              </Button>
            </div>
          </section>

          <section className="cs-card">
            <h3 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Thème</h3>
            <p className="cs-mute" style={{ margin: "6px 0 0" }}>
              Clair ou sombre pour l’interface, les overlays restent transparents
            </p>
            <div className="cs-row" style={{ marginTop: 16 }}>
              <Button
                type="button"
                variant={themeReady && theme === "light" ? "secondary" : "outline"}
                size="sm"
                onClick={() => setTheme("light")}
              >
                <SunMedium className="size-4" strokeWidth={1.5} />
                Clair
              </Button>
              <Button
                type="button"
                variant={!themeReady || theme === "dark" || !theme ? "secondary" : "outline"}
                size="sm"
                onClick={() => setTheme("dark")}
              >
                <Moon className="size-4" strokeWidth={1.5} />
                Sombre
              </Button>
            </div>
          </section>
        </div>
      </section>

      <section id="technique" className="cs-account-section">
        <h2 className="cs-title" style={{ fontSize: 22, margin: "0 0 12px" }}>Paramètres techniques</h2>
        <div className="grid gap-4">
          <section className="cs-card">
            <h3 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Clé de la room</h3>
            {isAuthed ? (
              <div className="cs-mono" style={{ marginTop: 10, wordBreak: "break-all" }}>
                {coopstreamKeyStatus === "loading"
                  ? "Chargement…"
                  : coopstreamKeyStatus === "error"
                    ? coopstreamKeyError || "Erreur"
                    : coopstreamKey || "—"}
              </div>
            ) : (
              <p className="cs-mute" style={{ margin: "8px 0 0" }}>
                Connecte-toi avec Twitch pour afficher la clé de ta room.
              </p>
            )}
          </section>

          <section className="cs-well">
            <h3 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Chat Twitch</h3>
            <p className="cs-mute" style={{ margin: "6px 0 0" }}>
              Canal affiché dans le poste de contrôle et utilisé par l’overlay chat
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <label className="cs-field">
                <span className="cs-label">Nom du canal</span>
                <input
                  type="text"
                  value={twitchChannel}
                  onChange={(e) => setTwitchChannel(e.target.value)}
                  placeholder="@chaine"
                  className="cs-input"
                />
              </label>
              <div className="flex items-center justify-between gap-3">
                <span className="cs-mute text-xs">
                  Tu peux aussi passer{" "}
                  <span className="cs-mono">?channel=...</span> dans l’URL
                </span>
                <Button type="button" variant="outline" onClick={saveTwitchChannel}>
                  Sauvegarder
                </Button>
              </div>
            </div>
          </section>

          <section className="cs-card">
            <h3 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Outils secondaires</h3>
            <p className="cs-mute" style={{ margin: "6px 0 12px" }}>La bibliothèque de skins CS2 reste disponible ici</p>
            <Button asChild variant="outline" size="sm">
              <Link href="/skins">Bibliothèque de skins</Link>
            </Button>
          </section>
        </div>
      </section>

      <section id="deconnexion" className="cs-card cs-account-section">
        <h2 className="cs-title" style={{ fontSize: 20, margin: 0 }}>Déconnexion</h2>
        <p className="cs-mute" style={{ margin: "6px 0 16px" }}>
          {isAuthed ? "Ferme la session Twitch de ce navigateur." : "Aucune session n’est ouverte."}
        </p>
        {isAuthed ? (
          <Button variant="outline" onClick={() => void authClient.signOut()}>
            Se déconnecter
          </Button>
        ) : (
          <Button onClick={() => void signInWithTwitch()}>Connexion Twitch</Button>
        )}
      </section>
    </CsPage>
  )
}
