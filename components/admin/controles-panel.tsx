"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Copy, Flame, Heart, Images, Star, Volume2, Zap } from "lucide-react"

import { CsButton } from "@/components/ds/button"
import { CsField, CsInput } from "@/components/ds/forms"
import { CsLoading } from "@/components/ds/loading"
import { CsMenu } from "@/components/ds/overlays"
import { useOverlayPreset } from "@/components/overlay/overlay-preset-provider"
import { CHANNEL_STORAGE_KEY, COOPSTREAM_KEY_STORAGE } from "@/lib/appearance"
import { createClipItem, publishClipItem } from "@/lib/overlay/clips"
import {
  createOverlayTestEvent,
  publishOverlayTestEvent,
  type OverlayTestKind,
} from "@/lib/overlay/test-events"
import { useOverlayStatus } from "@/lib/overlay/use-overlay-status"
import { useAuthSession } from "@/lib/useAuthSession"

const PREVIEW_HREFS: Record<OverlayTestKind, string> = {
  follow: "/overlay-new-follower",
  sub: "/overlay-new-sub",
  raid: "/overlay-new-raid",
  gage: "/overlay-new-gage",
  sound: "/overlay-sound-cue",
}

const ALERTS: {
  id: OverlayTestKind
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
}[] = [
  { id: "follow", label: "Follow", hint: "Toast follow de test", icon: Heart },
  { id: "sub", label: "Sub", hint: "Toast abonnement de test", icon: Star },
  { id: "raid", label: "Raid", hint: "Toast raid de test", icon: Zap },
  { id: "gage", label: "Gage", hint: "Toast gage de test", icon: Flame },
  { id: "sound", label: "Son", hint: "Cue audio de test", icon: Volume2 },
]

function readStoredChannel() {
  try {
    return window.localStorage.getItem(CHANNEL_STORAGE_KEY)?.trim() ?? ""
  } catch {
    return ""
  }
}

