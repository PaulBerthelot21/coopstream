"use client"

import * as React from "react"
import { Globe } from "lucide-react"
import { toast } from "sonner"

import { OverlaySocial } from "@/components/overlay/overlay-live-cards"
import { SocialCard } from "@/components/overlay/overlay-social-card"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsLoading } from "@/components/ds/loading"
import { formatWebsiteLabel } from "@/lib/overlay/social-card-png"
import { getOverlayPresetTheme, type OverlayPreset } from "@/lib/overlay/presets"

type RoomResponse = {
  socialYoutube?: string | null
  socialTiktok?: string | null
  socialInstagram?: string | null
  socialWebsite?: string | null
}

function WebsiteCardPreview({
  handle,
  preset,
}: {
  handle: string
  preset: OverlayPreset
}) {
  const visual = getOverlayPresetTheme(preset)
  const shown = formatWebsiteLabel(handle) || "tonsite.fr"
  return (
    <SocialCard
      key={preset}
      label="Site web"
      handle={shown}
      icon={<Globe />}
      delay={0}
      toneKey="web"
      marbleBg={visual.assets?.backgroundUrl}
      accent={visual.accentColor ?? "var(--primary)"}
      panelClassName={visual.panelClassName}
    />
  )
}

function SocialNetworkCard({
  label,
  value,
  placeholder,
  onChange,
  preview,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
  preview: React.ReactNode
}) {
  return (
    <article className="cs-social-card">
      <CsField label={label}>
        <CsInput
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      </CsField>
      <div className="cs-anim-preview-stage cs-social-card-preview" aria-label={`Aperçu overlay ${label}`}>
        {preview}
      </div>
    </article>
  )
}

export function SocialLinksAdminPanel() {
  const { preset, ready } = useOverlayPreset()
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [youtube, setYoutube] = React.useState("")
  const [tiktok, setTiktok] = React.useState("")
  const [instagram, setInstagram] = React.useState("")
  const [website, setWebsite] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)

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

  const previewReady = ready && !loading && Boolean(coopstreamKey)

  return (
    <section className="cs-social-board" aria-label="Réseaux sociaux">
      <p className="cs-mute">
        Pseudos affichés sur les cartes overlay. Sans @ de préférence. L’aperçu suit les données saisies et le preset actif.
      </p>
      {loading ? (
        <CsLoading label="Chargement des réseaux" variant="block" />
      ) : !coopstreamKey ? (
        <p className="cs-mute">Connecte-toi pour obtenir une coopstreamKey.</p>
      ) : (
        <>
          <div className="cs-social-cards">
            <SocialNetworkCard
              label="YouTube"
              value={youtube}
              placeholder="lecalme"
              onChange={setYoutube}
              preview={
                previewReady ? (
                  <OverlaySocial
                    key={`youtube-${preset}`}
                    platform="youtube"
                    handle={youtube}
                    coopstreamKey={coopstreamKey}
                    preset={preset}
                  />
                ) : (
                  <CsLoading label="Chargement de l’aperçu" variant="block" />
                )
              }
            />
            <SocialNetworkCard
              label="TikTok"
              value={tiktok}
              placeholder="lecalme"
              onChange={setTiktok}
              preview={
                previewReady ? (
                  <OverlaySocial
                    key={`tiktok-${preset}`}
                    platform="tiktok"
                    handle={tiktok}
                    coopstreamKey={coopstreamKey}
                    preset={preset}
                  />
                ) : (
                  <CsLoading label="Chargement de l’aperçu" variant="block" />
                )
              }
            />
            <SocialNetworkCard
              label="Instagram"
              value={instagram}
              placeholder="lecalme"
              onChange={setInstagram}
              preview={
                previewReady ? (
                  <OverlaySocial
                    key={`instagram-${preset}`}
                    platform="instagram"
                    handle={instagram}
                    coopstreamKey={coopstreamKey}
                    preset={preset}
                  />
                ) : (
                  <CsLoading label="Chargement de l’aperçu" variant="block" />
                )
              }
            />
            <SocialNetworkCard
              label="Site web"
              value={website}
              placeholder="lecalme.fr"
              onChange={setWebsite}
              preview={
                previewReady ? (
                  <WebsiteCardPreview handle={website} preset={preset} />
                ) : (
                  <CsLoading label="Chargement de l’aperçu" variant="block" />
                )
              }
            />
          </div>
          <CsButton size="sm" disabled={saving} onClick={() => void save()}>
            {saving ? "Sauvegarde…" : "Enregistrer"}
          </CsButton>
        </>
      )}
    </section>
  )
}
