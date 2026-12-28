"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  Copy,
  Disc3,
  Flame,
  Heart,
  Images,
  Star,
  Volume2,
  Zap,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { GageControls } from "@/components/gage/gage-controls"
import { Input } from "@/components/ui/input"
import { OverlayStatusBadge } from "@/components/remote/overlay-status-badge"
import {
  createOverlayTestEvent,
  publishOverlayTestEvent,
  type OverlayTestKind,
} from "@/lib/overlay/test-events"
import {
  createWheelSpinEvent,
  publishWheelSpinEvent,
} from "@/lib/overlay/wheel-spin"
import {
  createClipItem,
  publishClipItem,
} from "@/lib/overlay/clips"

const COOPSTREAM_KEY_STORAGE = "coopstream-last-coopstreamKey"

const ACTIONS: {
  id: OverlayTestKind
  label: string
  hint: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  className: string
}[] = [
  {
    id: "follow",
    label: "Follow",
    hint: "Toast follower",
    icon: Heart,
    className: "cs-card hover:bg-[rgb(28_20_14_/_4%)]",
  },
  {
    id: "sub",
    label: "Sub",
    hint: "Toast abonnement",
    icon: Star,
    className: "cs-card hover:bg-[rgb(28_20_14_/_4%)]",
  },
  {
    id: "raid",
    label: "Raid",
    hint: "Toast raid",
    icon: Zap,
    className: "cs-card hover:bg-[rgb(28_20_14_/_4%)]",
  },
  {
    id: "gage",
    label: "Gage",
    hint: "Toast gage live",
    icon: Flame,
    className: "cs-card hover:bg-[rgb(28_20_14_/_4%)]",
  },
  {
    id: "sound",
    label: "Son",
    hint: "Cue audio OBS",
    icon: Volume2,
    className: "cs-card hover:bg-[rgb(28_20_14_/_4%)]",
  },
]