export function ControlesPanel() {
  const session = useAuthSession()
  const { preset } = useOverlayPreset()
  const [coopstreamKey, setCoopstreamKey] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [displayName, setDisplayName] = React.useState("")
  const [clipUrl, setClipUrl] = React.useState("")
  const [busy, setBusy] = React.useState<string | null>(null)
  const [origin, setOrigin] = React.useState("")
  const [lastFired, setLastFired] = React.useState("")
  const nameTouched = React.useRef(false)
  const { status, reachable } = useOverlayStatus(coopstreamKey)

  React.useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  React.useEffect(() => {
    if (nameTouched.current || displayName) return
    const sessionName = session?.user?.name?.trim() ?? ""
    const channel = readStoredChannel()
    setDisplayName(sessionName || channel || "Test")
  }, [displayName, session])

  React.useEffect(() => {
    let alive = true
    const boot = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/coopstream/rooms/me", { cache: "no-store" })
        if (!res.ok) {
          if (alive) toast.error("Impossible de charger la room.")
          return
        }
        const data = (await res.json()) as { coopstreamKey?: string }
        const key = data.coopstreamKey?.trim() ?? ""
        if (!alive) return
        setCoopstreamKey(key)
        if (key) {
          try {
            window.localStorage.setItem(COOPSTREAM_KEY_STORAGE, key)
          } catch {
            // ignore
          }
        }
      } catch {
        if (alive) toast.error("Impossible de charger la room.")
      } finally {
        if (alive) setLoading(false)
      }
    }
    void boot()
    return () => {
      alive = false
    }
  }, [])

  const previewHref = React.useCallback(
    (kind: OverlayTestKind) => {
      const url = new URL(PREVIEW_HREFS[kind], origin || "http://localhost")
      if (preset !== "default") url.searchParams.set("preset", preset)
      if (coopstreamKey) url.searchParams.set("coopstreamKey", coopstreamKey)
      return `${url.pathname}?${url.searchParams.toString()}`
    },
    [coopstreamKey, origin, preset],
  )

  const shareRemote = React.useCallback(async () => {
    if (!origin || !coopstreamKey) return
    const url = new URL("/remote", origin)
    url.searchParams.set("coopstreamKey", coopstreamKey)
    try {
      await navigator.clipboard.writeText(url.toString())
      toast.success("Lien de la télécommande copié.")
    } catch {
      toast.error("Impossible de copier le lien.")
    }
  }, [coopstreamKey, origin])

  const fireAlert = React.useCallback(
    async (kind: OverlayTestKind) => {
      if (!coopstreamKey) {
        toast.error("Room introuvable.")
        return
      }
      const event = createOverlayTestEvent(kind, displayName)
      publishOverlayTestEvent(event)
      setBusy(kind)
      try {
        const res = await fetch("/api/overlay/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            displayName: event.displayName,
            coopstreamKey,
            id: event.id,
            at: event.at,
          }),
        })
        if (!res.ok) {
          toast.error("Le test n’a pas pu être envoyé.")
          return
        }
        const label = ALERTS.find((item) => item.id === kind)?.label ?? kind
        setLastFired(`${label} · ${event.displayName}`)
        toast.success("Test envoyé aux overlays.")
      } catch {
        toast.error("Impossible d’envoyer le test.")
      } finally {
        setBusy(null)
      }
    },
    [coopstreamKey, displayName],
  )

  const fireClip = React.useCallback(async () => {
    const url = clipUrl.trim()
    if (!url) {
      toast.error("Indique une URL d’image ou de clip.")
      return
    }
    if (!coopstreamKey) {
      toast.error("Room introuvable.")
      return
    }
    setBusy("clip")
    const item = createClipItem({
      url,
      caption: `Envoyé par ${displayName.trim() || "Test"}`,
      from: displayName.trim() || "Test",
    })
    publishClipItem(item)
    try {
      const res = await fetch("/api/overlay/clips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey,
          url: item.url,
          caption: item.caption,
          from: item.from,
          id: item.id,
          at: item.at,
        }),
      })
      if (!res.ok) {
        toast.error("Le clip n’a pas pu être envoyé.")
        return
      }
      setClipUrl("")
      setLastFired(`Clip · ${item.from}`)
      toast.success("Clip envoyé au wall.")
    } catch {
      toast.error("Impossible d’envoyer le clip.")
    } finally {
      setBusy(null)
    }
  }, [clipUrl, coopstreamKey, displayName])

  const obsHint = (() => {
    if (!coopstreamKey || loading) return ""
    if (!reachable) return "Le statut OBS est indisponible pour le moment."
    if (status && !status.connected) {
      return "Aucun overlay OBS connecté. Les tests n’apparaîtront pas à l’antenne."
    }
    return ""
  })()

  if (loading) {
    return <CsLoading label="Chargement des contrôles" variant="page" bird />
  }

  return (
    <div className="cs-controles-layout">
      <section className="cs-controles-alerts" aria-labelledby="controles-alertes">
        <div className="cs-controles-toolbar">
          <CsField label="Pseudo de test" hint="Affiché sur les toasts de test.">
            <CsInput
              value={displayName}
              onChange={(event) => {
                nameTouched.current = true
                setDisplayName(event.target.value)
              }}
              placeholder="Pseudo"
              autoComplete="off"
            />
          </CsField>
          <CsButton
            size="sm"
            variant="secondary"
            disabled={!coopstreamKey}
            onClick={() => void shareRemote()}
          >
            <Copy className="size-3.5" strokeWidth={1.5} />
            Partager la télécommande
          </CsButton>
        </div>

        <div className="cs-controles-block-head">
          <div>
            <p className="cs-kicker">Test</p>
            <h2 id="controles-alertes">Alertes</h2>
          </div>
          <CsMenu
            compact
            disabled={!coopstreamKey}
            label="Aperçus overlay"
            items={ALERTS.map((alert) => ({
              id: alert.id,
              label: `Aperçu ${alert.label}`,
              onSelect: () => {
                window.open(previewHref(alert.id), "_blank", "noopener,noreferrer")
              },
            }))}
          />
        </div>

        <div className="cs-controles-grid">
          {ALERTS.map((alert) => {
            const Icon = alert.icon
            const isBusy = busy === alert.id
            return (
              <button
                key={alert.id}
                type="button"
                className="cs-controles-alert"
                disabled={Boolean(busy) || !coopstreamKey}
                onClick={() => void fireAlert(alert.id)}
              >
                <Icon className="size-4" strokeWidth={1.5} />
                <strong>{isBusy ? "…" : alert.label}</strong>
                <span>{alert.hint}</span>
              </button>
            )
          })}
        </div>
      </section>

      <aside className="cs-controles-side">
        <section className="cs-controles-clip" aria-labelledby="controles-clips">
          <h2 id="controles-clips">
            <Images className="size-4" strokeWidth={1.5} />
            Wall de clips
          </h2>
          <CsField label="URL">
            <CsInput
              value={clipUrl}
              onChange={(event) => setClipUrl(event.target.value)}
              placeholder="https://… image ou gif"
              autoComplete="off"
            />
          </CsField>
          <CsButton
            size="sm"
            disabled={Boolean(busy) || !coopstreamKey}
            onClick={() => void fireClip()}
          >
            {busy === "clip" ? "Envoi…" : "Envoyer"}
          </CsButton>
        </section>

        <p className="cs-mute cs-controles-wheel">
          Gage, compteur et tirage se gèrent dans{" "}
          <Link href="/admin/animations/roue">Animations → Roue</Link>.
        </p>

        {obsHint ? <p className="cs-controles-obs">{obsHint}</p> : null}
        {lastFired ? (
          <p className="cs-mute">Dernier envoi : {lastFired}</p>
        ) : null}
      </aside>
    </div>
  )
}
