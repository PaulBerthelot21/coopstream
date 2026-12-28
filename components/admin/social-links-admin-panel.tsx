"use client"

import * as React from "react"
import { toast } from "sonner"

import { OverlayIntro } from "@/components/overlay/overlay-intro"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsLoading } from "@/components/ds/loading"
import { CHANNEL_STORAGE_KEY } from "@/lib/appearance"
import type { OverlayPreset } from "@/lib/overlay/presets"

type RoomResponse = {
  socialYoutube?: string | null
  socialTiktok?: string | null
  socialInstagram?: string | null
  socialWebsite?: string | null
}

function IntroPreview({
  preset,
  coopstreamKey,
  channel,
  youtube,
  tiktok,
  instagram,
}: {
  preset: OverlayPreset
  coopstreamKey: string
  channel: string
  youtube: string
  tiktok: string
  instagram: string
}) {
  const host = React.useRef<HTMLDivElement>(null)
  const [scale, setScale] = React.useState(0)
  const socials = React.useMemo(
    () => ({ youtube, tiktok, instagram }),
    [youtube, tiktok, instagram],
  )

  React.useEffect(() => {
    const element = host.current
    if (!element) return
    const update = () => setScale(element.clientWidth / 1920)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={host} className="cs-anim-preview-intro" aria-hidden="true">
      <div
        className="cs-anim-preview-intro-stage"
        style={{ transform: `scale(${scale || 0.01})`, visibility: scale ? "visible" : "hidden" }}
      >
        <OverlayIntro
          key={preset}
          preset={preset}
          coopstreamKey={coopstreamKey || undefined}
          channel={channel || undefined}
          socials={socials}
        />
      </div>
    </div>
  )
}

export function SocialLinksAdminPanel() {
  const { preset, ready } = useOverlayPreset()
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [channel, setChannel] = React.useState("")
  const [youtube, setYoutube] = React.useState("")
  const [tiktok, setTiktok] = React.useState("")
  const [instagram, setInstagram] = React.useState("")
  const [website, setWebsite] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    try {
      setChannel(window.localStorage.getItem(CHANNEL_STORAGE_KEY)?.trim() ?? "")
    } catch {
      setChannel("")
    }
  }, [])

  React.useEffect(() => {
    let alive = true
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data.coopstreamKey?.trim() ?? ""
        if (!alive) return
        setCoopstreamKey(key)
        if (!key) return

        const roomRes = await fetch(
          `/api/coopstream/rooms/${encodeURIComponent(key)}`,
          { cache: "no-store" },
        )
        if (!roomRes.ok) return
        const room = (await roomRes.json()) as RoomResponse
        if (!alive) return
        setYoutube(room.socialYoutube ?? "")
        setTiktok(room.socialTiktok ?? "")
        setInstagram(room.socialInstagram ?? "")
        setWebsite(room.socialWebsite ?? "")
      } catch {
        if (alive) toast.error("Impossible de charger les réseaux.")
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  const save = React.useCallback(async () => {
    if (!coopstreamKey) return
    setSaving(true)
    try {
      const res = await fetch(
        `/api/coopstream/rooms/${encodeURIComponent(coopstreamKey)}/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "UPSERT_SOCIAL_LINKS",
            payload: {
              youtube: youtube.trim(),
              tiktok: tiktok.trim(),
              instagram: instagram.trim(),
              website: website.trim(),
            },
          }),
        },
      )
      if (!res.ok) {
        toast.error("Échec de la sauvegarde.")
        return
      }
      toast.success("Réseaux enregistrés")
    } catch {
      toast.error("Erreur réseau.")
    } finally {
      setSaving(false)
    }
  }, [coopstreamKey, youtube, tiktok, instagram, website])

  return (
    <section className="cs-social-board" aria-label="Réseaux sociaux">
      <div className="cs-goal-copy">
        <p className="cs-kicker">Réseaux sociaux</p>
        <h2 className="cs-display" style={{ fontSize: 28, margin: "6px 0 10px" }}>
          Comptes de l’intro
        </h2>
        <p className="cs-mute">
          Pseudos affichés sur l’intro (YouTube, TikTok, Instagram) et l’adresse du site. Sans @ de préférence.
        </p>
        {loading ? (
          <div style={{ marginTop: 16 }}>
            <CsLoading label="Chargement des réseaux" variant="block" />
          </div>
        ) : !coopstreamKey ? (
          <p className="cs-mute" style={{ marginTop: 16 }}>
            Connecte-toi pour obtenir une coopstreamKey.
          </p>
        ) : (
          <div className="cs-program-form" style={{ marginTop: 16 }}>
            <CsField label="YouTube">
              <CsInput
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                placeholder="lecalme"
              />
            </CsField>
            <CsField label="TikTok">
              <CsInput
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                placeholder="lecalme"
              />
            </CsField>
            <CsField label="Instagram">
              <CsInput
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="lecalme"
              />
            </CsField>
            <CsField label="Site web">
              <CsInput
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="lecalme.fr"
              />
            </CsField>
            <CsButton size="sm" disabled={saving} onClick={() => void save()}>
              {saving ? "Sauvegarde…" : "Enregistrer"}
            </CsButton>
          </div>
        )}
      </div>

      <div className="cs-anim-preview" aria-label="Aperçu isolé de l’overlay intro">
        {!ready || loading ? (
          <CsLoading label="Chargement de l’aperçu" variant="block" />
        ) : (
          <>
            <p className="cs-kicker">Aperçu overlay</p>
            <p className="cs-mute" style={{ margin: "6px 0 0" }}>
              Intro isolée, sans envoi vers OBS. Le preset suit celui d’Overlays.
              {preset === "default"
                ? " Le preset Par défaut n’affiche pas les cartes réseaux sur l’intro."
                : ""}
            </p>
            <div className="cs-anim-preview-stage" data-preset={preset}>
              {coopstreamKey ? (
                <IntroPreview
                  preset={preset}
                  coopstreamKey={coopstreamKey}
                  channel={channel}
                  youtube={youtube}
                  tiktok={tiktok}
                  instagram={instagram}
                />
              ) : (
                <p className="cs-mute">Connecte une room pour prévisualiser l’overlay.</p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