export function RemotePanel({
  initialKey = "",
  embedded = false,
}: {
  initialKey?: string
  embedded?: boolean
}) {
  const [displayName, setDisplayName] = React.useState("Pote")
  const [coopstreamKey, setCoopstreamKey] = React.useState(initialKey)
  const [clipUrl, setClipUrl] = React.useState("")
  const [busy, setBusy] = React.useState<string | null>(null)
  const [origin, setOrigin] = React.useState("")
  const [lastFired, setLastFired] = React.useState<string>("")

  React.useEffect(() => {
    try {
      setOrigin(window.location.origin)
      if (!initialKey.trim()) {
        setCoopstreamKey(window.localStorage.getItem(COOPSTREAM_KEY_STORAGE) ?? "")
      }
    } catch {
      // ignore
    }
  }, [initialKey])

  React.useEffect(() => {
    if (!coopstreamKey.trim()) return
    try {
      window.localStorage.setItem(COOPSTREAM_KEY_STORAGE, coopstreamKey.trim())
    } catch {
      // ignore
    }
  }, [coopstreamKey])

  const fire = React.useCallback(
    async (kind: OverlayTestKind) => {
      const event = createOverlayTestEvent(kind, displayName)
      publishOverlayTestEvent(event)
      setBusy(kind)
      try {
        const roomKey = coopstreamKey.trim()
        if (!roomKey) {
          toast.error("coopstreamKey requise")
          return
        }
        const res = await fetch("/api/overlay/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            displayName: event.displayName,
            coopstreamKey: roomKey,
            id: event.id,
            at: event.at,
          }),
        })
        if (!res.ok) {
          toast.error("Échec du déclenchement")
          return
        }
        setLastFired(`${ACTIONS.find((a) => a.id === kind)?.label ?? kind} · ${event.displayName}`)
        toast.success("Envoyé sur le live")
      } catch {
        toast.error("Impossible d’envoyer")
      } finally {
        setBusy(null)
      }
    },
    [coopstreamKey, displayName],
  )

  const shareUrl = React.useMemo(() => {
    if (!origin) return ""
    const url = new URL("/remote", origin)
    if (coopstreamKey.trim()) url.searchParams.set("coopstreamKey", coopstreamKey.trim())
    return url.toString()
  }, [origin, coopstreamKey])

  const copyShare = React.useCallback(async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success("Lien télécommande copié")
    } catch {
      toast.error("Copie impossible")
    }
  }, [shareUrl])

  const fireWheel = React.useCallback(async () => {
    setBusy("wheel")
    const event = createWheelSpinEvent({
      reason: "remote",
      displayName,
    })
    publishWheelSpinEvent(event)
    try {
      const roomKey = coopstreamKey.trim()
      if (!roomKey) {
        toast.error("coopstreamKey requise")
        return
      }
      const res = await fetch("/api/overlay/wheel-spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey: roomKey,
          reason: "remote",
          displayName,
          event,
        }),
      })
      if (!res.ok) {
        toast.error("Roue : échec")
        return
      }
      setLastFired(`Roue · ${displayName}`)
      toast.success("Roue lancée")
    } catch {
      toast.error("Roue : impossible")
    } finally {
      setBusy(null)
    }
  }, [coopstreamKey, displayName])

  const fireClip = React.useCallback(async () => {
    const url = clipUrl.trim()
    if (!url) {
      toast.error("URL image/clip requise")
      return
    }
    setBusy("clip")
    const item = createClipItem({
      url,
      caption: `Envoyé par ${displayName}`,
      from: displayName,
    })
    publishClipItem(item)
    try {
      const roomKey = coopstreamKey.trim()
      if (!roomKey) {
        toast.error("coopstreamKey requise")
        return
      }
      const res = await fetch("/api/overlay/clips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coopstreamKey: roomKey,
          url: item.url,
          caption: item.caption,
          from: item.from,
          id: item.id,
          at: item.at,
        }),
      })
      if (!res.ok) {
        toast.error("Clip : échec")
        return
      }
      setClipUrl("")
      setLastFired(`Clip · ${displayName}`)
      toast.success("Clip envoyé au wall")
    } catch {
      toast.error("Clip : impossible")
    } finally {
      setBusy(null)
    }
  }, [clipUrl, coopstreamKey, displayName])

  return (
    <div className={embedded ? "cs-controles-section" : "cs-page cs-page-narrow"}>
      <header className="cs-page-header">
        <div>
          <p className="cs-kicker">Télécommande potes</p>
          {embedded ? <h2 className="cs-display" style={{ fontSize: 28, margin: "8px 0" }}>Contrôle live</h2> : <h1>Contrôle live</h1>}
          <p className="cs-mute">
            Un bouton envoie un toast, un gage ou un son sur les overlays OBS
          </p>
        </div>
      </header>

      <section className="cs-card space-y-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">
            Pseudo affiché
          </span>
          <Input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ton pseudo"
            className="h-12 text-base"
            autoComplete="off"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-muted-foreground">
            Clé de la room
          </span>
          <Input
            value={coopstreamKey}
            onChange={(e) => setCoopstreamKey(e.target.value)}
            placeholder="clé de la room"
            className="h-12 font-mono text-sm"
            autoComplete="off"
          />
        </label>
        <OverlayStatusBadge coopstreamKey={coopstreamKey} />
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2"
          onClick={() => void copyShare()}
          disabled={!shareUrl}
        >
          <Copy className="h-4 w-4" />
          Copier le lien à partager
        </Button>
      </section>

      <section className="grid grid-cols-2 gap-3">
        {ACTIONS.map((action) => {
          const Icon = action.icon
          const isBusy = busy === action.id
          return (
            <button
              key={action.id}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void fire(action.id)}
              className={[
                "relative flex min-h-[120px] flex-col items-start justify-between p-4 text-left",
                "active:scale-[0.98] disabled:opacity-60",
                action.className,
              ].join(" ")}
            >
              <Icon className="size-4 text-muted-foreground" strokeWidth={1.5} />
              <div>
                <div className="text-base font-medium tracking-tight">
                  {isBusy ? "…" : action.label}
                </div>
                <div className="text-[11px] text-muted-foreground">{action.hint}</div>
              </div>
            </button>
          )
        })}
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void fireWheel()}
          className="cs-card relative flex min-h-[120px] flex-col items-start justify-between p-4 text-left hover:bg-[rgb(28_20_14_/_4%)] disabled:opacity-60"
        >
          <Disc3 className="size-4 text-muted-foreground" strokeWidth={1.5} />
          <div>
            <div className="text-base font-medium tracking-tight">
              {busy === "wheel" ? "…" : "Roue"}
            </div>
            <div className="text-[11px] text-muted-foreground">Lance un tirage</div>
          </div>
        </button>
      </section>

      <GageControls coopstreamKey={coopstreamKey} />

      <section className="cs-card space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Images className="size-4 text-muted-foreground" strokeWidth={1.5} />
          Wall de clips
        </div>
        <Input
          value={clipUrl}
          onChange={(e) => setClipUrl(e.target.value)}
          placeholder="https://… image ou gif"
          className="h-12 text-sm"
          autoComplete="off"
        />
        <Button
          type="button"
          className="h-11 w-full"
          disabled={Boolean(busy)}
          onClick={() => void fireClip()}
        >
          {busy === "clip" ? "Envoi…" : "Envoyer au wall OBS"}
        </Button>
      </section>

      {lastFired ? (
        <p className="cs-well text-center text-xs">
          Dernier envoi : <span className="text-foreground">{lastFired}</span>
        </p>
      ) : null}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        OBS doit avoir les sources toast (`/overlay-new-*`) et `/overlay-sound-cue`
        ouvertes avec la même `coopstreamKey`.
      </p>
    </div>
  )
}
